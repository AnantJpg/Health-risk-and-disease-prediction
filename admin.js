import {
  apiFetch,
  ensureFreshSession,
  getPublicConfig,
  initThemeToggle,
  signIn,
  signOut
} from "./auth-client.js";

initThemeToggle(document.getElementById("themeToggle"));

const adminNotice = document.getElementById("adminNotice");
const adminAuthView = document.getElementById("adminAuthView");
const adminDashView = document.getElementById("adminDashView");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminEmail = document.getElementById("adminEmail");
const adminPassword = document.getElementById("adminPassword");
const adminLoginBtn = document.getElementById("adminLoginBtn");
const adminAuthStatus = document.getElementById("adminAuthStatus");
const signOutBtn = document.getElementById("signOutBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const refreshBtn = document.getElementById("refreshBtn");
const filterBtns = Array.from(document.querySelectorAll(".filter-tabs .chip-btn"));
const resBody = document.getElementById("resBody");
const resTableWrap = document.getElementById("resTableWrap");
const resEmpty = document.getElementById("resEmpty");
const kpiTotal = document.getElementById("kpiTotal");
const kpiPending = document.getElementById("kpiPending");
const kpiApproved = document.getElementById("kpiApproved");
const kpiSpots = document.getElementById("kpiSpots");

let currentStatus = "";

function pad2(n) { return String(Math.max(0, Number(n) || 0)).padStart(2, "0"); }

function showAuth(message = "") {
  adminAuthView.hidden = false;
  adminDashView.hidden = true;
  signOutBtn.hidden = true;
  exportCsvBtn.hidden = true;
  if (message) {
    adminAuthStatus.textContent = message;
    adminAuthStatus.className = "form-status is-error";
  }
}

async function loadReservations() {
  const qs = currentStatus ? `?status=${encodeURIComponent(currentStatus)}` : "";
  const { ok, status, body } = await apiFetch(`/api/admin-reservations${qs}`);
  if (status === 401) {
    showAuth("Please sign in with an admin account.");
    return false;
  }
  if (status === 403) {
    adminNotice.hidden = false;
    adminNotice.textContent = "This account is signed in, but does not have role = 'admin'. Promote your account in Supabase SQL Editor: update public.profiles set role = 'admin' where email = 'you@yourdomain.com';";
    showAuth("Access denied — admin role required.");
    return false;
  }
  if (!ok) {
    adminNotice.hidden = false;
    adminNotice.textContent = body?.error || "Unable to fetch reservations.";
    return false;
  }

  adminNotice.hidden = true;
  adminAuthView.hidden = true;
  adminDashView.hidden = false;
  signOutBtn.hidden = false;
  exportCsvBtn.hidden = false;

  const counts = body.counts || {};
  kpiTotal.textContent = pad2(counts.total);
  kpiPending.textContent = pad2(counts.pending);
  kpiApproved.textContent = pad2(counts.approved);
  kpiSpots.textContent = pad2(body.spotsLeft);

  resBody.textContent = "";
  const rows = Array.isArray(body.reservations) ? body.reservations : [];
  if (!rows.length) {
    resTableWrap.hidden = true;
    resEmpty.hidden = false;
    return true;
  }
  resTableWrap.hidden = false;
  resEmpty.hidden = true;

  for (const row of rows) {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.className = "ledger__name";
    tdName.textContent = row.full_name;

    const tdEmail = document.createElement("td");
    tdEmail.textContent = row.work_email;

    const tdPanel = document.createElement("td");
    tdPanel.className = "num";
    tdPanel.textContent = String(row.panel_focus || "").toUpperCase();

    const tdStatus = document.createElement("td");
    const sel = document.createElement("select");
    sel.className = "table-select";
    sel.setAttribute("aria-label", `Status for ${row.full_name}`);
    for (const s of ["pending", "approved", "waitlist", "declined"]) {
      const opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s.charAt(0).toUpperCase() + s.slice(1);
      if (row.status === s) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", async () => {
      sel.disabled = true;
      await apiFetch("/api/admin-reservations", {
        method: "PATCH",
        body: JSON.stringify({ id: row.id, status: sel.value })
      });
      await loadReservations();
    });
    tdStatus.appendChild(sel);

    const tdDate = document.createElement("td");
    tdDate.className = "align-right num";
    tdDate.textContent = new Date(row.created_at).toISOString().slice(0, 10);

    const tdAct = document.createElement("td");
    tdAct.className = "align-right";
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "danger-btn";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      delBtn.disabled = true;
      await apiFetch(`/api/admin-reservations?id=${encodeURIComponent(row.id)}`, { method: "DELETE" });
      await loadReservations();
    });
    tdAct.appendChild(delBtn);

    tr.append(tdName, tdEmail, tdPanel, tdStatus, tdDate, tdAct);
    resBody.appendChild(tr);
  }
  return true;
}

filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentStatus = btn.dataset.status || "";
    filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
    loadReservations();
  });
});

refreshBtn.addEventListener("click", () => loadReservations());

exportCsvBtn.addEventListener("click", async () => {
  const session = await ensureFreshSession();
  if (!session?.access_token) return;
  const qs = currentStatus ? `&status=${encodeURIComponent(currentStatus)}` : "";
  const res = await fetch(`/api/admin-reservations?format=csv${qs}`, {
    headers: { Authorization: `Bearer ${session.access_token}` }
  });
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cadence-reservations.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

adminLoginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  adminAuthStatus.textContent = "";
  adminAuthStatus.className = "form-status";
  adminLoginBtn.disabled = true;
  try {
    await signIn({ email: adminEmail.value.trim(), password: adminPassword.value });
    await loadReservations();
  } catch (err) {
    adminAuthStatus.textContent = err?.message || "Admin sign-in failed.";
    adminAuthStatus.classList.add("is-error");
  } finally {
    adminLoginBtn.disabled = false;
  }
});

signOutBtn.addEventListener("click", async () => {
  await signOut();
  showAuth();
});

(async () => {
  const cfg = await getPublicConfig();
  if (!cfg.configured) {
    adminNotice.hidden = false;
    adminNotice.textContent = "Supabase is not configured yet. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in Netlify Environment Variables, then run supabase/migrations/001_initial_schema.sql.";
  }
  const session = await ensureFreshSession();
  if (session) await loadReservations();
})();

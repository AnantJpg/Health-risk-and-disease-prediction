import {
  apiFetch,
  ensureFreshSession,
  getPublicConfig,
  initThemeToggle,
  requestPasswordReset,
  signIn,
  signOut,
  signUp
} from "./auth-client.js";

initThemeToggle(document.getElementById("themeToggle"));

const setupNotice = document.getElementById("setupNotice");
const authView = document.getElementById("authView");
const portalView = document.getElementById("portalView");
const signOutBtn = document.getElementById("signOutBtn");
const authTabs = Array.from(document.querySelectorAll(".auth-tab"));
const authForm = document.getElementById("authForm");
const nameField = document.getElementById("nameField");
const passwordField = document.getElementById("passwordField");
const authName = document.getElementById("authName");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const errAuthName = document.getElementById("errAuthName");
const errAuthEmail = document.getElementById("errAuthEmail");
const errAuthPassword = document.getElementById("errAuthPassword");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authStatus = document.getElementById("authStatus");
const userGreeting = document.getElementById("userGreeting");
const assessmentsBody = document.getElementById("assessmentsBody");
const assessmentsWrap = document.getElementById("assessmentsWrap");
const assessmentsEmpty = document.getElementById("assessmentsEmpty");

let mode = "signin";

function setMode(next) {
  mode = next;
  authTabs.forEach((t) => {
    const active = t.dataset.mode === next;
    t.classList.toggle("is-active", active);
    t.setAttribute("aria-selected", String(active));
  });
  nameField.hidden = next !== "signup";
  passwordField.hidden = next === "reset";
  authPassword.setAttribute("autocomplete", next === "signup" ? "new-password" : "current-password");
  authSubmitBtn.textContent = next === "signup"
    ? "Create account →"
    : next === "reset"
      ? "Send reset link →"
      : "Sign in →";
  authStatus.textContent = "";
  authStatus.className = "form-status";
  errAuthName.textContent = "";
  errAuthEmail.textContent = "";
  errAuthPassword.textContent = "";
}

authTabs.forEach((t) => t.addEventListener("click", () => setMode(t.dataset.mode)));

async function renderAssessments() {
  assessmentsBody.textContent = "";
  const { ok, status, body } = await apiFetch("/api/assessments");
  if (status === 401) {
    showAuthView();
    return;
  }
  if (!ok) {
    assessmentsWrap.hidden = true;
    assessmentsEmpty.hidden = false;
    assessmentsEmpty.textContent = body?.error || "Could not load saved profiles.";
    return;
  }
  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0) {
    assessmentsWrap.hidden = true;
    assessmentsEmpty.hidden = false;
    return;
  }
  assessmentsWrap.hidden = false;
  assessmentsEmpty.hidden = true;

  for (const item of items) {
    const tr = document.createElement("tr");

    const tdLabel = document.createElement("td");
    tdLabel.className = "ledger__name";
    tdLabel.textContent = item.label;

    const tdVitals = document.createElement("td");
    tdVitals.className = "align-right num";
    tdVitals.textContent = `${item.age}y / ${item.sbp} / ${item.apob}`;

    const tdMeta = document.createElement("td");
    tdMeta.className = "align-right num";
    tdMeta.textContent = `${Number(item.hba1c).toFixed(1)}% / ${item.hrv}ms`;

    const tdFive = document.createElement("td");
    tdFive.className = "align-right num";
    tdFive.textContent = `${Number(item.five_year_risk).toFixed(1)}%`;

    const tdTen = document.createElement("td");
    tdTen.className = "align-right num";
    tdTen.textContent = `${Number(item.ten_year_risk).toFixed(1)}%`;

    const tdBand = document.createElement("td");
    tdBand.className = "align-right num";
    tdBand.textContent = item.risk_band;

    const tdAct = document.createElement("td");
    tdAct.className = "align-right";
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "danger-btn";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", async () => {
      delBtn.disabled = true;
      const r = await apiFetch(`/api/assessments?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
      if (r.ok) tr.remove();
      if (!assessmentsBody.children.length) {
        assessmentsWrap.hidden = true;
        assessmentsEmpty.hidden = false;
      }
    });
    tdAct.appendChild(delBtn);

    tr.append(tdLabel, tdVitals, tdMeta, tdFive, tdTen, tdBand, tdAct);
    assessmentsBody.appendChild(tr);
  }
}

function showAuthView() {
  authView.hidden = false;
  portalView.hidden = true;
  signOutBtn.hidden = true;
}

async function showPortalView(session) {
  authView.hidden = true;
  portalView.hidden = false;
  signOutBtn.hidden = false;
  userGreeting.textContent = `Signed in as ${session.user?.email || "member"}.`;
  await renderAssessments();
}

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  errAuthName.textContent = "";
  errAuthEmail.textContent = "";
  errAuthPassword.textContent = "";
  authStatus.textContent = "";
  authStatus.className = "form-status";

  const email = authEmail.value.trim();
  const password = authPassword.value;
  const fullName = authName.value.trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errAuthEmail.textContent = "Enter a valid email address.";
    authEmail.focus();
    return;
  }
  if (mode === "signup" && fullName.length < 2) {
    errAuthName.textContent = "Enter your full name (at least 2 letters).";
    authName.focus();
    return;
  }
  if (mode !== "reset" && password.length < 8) {
    errAuthPassword.textContent = "Use at least 8 characters for your password.";
    authPassword.focus();
    return;
  }

  authSubmitBtn.disabled = true;
  try {
    if (mode === "signup") {
      const { session, needsEmailConfirm } = await signUp({ email, password, fullName });
      if (needsEmailConfirm) {
        authStatus.textContent = "Account created. Check your email inbox to confirm, then sign in.";
        authStatus.classList.add("is-success");
        setMode("signin");
      } else if (session) {
        await showPortalView(session);
      }
    } else if (mode === "reset") {
      await requestPasswordReset(email);
      authStatus.textContent = "Password reset link sent if an account matches that email.";
      authStatus.classList.add("is-success");
    } else {
      const session = await signIn({ email, password });
      if (session) await showPortalView(session);
    }
  } catch (err) {
    authStatus.textContent = err?.message || "Authentication failed. Please retry.";
    authStatus.classList.add("is-error");
  } finally {
    authSubmitBtn.disabled = false;
  }
});

signOutBtn.addEventListener("click", async () => {
  await signOut();
  showAuthView();
});

(async () => {
  const cfg = await getPublicConfig();
  if (!cfg.configured) {
    setupNotice.hidden = false;
    setupNotice.textContent = "Supabase is not connected yet. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in Netlify Environment Variables to activate live accounts and saved profiles.";
  }
  const session = await ensureFreshSession();
  if (session) await showPortalView(session);
  else showAuthView();
})();

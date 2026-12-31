// cadence. — Lightweight, zero-dependency Supabase Auth & API helper
// Reads only safe public config from /api/public-config (never hardcodes keys).

const SESSION_KEY = "cadence-auth-session";
let configPromise = null;

export async function getPublicConfig() {
  if (!configPromise) {
    configPromise = fetch("/api/public-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { configured: false, totalSeats: 40 }))
      .catch(() => ({ configured: false, totalSeats: 40 }));
  }
  return configPromise;
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.access_token || !session.user) return null;
    if (session.expires_at && Date.now() / 1000 > session.expires_at - 30) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function saveSession(data) {
  if (!data || !data.access_token) return null;
  const expiresAt = data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600);
  const normalized = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || null,
    expires_at: expiresAt,
    user: data.user
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return normalized;
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

async function authFetch(path, options = {}) {
  const cfg = await getPublicConfig();
  if (!cfg.configured) {
    throw Object.assign(
      new Error("Supabase is not connected yet. Add SUPABASE_URL and SUPABASE_ANON_KEY in Netlify."),
      { code: "NOT_CONFIGURED" }
    );
  }
  const res = await fetch(`${cfg.supabaseUrl}${path}`, {
    ...options,
    headers: {
      apikey: cfg.supabaseAnonKey,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!res.ok) {
    const msg = json?.msg || json?.error_description || json?.error || `Request failed (${res.status}).`;
    throw Object.assign(new Error(msg), { status: res.status, payload: json });
  }
  return json;
}

export async function signUp({ email, password, fullName }) {
  const data = await authFetch("/auth/v1/signup", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      data: { full_name: fullName }
    })
  });
  if (data?.access_token) return { session: saveSession(data), needsEmailConfirm: false };
  return { session: null, needsEmailConfirm: true };
}

export async function signIn({ email, password }) {
  const data = await authFetch("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });
  return saveSession(data);
}

export async function requestPasswordReset(email) {
  const redirectTo = `${window.location.origin}/portal.html`;
  await authFetch("/auth/v1/recover", {
    method: "POST",
    body: JSON.stringify({ email, redirect_to: redirectTo })
  });
  return true;
}

export async function signOut() {
  const session = getStoredSession();
  if (session?.access_token) {
    try {
      await authFetch("/auth/v1/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
    } catch {
      // Clear local session even if server logout fails
    }
  }
  clearSession();
}

export async function ensureFreshSession() {
  const raw = (() => {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
  })();
  if (!raw || !raw.access_token) return null;
  if (!raw.expires_at || Date.now() / 1000 < raw.expires_at - 60) {
    return raw;
  }
  if (!raw.refresh_token) {
    clearSession();
    return null;
  }
  try {
    const refreshed = await authFetch("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({ refresh_token: raw.refresh_token })
    });
    return saveSession(refreshed);
  } catch {
    clearSession();
    return null;
  }
}

export async function apiFetch(path, options = {}) {
  const session = await ensureFreshSession();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }
  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get("content-type") || "";
  const body = contentType.includes("application/json") ? await res.json().catch(() => null) : await res.text();
  return { ok: res.ok, status: res.status, body };
}

export function initThemeToggle(buttonEl) {
  const applyLabel = () => {
    const isDark = document.documentElement.getAttribute("data-theme") !== "light";
    if (buttonEl) {
      buttonEl.textContent = isDark ? "Light" : "Dark";
      buttonEl.setAttribute("aria-pressed", String(isDark));
      buttonEl.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    }
  };
  applyLabel();
  buttonEl?.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("cadence-theme", next); } catch {}
    applyLabel();
    window.dispatchEvent(new CustomEvent("cadence-theme-change", { detail: { theme: next } }));
  });
}

import crypto from "node:crypto";

export function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

export function getClientIp(request) {
  const nf = request.headers.get("x-nf-client-connection-ip");
  if (nf) return nf.trim();
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "unknown";
}

export function hashRateKey(ip, route) {
  const salt = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "cadence-local-salt";
  return crypto
    .createHash("sha256")
    .update(`${route}|${ip}|${salt.slice(0, 12)}`)
    .digest("hex");
}

export async function readJsonBody(request, maxBytes = 16384) {
  const lenHeader = Number(request.headers.get("content-length") || "0");
  if (lenHeader > maxBytes) {
    return { ok: false, status: 413, error: "Request body is too large." };
  }
  let text = "";
  try {
    text = await request.text();
  } catch {
    return { ok: false, status: 400, error: "Could not read request body." };
  }
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return { ok: false, status: 413, error: "Request body is too large." };
  }
  if (!text.trim()) {
    return { ok: false, status: 400, error: "Request body cannot be empty." };
  }
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { ok: false, status: 400, error: "Expected a JSON object." };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, status: 400, error: "Malformed JSON payload." };
  }
}

export function getBearerToken(request) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.toLowerCase().startsWith("bearer ")) return null;
  const token = auth.slice(7).trim();
  return token.length > 20 ? token : null;
}

export function isValidEmail(email) {
  if (typeof email !== "string") return false;
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 180 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidUuid(id) {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Neutralize spreadsheet formula injection when exporting CSV
export function escapeCsvCell(value) {
  const s = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
}

// Same-origin / configured-origin check for state-changing requests (lightweight CSRF defense)
export function isAllowedOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Non-browser curl/server calls
  try {
    const reqUrl = new URL(request.url);
    const originHost = new URL(origin).host;
    if (originHost === reqUrl.host) return true;
    const configured = process.env.SITE_URL;
    if (configured && originHost === new URL(configured).host) return true;
    return false;
  } catch {
    return false;
  }
}

// Mirror of frontend risk formula so server strictly computes & validates persisted assessments
export function computeCompositeRisk({ age, sbp, apob, hba1c, hrv }) {
  const contributions = [
    { name: "Age horizon", score: (age - 38) * 0.032 },
    { name: "Systolic load", score: (sbp - 114) * 0.024 },
    { name: "ApoB particles", score: (apob - 72) * 0.017 },
    { name: "Glycemic drift", score: (hba1c - 5.1) * 0.56 },
    { name: "Autonomic HRV", score: (58 - hrv) * 0.016 }
  ];
  const linPred = contributions.reduce((acc, c) => acc + c.score, -2.18);
  const tenYrBase = 1 - Math.exp(-Math.exp(linPred) * 0.72);
  const tenYr = Math.max(0.012, Math.min(0.46, tenYrBase));
  const fiveYr = Math.max(0.006, Math.min(0.32, 1 - Math.pow(1 - tenYr, 0.44)));
  const topDriver = contributions.reduce((best, cur) => (cur.score > best.score ? cur : best), contributions[0]);

  let riskBand = "LOW";
  if (tenYr >= 0.2) riskBand = "ELEVATED";
  else if (tenYr >= 0.075) riskBand = "MODERATE";

  return {
    fiveYearRisk: Number((fiveYr * 100).toFixed(2)),
    tenYearRisk: Number((tenYr * 100).toFixed(2)),
    primaryDriver: topDriver.score > 0.12 ? topDriver.name : "Balanced baseline",
    riskBand
  };
}

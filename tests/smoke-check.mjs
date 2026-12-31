import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  computeCompositeRisk,
  escapeCsvCell,
  escapeHtml,
  isValidEmail,
  isValidUuid
} from "../netlify/functions/_lib/http.mjs";
import publicConfig from "../netlify/functions/public-config.mjs";
import cohortStatus from "../netlify/functions/cohort-status.mjs";
import reservations from "../netlify/functions/reservations.mjs";
import assessments from "../netlify/functions/assessments.mjs";
import adminReservations from "../netlify/functions/admin-reservations.mjs";

// Ensure clean unconfigured env for smoke tests (never requires real secrets)
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_ANON_KEY;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

// 1. Utility & security tests
assert.equal(isValidEmail("dr.patel@hospital.org"), true);
assert.equal(isValidEmail("bad-email"), false);
assert.equal(isValidUuid("550e8400-e29b-41d4-a716-446655440000"), true);
assert.equal(isValidUuid("not-a-uuid"), false);
assert.equal(escapeHtml("<script>alert(1)</script>"), "&lt;script&gt;alert(1)&lt;/script&gt;");
assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), "\"'=CMD|' /C calc'!A0\"");

// 2. Server-side risk calculation consistency
const low = computeCompositeRisk({ age: 30, sbp: 108, apob: 68, hba1c: 4.9, hrv: 72 });
const high = computeCompositeRisk({ age: 72, sbp: 168, apob: 145, hba1c: 7.4, hrv: 24 });
assert.ok(high.tenYearRisk > low.tenYearRisk, "Higher risk profile must produce higher 10-yr risk");
assert.ok(low.fiveYearRisk < low.tenYearRisk, "5-yr risk must be below 10-yr risk");

// 3. Public config never leaks secrets
const cfgRes = await publicConfig(new Request("https://example.netlify.app/api/public-config"));
assert.equal(cfgRes.status, 200);
const cfg = await cfgRes.json();
assert.equal(cfg.configured, false);
assert.equal("serviceKey" in cfg, false);

// 4. Cohort status graceful fallback when unconfigured
const stRes = await cohortStatus(new Request("https://example.netlify.app/api/cohort-status"));
assert.equal(stRes.status, 200);
const st = await stRes.json();
assert.equal(st.totalSeats, 40);

// 5. Reservations validation + honeypot + unconfigured 503
const badRes = await reservations(new Request("https://example.netlify.app/api/reservations", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ fullName: "A", workEmail: "nope", panelFocus: "invalid" })
}));
assert.equal(badRes.status, 400);
const badBody = await badRes.json();
assert.ok(badBody.fieldErrors.fullName && badBody.fieldErrors.workEmail && badBody.fieldErrors.panelFocus);

const hpRes = await reservations(new Request("https://example.netlify.app/api/reservations", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ fullName: "Bot", workEmail: "bot@spam.test", panelFocus: "full", website: "http://spam" })
}));
assert.equal(hpRes.status, 200);

const uncfgRes = await reservations(new Request("https://example.netlify.app/api/reservations", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ fullName: "Dr. Test", workEmail: "test@clinic.org", panelFocus: "coronary" })
}));
assert.equal(uncfgRes.status, 503);

// 6. Auth-gated routes fail closed (503 when unconfigured, never leak data)
const aRes = await assessments(new Request("https://example.netlify.app/api/assessments"));
assert.equal(aRes.status, 503);
const admRes = await adminReservations(new Request("https://example.netlify.app/api/admin-reservations"));
assert.equal(admRes.status, 503);

// 7. Method enforcement
assert.equal((await publicConfig(new Request("https://example.netlify.app/api/public-config", { method: "POST" }))).status, 405);
assert.equal((await reservations(new Request("https://example.netlify.app/api/reservations", { method: "GET" }))).status, 405);

// 8. Verify no inline <script> tags (CSP script-src 'self' compliance) and all assets exist
for (const page of ["index.html", "portal.html", "admin.html", "privacy.html"]) {
  const html = fs.readFileSync(path.resolve(page), "utf8");
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>/gi)];
  assert.equal(inlineScripts.length, 0, `Inline <script> found in ${page}`);
}
for (const asset of [
  "assets/hero-heart-cutout.webp",
  "assets/organ_02_coronary-cutout.webp",
  "assets/organ_03_metabolic-cutout.webp",
  "assets/organ_04_renal-cutout.webp",
  "assets/organ_05_neuro-cutout.webp"
]) {
  assert.ok(fs.existsSync(path.resolve(asset)), `Missing optimized asset ${asset}`);
}

console.log("ALL SMOKE CHECKS PASSED");

import {
  computeCompositeRisk,
  getBearerToken,
  isAllowedOrigin,
  isValidUuid,
  jsonResponse,
  readJsonBody
} from "./_lib/http.mjs";
import { getSupabaseEnv, supabaseServiceFetch, verifySupabaseUser } from "./_lib/supabase.mjs";

export default async (request) => {
  const env = getSupabaseEnv();
  if (!env.hasPublic || !env.hasServer) {
    return jsonResponse(503, {
      configured: false,
      error: "Supabase environment variables are not configured yet."
    });
  }

  const token = getBearerToken(request);
  const user = await verifySupabaseUser(token);
  if (!user) {
    return jsonResponse(401, { error: "Sign in required." });
  }

  if (request.method === "GET") {
    const res = await supabaseServiceFetch(
      `/rest/v1/saved_assessments?user_id=eq.${encodeURIComponent(user.id)}&select=id,label,age,sbp,apob,hba1c,hrv,five_year_risk,ten_year_risk,primary_driver,risk_band,created_at&order=created_at.desc&limit=100`
    );
    if (!res.ok) return jsonResponse(502, { error: "Failed to load saved assessments." });
    const items = await res.json();
    return jsonResponse(200, { items });
  }

  if (!isAllowedOrigin(request)) {
    return jsonResponse(403, { error: "Origin not permitted." });
  }

  if (request.method === "POST") {
    const parsed = await readJsonBody(request, 4096);
    if (!parsed.ok) return jsonResponse(parsed.status, { error: parsed.error });

    const label = typeof parsed.data.label === "string" ? parsed.data.label.trim().slice(0, 80) : "";
    const age = Number(parsed.data.age);
    const sbp = Number(parsed.data.sbp);
    const apob = Number(parsed.data.apob);
    const hba1c = Number(parsed.data.hba1c);
    const hrv = Number(parsed.data.hrv);

    if (!label) return jsonResponse(400, { error: "Add a short label (avoid real patient names or IDs)." });
    if (!Number.isInteger(age) || age < 18 || age > 110) return jsonResponse(400, { error: "Age must be 18–110." });
    if (!Number.isInteger(sbp) || sbp < 70 || sbp > 250) return jsonResponse(400, { error: "Systolic BP must be 70–250." });
    if (!Number.isInteger(apob) || apob < 20 || apob > 300) return jsonResponse(400, { error: "ApoB must be 20–300." });
    if (!Number.isFinite(hba1c) || hba1c < 3.5 || hba1c > 15) return jsonResponse(400, { error: "HbA1c must be 3.5–15.0." });
    if (!Number.isInteger(hrv) || hrv < 5 || hrv > 200) return jsonResponse(400, { error: "HRV must be 5–200." });

    // Recompute risk strictly on the server so clients cannot spoof stored outputs
    const computed = computeCompositeRisk({ age, sbp, apob, hba1c, hrv });

    const ins = await supabaseServiceFetch("/rest/v1/saved_assessments", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: user.id,
        label,
        age,
        sbp,
        apob,
        hba1c: Number(hba1c.toFixed(1)),
        hrv,
        five_year_risk: computed.fiveYearRisk,
        ten_year_risk: computed.tenYearRisk,
        primary_driver: computed.primaryDriver,
        risk_band: computed.riskBand
      })
    });

    if (!ins.ok) return jsonResponse(502, { error: "Could not save assessment." });
    const rows = await ins.json();
    return jsonResponse(201, { item: rows[0] });
  }

  if (request.method === "DELETE") {
    const url = new URL(request.url);
    const id = url.searchParams.get("id") || "";
    if (!isValidUuid(id)) {
      return jsonResponse(400, { error: "Invalid assessment ID." });
    }
    // Scoped strictly to user_id === verified JWT user.id
    const del = await supabaseServiceFetch(
      `/rest/v1/saved_assessments?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`,
      { method: "DELETE" }
    );
    if (!del.ok) return jsonResponse(502, { error: "Could not delete assessment." });
    return jsonResponse(200, { ok: true, id });
  }

  return jsonResponse(405, { error: "Method not allowed." });
};

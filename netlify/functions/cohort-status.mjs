import { jsonResponse } from "./_lib/http.mjs";
import { getSupabaseEnv, supabaseServiceFetch } from "./_lib/supabase.mjs";

export default async (request) => {
  if (request.method !== "GET") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  const env = getSupabaseEnv();
  if (!env.hasServer) {
    return jsonResponse(200, {
      configured: false,
      totalSeats: env.totalSeats,
      reservedSeats: 33,
      spotsLeft: 7
    });
  }

  try {
    const res = await supabaseServiceFetch(
      "/rest/v1/cohort_reservations?select=id&status=in.(pending,approved)",
      {
        method: "HEAD",
        headers: { Prefer: "count=exact" }
      }
    );

    if (!res.ok) {
      return jsonResponse(502, { error: "Unable to read cohort availability right now." });
    }

    const contentRange = res.headers.get("content-range") || "0/0";
    const totalMatch = contentRange.split("/")[1];
    const reservedSeats = Math.max(0, Number.parseInt(totalMatch || "0", 10) || 0);
    const spotsLeft = Math.max(0, env.totalSeats - reservedSeats);

    return jsonResponse(200, {
      configured: true,
      totalSeats: env.totalSeats,
      reservedSeats,
      spotsLeft
    });
  } catch {
    return jsonResponse(500, { error: "Unexpected error reading cohort availability." });
  }
};

import { jsonResponse } from "./_lib/http.mjs";
import { getSupabaseEnv } from "./_lib/supabase.mjs";

// Returns ONLY safe public browser configuration (never service_role key).
export default async (request) => {
  if (request.method !== "GET") {
    return jsonResponse(405, { error: "Method not allowed." });
  }
  const env = getSupabaseEnv();
  return jsonResponse(200, {
    configured: env.hasPublic,
    supabaseUrl: env.hasPublic ? env.url : null,
    supabaseAnonKey: env.hasPublic ? env.anonKey : null,
    totalSeats: env.totalSeats
  });
};

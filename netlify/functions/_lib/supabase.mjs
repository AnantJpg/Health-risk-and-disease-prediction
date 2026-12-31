const TOTAL_SEATS_DEFAULT = 40;

export function getSupabaseEnv() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anonKey = (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  const serviceKey = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const totalSeatsRaw = Number(process.env.COHORT_TOTAL_SEATS || TOTAL_SEATS_DEFAULT);
  const totalSeats = Number.isFinite(totalSeatsRaw) && totalSeatsRaw > 0 && totalSeatsRaw <= 10000
    ? Math.floor(totalSeatsRaw)
    : TOTAL_SEATS_DEFAULT;

  return {
    url,
    anonKey,
    serviceKey,
    totalSeats,
    hasPublic: Boolean(url && anonKey),
    hasServer: Boolean(url && serviceKey)
  };
}

export async function supabaseServiceFetch(path, options = {}) {
  const env = getSupabaseEnv();
  if (!env.hasServer) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  const headers = {
    apikey: env.serviceKey,
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  // New sb_secret keys are opaque API keys, not JWT bearer tokens.
  // Keep the Authorization header only for legacy JWT service_role keys.
  if (env.serviceKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${env.serviceKey}`;
  }
  const res = await fetch(`${env.url}${path}`, {
    ...options,
    headers
  });
  return res;
}

export async function verifySupabaseUser(accessToken) {
  const env = getSupabaseEnv();
  if (!env.hasPublic || !accessToken) return null;
  const res = await fetch(`${env.url}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: env.anonKey,
      Authorization: `Bearer ${accessToken}`
    }
  });
  if (!res.ok) return null;
  const user = await res.json();
  return user && user.id ? user : null;
}

export async function getUserProfile(userId) {
  const res = await supabaseServiceFetch(
    `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=id,email,full_name,role&limit=1`
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

export async function checkRateLimit(keyHash, maxHits = 8, windowSeconds = 600) {
  const env = getSupabaseEnv();
  if (!env.hasServer) return true;
  try {
    const res = await supabaseServiceFetch("/rest/v1/rpc/check_rate_limit", {
      method: "POST",
      body: JSON.stringify({
        p_key_hash: keyHash,
        p_max_hits: maxHits,
        p_window_seconds: windowSeconds
      })
    });
    if (!res.ok) return true; // Fail open if limiter RPC isn't installed yet
    const allowed = await res.json();
    return allowed !== false;
  } catch {
    return true;
  }
}

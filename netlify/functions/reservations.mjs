import {
  getClientIp,
  hashRateKey,
  isAllowedOrigin,
  isValidEmail,
  jsonResponse,
  readJsonBody
} from "./_lib/http.mjs";
import { checkRateLimit, getSupabaseEnv, supabaseServiceFetch } from "./_lib/supabase.mjs";
import { sendReservationEmails } from "./_lib/email.mjs";

const ALLOWED_PANELS = new Set(["coronary", "metabolic", "renal", "full"]);

export default async (request) => {
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." });
  }

  if (!isAllowedOrigin(request)) {
    return jsonResponse(403, { error: "Origin not permitted." });
  }

  const parsed = await readJsonBody(request, 4096);
  if (!parsed.ok) {
    return jsonResponse(parsed.status, { error: parsed.error });
  }

  const { fullName, workEmail, panelFocus, website } = parsed.data;

  // Honeypot anti-spam trap (hidden field — real users leave it blank)
  if (typeof website === "string" && website.trim().length > 0) {
    return jsonResponse(200, { ok: true, message: "Request received." });
  }

  const fieldErrors = {};
  const cleanName = typeof fullName === "string" ? fullName.trim() : "";
  const cleanEmail = typeof workEmail === "string" ? workEmail.trim().toLowerCase() : "";
  const cleanPanel = typeof panelFocus === "string" ? panelFocus.trim() : "";

  if (cleanName.length < 2 || cleanName.length > 120) {
    fieldErrors.fullName = "Enter the clinician or contact name (2 to 120 letters).";
  }
  if (!cleanEmail) {
    fieldErrors.workEmail = "Enter a clinic email to hold your seat.";
  } else if (!isValidEmail(cleanEmail)) {
    fieldErrors.workEmail = "Use a valid email like name@hospital.org.";
  }
  if (!ALLOWED_PANELS.has(cleanPanel)) {
    fieldErrors.panelFocus = "Choose a primary risk panel to continue.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return jsonResponse(400, {
      error: "Check the highlighted fields above before reserving.",
      fieldErrors
    });
  }

  const env = getSupabaseEnv();
  if (!env.hasServer) {
    return jsonResponse(503, {
      configured: false,
      error: "Backend not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Netlify environment variables."
    });
  }

  // Serverless-safe rate limit: max 8 attempts per 10 min per hashed IP
  const keyHash = hashRateKey(getClientIp(request), "POST:/api/reservations");
  const allowed = await checkRateLimit(keyHash, 8, 600);
  if (!allowed) {
    return jsonResponse(429, {
      error: "Too many reservation attempts. Please wait a few minutes and try again."
    });
  }

  try {
    const rpcRes = await supabaseServiceFetch("/rest/v1/rpc/reserve_cohort_seat", {
      method: "POST",
      body: JSON.stringify({
        p_full_name: cleanName,
        p_work_email: cleanEmail,
        p_panel_focus: cleanPanel,
        p_total_seats: env.totalSeats
      })
    });

    if (!rpcRes.ok) {
      return jsonResponse(502, { error: "Could not save your reservation right now. Please retry." });
    }

    const result = await rpcRes.json();
    if (!result || result.ok !== true) {
      if (result?.code === "DUPLICATE_EMAIL") {
        return jsonResponse(409, {
          code: "DUPLICATE_EMAIL",
          fieldErrors: { workEmail: "This email already holds a pilot seat request." },
          error: "A reservation with this email already exists."
        });
      }
      if (result?.code === "COHORT_FULL") {
        return jsonResponse(409, {
          code: "COHORT_FULL",
          spotsLeft: 0,
          totalSeats: env.totalSeats,
          error: "All pilot seats for this quarter have been reserved."
        });
      }
      return jsonResponse(500, { error: "Could not complete reservation." });
    }

    // Fire-and-forget safe email delivery (never blocks or fails saved seat)
    const emailResult = await sendReservationEmails({
      fullName: cleanName,
      workEmail: cleanEmail,
      panelFocus: cleanPanel,
      spotsLeft: result.spotsLeft,
      totalSeats: env.totalSeats
    });

    return jsonResponse(201, {
      ok: true,
      reservation: result.reservation,
      reservedSeats: result.reservedSeats,
      spotsLeft: result.spotsLeft,
      totalSeats: env.totalSeats,
      emailSent: Boolean(emailResult?.sent)
    });
  } catch {
    return jsonResponse(500, { error: "Unexpected server error. Please try again shortly." });
  }
};

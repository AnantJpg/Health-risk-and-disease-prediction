import {
  escapeCsvCell,
  getBearerToken,
  isAllowedOrigin,
  isValidUuid,
  jsonResponse,
  readJsonBody
} from "./_lib/http.mjs";
import { getSupabaseEnv, getUserProfile, supabaseServiceFetch, verifySupabaseUser } from "./_lib/supabase.mjs";

const ALLOWED_STATUSES = new Set(["pending", "approved", "declined", "waitlist"]);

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
  if (!user) return jsonResponse(401, { error: "Admin sign-in required." });

  const profile = await getUserProfile(user.id);
  if (!profile || profile.role !== "admin") {
    return jsonResponse(403, { error: "Access denied. Admin role required." });
  }

  const url = new URL(request.url);

  if (request.method === "GET") {
    const statusFilter = url.searchParams.get("status") || "";
    const format = url.searchParams.get("format") || "json";

    let query = "/rest/v1/cohort_reservations?select=id,full_name,work_email,panel_focus,status,notes,created_at,updated_at&order=created_at.desc&limit=500";
    if (statusFilter && ALLOWED_STATUSES.has(statusFilter)) {
      query += `&status=eq.${encodeURIComponent(statusFilter)}`;
    }

    const res = await supabaseServiceFetch(query);
    if (!res.ok) return jsonResponse(502, { error: "Failed to load reservations." });
    const rows = await res.json();

    if (format === "csv") {
      const header = ["ID", "Name", "Email", "Panel", "Status", "Notes", "Created At"].map(escapeCsvCell).join(",");
      const body = rows
        .map((r) =>
          [r.id, r.full_name, r.work_email, r.panel_focus, r.status, r.notes || "", r.created_at]
            .map(escapeCsvCell)
            .join(",")
        )
        .join("\n");
      return new Response(`${header}\n${body}`, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="cadence-reservations.csv"',
          "Cache-Control": "no-store"
        }
      });
    }

    const counts = { total: rows.length, pending: 0, approved: 0, declined: 0, waitlist: 0 };
    for (const r of rows) {
      if (counts[r.status] !== undefined) counts[r.status]++;
    }
    const reservedActive = counts.pending + counts.approved;

    return jsonResponse(200, {
      reservations: rows,
      counts,
      totalSeats: env.totalSeats,
      spotsLeft: Math.max(0, env.totalSeats - reservedActive)
    });
  }

  if (!isAllowedOrigin(request)) {
    return jsonResponse(403, { error: "Origin not permitted." });
  }

  if (request.method === "PATCH") {
    const parsed = await readJsonBody(request, 2048);
    if (!parsed.ok) return jsonResponse(parsed.status, { error: parsed.error });
    const { id, status, notes } = parsed.data;
    if (!isValidUuid(id)) return jsonResponse(400, { error: "Invalid reservation ID." });

    const patch = { updated_at: new Date().toISOString() };
    if (status !== undefined) {
      if (!ALLOWED_STATUSES.has(status)) return jsonResponse(400, { error: "Invalid status value." });
      patch.status = status;
    }
    if (notes !== undefined) {
      if (typeof notes !== "string" || notes.length > 500) {
        return jsonResponse(400, { error: "Notes must be 500 characters or fewer." });
      }
      patch.notes = notes.trim();
    }

    const upd = await supabaseServiceFetch(
      `/rest/v1/cohort_reservations?id=eq.${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(patch)
      }
    );
    if (!upd.ok) return jsonResponse(502, { error: "Failed to update reservation." });
    const rows = await upd.json();
    if (!rows.length) return jsonResponse(404, { error: "Reservation not found." });
    return jsonResponse(200, { reservation: rows[0] });
  }

  if (request.method === "DELETE") {
    const id = url.searchParams.get("id") || "";
    if (!isValidUuid(id)) return jsonResponse(400, { error: "Invalid reservation ID." });
    const del = await supabaseServiceFetch(
      `/rest/v1/cohort_reservations?id=eq.${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (!del.ok) return jsonResponse(502, { error: "Failed to delete reservation." });
    return jsonResponse(200, { ok: true, id });
  }

  return jsonResponse(405, { error: "Method not allowed." });
};

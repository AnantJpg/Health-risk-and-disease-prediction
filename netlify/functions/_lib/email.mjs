import { escapeHtml } from "./http.mjs";

const PANEL_LABELS = {
  coronary: "01 — Coronary & Vascular",
  metabolic: "02 — Metabolic & Glycemic",
  renal: "03 — Renal & Filtration",
  full: "04 — Full Five-Horizon Bundle"
};

export async function sendReservationEmails({ fullName, workEmail, panelFocus, spotsLeft, totalSeats }) {
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  const from = (process.env.RESEND_FROM_EMAIL || "cadence <onboarding@resend.dev>").trim();
  const adminTo = (process.env.ADMIN_NOTIFICATION_EMAIL || "").trim();
  if (!apiKey) return { sent: false, reason: "RESEND_NOT_CONFIGURED" };

  const panelLabel = PANEL_LABELS[panelFocus] || panelFocus;
  const safeName = escapeHtml(fullName);
  const safeEmail = escapeHtml(workEmail);
  const safePanel = escapeHtml(panelLabel);

  const sendOne = (payload) =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

  const jobs = [
    sendOne({
      from,
      to: [workEmail],
      subject: "cadence. — Pilot screening seat request received",
      html: `
        <div style="font-family:Georgia,serif;background:#141211;color:#ece8e2;padding:32px;max-width:560px;margin:0 auto;">
          <h1 style="font-weight:500;font-size:28px;margin:0 0 16px;">cadence<span style="color:#c24b4e;">.</span></h1>
          <p style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#d6d0c7;">
            Hello ${safeName},<br/><br/>
            Your pilot cohort request for <strong>${safePanel}</strong> has been recorded. Our team will review your clinic seat and follow up directly.
          </p>
          <p style="font-family:monospace;font-size:12px;color:#9f988f;border-top:1px solid #2e2a27;padding-top:16px;margin-top:24px;">
            REMAINING SEATS: ${String(spotsLeft).padStart(2, "0")} / ${String(totalSeats).padStart(2, "0")}
          </p>
        </div>`
    })
  ];

  if (adminTo) {
    jobs.push(
      sendOne({
        from,
        to: [adminTo],
        subject: `New cohort request: ${fullName}`,
        html: `
          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${safeEmail}</p>
          <p><strong>Panel:</strong> ${safePanel}</p>
          <p><strong>Spots left:</strong> ${spotsLeft} / ${totalSeats}</p>`
      })
    );
  }

  try {
    const results = await Promise.allSettled(jobs);
    return {
      sent: results.every((r) => r.status === "fulfilled" && r.value.ok)
    };
  } catch {
    return { sent: false, reason: "EMAIL_ERROR" };
  }
}

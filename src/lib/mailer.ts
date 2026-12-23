import nodemailer from "nodemailer";

function getTransporter() {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASSWORD?.trim();
  if (!user || !pass) return null;

  return {
    user,
    transporter: nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
    }),
  };
}

export function isMailerConfigured(): boolean {
  return Boolean(
    process.env.BREVO_API_KEY?.trim() ||
      process.env.RESEND_API_KEY?.trim() ||
      (process.env.EMAIL_USER?.trim() && process.env.EMAIL_PASSWORD?.trim())
  );
}

export interface IndividualEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl: string;
}

/**
 * Sends a single individual email (never CC/BCC) via the best available
 * configured transport: Brevo HTTPS API -> Resend HTTPS API -> Gmail SMTP.
 */
export async function sendSingleEmail(payload: IndividualEmailPayload): Promise<boolean> {
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.EMAIL_USER?.trim() || "filmfer@gmail.com";

  if (brevoKey) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "UAVNewTech Research Briefing", email: senderEmail },
        to: [{ email: payload.to }],
        subject: payload.subject,
        htmlContent: payload.html,
        textContent: payload.text,
        headers: {
          "List-Unsubscribe": `<${payload.unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Brevo API error: HTTP ${res.status}`);
    }
    return true;
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const fromAddr =
      process.env.RESEND_FROM?.trim() || "UAVNewTech <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
        headers: {
          "List-Unsubscribe": `<${payload.unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend API error: HTTP ${res.status}`);
    }
    return true;
  }

  const setup = getTransporter();
  if (!setup) return false;

  await setup.transporter.sendMail({
    from: `UAVNewTech Research Briefing <${setup.user}>`,
    to: payload.to,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
    headers: {
      "List-Unsubscribe": `<${payload.unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
  return true;
}

export async function sendWelcomeEmail(
  recipient: string,
  unsubscribeUrl: string,
  archiveUrl: string
): Promise<boolean> {
  if (!isMailerConfigured()) return false;

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#12161E;background:#FFFFFF;border:1px solid #E4E2DA;">
    <p style="font-family:Consolas,monospace;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#0F766E;margin:0 0 12px 0;">UAVNEWTECH &middot; WEEKLY SCIENTIFIC BRIEFING</p>
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.25;margin:0 0 14px 0;color:#0F172A;">Subscription confirmed</h1>
    <p style="font-size:14.5px;line-height:1.65;color:#374151;margin:0 0 16px 0;">
      You will receive our curated Monday research briefing covering peer-reviewed papers, preprints, and credible technical editorials across UAVs, LiDAR, photogrammetry, and Earth observation.
    </p>
    <p style="font-size:13.5px;line-height:1.6;color:#475569;margin:0 0 22px 0;">
      Your email address is stored encrypted (AES-256-GCM) and never shared or exposed publicly.
    </p>
    <p style="margin:0 0 24px 0;">
      <a href="${archiveUrl}" style="font-size:13.5px;font-weight:600;color:#0F766E;text-decoration:none;border-bottom:1px solid #0F766E;padding-bottom:1px;">Browse the latest research archive &rarr;</a>
    </p>
    <hr style="border:none;border-top:1px solid #E4E2DA;margin:20px 0;" />
    <p style="font-size:12px;color:#64748B;margin:0;">
      Changed your mind? <a href="${unsubscribeUrl}" style="color:#334155;text-decoration:underline;">Unsubscribe in one click</a>.
    </p>
  </div>`;

  return sendSingleEmail({
    to: recipient,
    subject: "Welcome to UAVNewTech Weekly Research Briefing",
    text: `Subscription confirmed. Browse archive: ${archiveUrl}\nUnsubscribe anytime: ${unsubscribeUrl}`,
    html,
    unsubscribeUrl,
  });
}

export async function sendUnsubscribeConfirmationEmail(
  recipient: string,
  signedRemovalUrl: string
): Promise<boolean> {
  if (!isMailerConfigured()) return false;

  const html = `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#12161E;background:#FFFFFF;border:1px solid #E4E2DA;">
    <p style="font-family:Consolas,monospace;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#475569;margin:0 0 12px 0;">UAVNEWTECH &middot; PRIVACY &amp; SUBSCRIPTION</p>
    <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.25;margin:0 0 14px 0;color:#0F172A;">Confirm your removal request</h1>
    <p style="font-size:14.5px;line-height:1.65;color:#374151;margin:0 0 18px 0;">
      Someone requested to remove this email address from the UAVNewTech Weekly Briefing. To protect your subscription from unauthorized changes, please confirm via the signed link below (valid for 30 minutes).
    </p>
    <p style="margin:0 0 20px 0;">
      <a href="${signedRemovalUrl}" style="display:inline-block;padding:10px 18px;background:#12161E;color:#FFFFFF;font-size:13px;font-weight:600;text-decoration:none;border-radius:4px;">Confirm &amp; erase my email</a>
    </p>
    <p style="font-size:12px;line-height:1.6;color:#64748B;margin:0;">
      Once confirmed, your encrypted email record is immediately scrubbed. If you did not request this, you can safely ignore this message.
    </p>
  </div>`;

  return sendSingleEmail({
    to: recipient,
    subject: "Confirm unsubscription from UAVNewTech",
    text: `Confirm removal (link expires in 30 minutes): ${signedRemovalUrl}`,
    html,
    unsubscribeUrl: signedRemovalUrl,
  });
}

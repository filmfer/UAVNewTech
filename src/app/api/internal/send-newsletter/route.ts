import { NextResponse } from "next/server";
import { verifyNewsletterApiSecret } from "@/lib/crypto";
import { listActiveSubscribersForDelivery } from "@/lib/db";
import { isMailerConfigured, sendSingleEmail } from "@/lib/mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Zero-egress internal newsletter delivery endpoint.
 * Protected by timing-safe Bearer <NEWSLETTER_API_SECRET>.
 * Decrypted subscriber addresses NEVER leave Vercel's serverless runtime:
 * each recipient receives an individual email with their own HMAC-signed
 * one-click unsubscribe URL substituted in-memory.
 */
export async function POST(request: Request) {
  const auth = request.headers.get("authorization");
  if (!verifyNewsletterApiSecret(auth)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store, private" } }
    );
  }

  if (!isMailerConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Email transport is not configured on Vercel (set BREVO_API_KEY, RESEND_API_KEY, or EMAIL_USER + EMAIL_PASSWORD).",
      },
      { status: 503, headers: { "Cache-Control": "no-store, private" } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload" },
      { status: 400, headers: { "Cache-Control": "no-store, private" } }
    );
  }

  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const htmlTemplate =
    typeof body.html_template === "string" ? body.html_template : "";
  const textTemplate =
    typeof body.text_template === "string" ? body.text_template : "";

  if (!subject || !htmlTemplate) {
    return NextResponse.json(
      { ok: false, error: "Missing subject or html_template" },
      { status: 400, headers: { "Cache-Control": "no-store, private" } }
    );
  }

  try {
    const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    const host = request.headers.get("host");
    const baseUrl =
      envUrl || (host ? `https://${host}` : "https://uavnewtech.vercel.app");

    const subscribers = await listActiveSubscribersForDelivery(baseUrl);
    if (subscribers.length === 0) {
      return NextResponse.json(
        { ok: true, sent: 0, failed: 0, message: "No active subscribers." },
        { headers: { "Cache-Control": "no-store, private" } }
      );
    }

    let sent = 0;
    let failed = 0;

    for (const sub of subscribers) {
      const html = htmlTemplate.replaceAll("{{UNSUBSCRIBE_URL}}", sub.unsubscribe_url);
      const text = (textTemplate || `UAVNewTech Weekly Briefing\n${baseUrl}\nUnsubscribe: {{UNSUBSCRIBE_URL}}`)
        .replaceAll("{{UNSUBSCRIBE_URL}}", sub.unsubscribe_url);

      try {
        await sendSingleEmail({
          to: sub.email,
          subject,
          html,
          text,
          unsubscribeUrl: sub.unsubscribe_url,
        });
        sent += 1;
      } catch {
        failed += 1;
      }
    }

    return NextResponse.json(
      { ok: true, sent, failed },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Internal newsletter delivery failed" },
      { status: 500, headers: { "Cache-Control": "no-store, private" } }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { error: "Method Not Allowed" },
    { status: 405, headers: { "Cache-Control": "no-store, private" } }
  );
}

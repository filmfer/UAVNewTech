import { NextResponse } from "next/server";
import { normalizeAndValidateEmail, signUnsubscribeToken } from "@/lib/crypto";
import { upsertSubscriber } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/mailer";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

function getPublicBaseUrl(request: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  const origin = request.headers.get("origin");
  if (origin && origin.startsWith("https://")) return origin.replace(/\/+$/, "");
  const host = request.headers.get("host");
  if (host) return `https://${host}`;
  return "https://uavnewtech.vercel.app";
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "subscribe", 6, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again shortly." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSec),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Honeypot trap for bots (silently accept to avoid probing)
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json(
      {
        ok: true,
        message: "You are subscribed to the UAVNewTech Weekly Briefing.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const normalized = normalizeAndValidateEmail(body.email);
  if (!normalized) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const { id, isNewOrReactivated } = await upsertSubscriber(normalized);

    if (isNewOrReactivated) {
      const baseUrl = getPublicBaseUrl(request);
      const token = signUnsubscribeToken(id);
      const unsubscribeUrl = `${baseUrl}/unsubscribe?token=${encodeURIComponent(token)}`;
      // Best-effort welcome email (never fails subscription if SMTP isn't configured)
      sendWelcomeEmail(normalized, unsubscribeUrl, baseUrl).catch(() => {});
    }

    // Anti-enumeration: identical neutral success response regardless of prior status
    return NextResponse.json(
      {
        ok: true,
        message:
          "Subscription confirmed. You will receive the Monday research briefing; your email is stored encrypted and can be removed anytime.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    // Never log or echo user emails or internal DB credentials
    return NextResponse.json(
      {
        ok: false,
        error: "Subscription service is temporarily unavailable. Please try again later.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}

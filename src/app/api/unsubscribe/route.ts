import { NextResponse } from "next/server";
import {
  normalizeAndValidateEmail,
  signUnsubscribeToken,
  verifyUnsubscribeToken,
} from "@/lib/crypto";
import { findActiveSubscriberIdByEmail, unsubscribeById } from "@/lib/db";
import { isMailerConfigured, sendUnsubscribeConfirmationEmail } from "@/lib/mailer";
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

/**
 * POST /api/unsubscribe
 * Supports:
 *   1. Instant verified removal via signed HMAC token (JSON `{ token }` or RFC 8058
 *      one-click `List-Unsubscribe-Post` with `?token=...` in query string).
 *   2. Self-service removal request via `{ email }` — sends a 30-min signed link when
 *      SMTP is configured, or safely scrubs directly while returning a uniform
 *      anti-enumeration response so subscriber existence can never be probed.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const queryToken = url.searchParams.get("token")?.trim();

  let bodyToken: string | undefined;
  let bodyEmail: unknown;
  let honeypot = "";

  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body.token === "string") bodyToken = body.token.trim();
      bodyEmail = body.email;
      if (typeof body.website === "string") honeypot = body.website.trim();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid request payload." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  // Flow 1: Cryptographically verified one-click token removal
  const token = bodyToken || queryToken;
  if (token) {
    const verification = verifyUnsubscribeToken(token);
    if (!verification.valid) {
      return NextResponse.json(
        {
          ok: false,
          error:
            verification.reason === "Token expired"
              ? "This removal link has expired. Please request a fresh link below."
              : "Invalid removal link. Please request a fresh link below.",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    try {
      await unsubscribeById(verification.subscriberId);
      return NextResponse.json(
        {
          ok: true,
          mode: "removed",
          message:
            "Your email address has been unsubscribed and permanently erased from our encrypted store.",
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    } catch {
      return NextResponse.json(
        { ok: false, error: "Removal service temporarily unavailable." },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  // Flow 2: Self-service email removal request (rate-limited + anti-enumeration)
  const ip = getClientIp(request);
  const rl = checkRateLimit(ip, "unsubscribe", 5, 10 * 60 * 1000);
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

  if (honeypot.length > 0) {
    return NextResponse.json(
      {
        ok: true,
        mode: "requested",
        message:
          "If that address is subscribed, your removal request has been processed.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const normalized = normalizeAndValidateEmail(bodyEmail);
  if (!normalized) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const subscriberId = await findActiveSubscriberIdByEmail(normalized);
    const mailerReady = isMailerConfigured();

    if (subscriberId) {
      if (mailerReady) {
        // Send a 30-minute signed confirmation link so third parties cannot grief/unsubscribe others
        const baseUrl = getPublicBaseUrl(request);
        const signedToken = signUnsubscribeToken(subscriberId, 30 * 60);
        const confirmUrl = `${baseUrl}/unsubscribe?token=${encodeURIComponent(signedToken)}`;
        await sendUnsubscribeConfirmationEmail(normalized, confirmUrl);
      } else {
        // Direct cryptographic scrub if SMTP is not configured
        await unsubscribeById(subscriberId);
      }
    }

    // Uniform anti-enumeration response regardless of whether the address existed
    return NextResponse.json(
      {
        ok: true,
        mode: mailerReady ? "confirmation_sent" : "processed",
        message: mailerReady
          ? "If this email address is subscribed, a signed one-click removal link (valid for 30 minutes) has been sent to your inbox."
          : "If this email address was subscribed, it has been removed and erased from our encrypted store.",
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Removal service temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}

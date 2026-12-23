import { NextResponse } from "next/server";
import { verifyNewsletterApiSecret } from "@/lib/crypto";
import { listActiveSubscribersForDelivery } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Strictly private internal endpoint consumed ONLY by GitHub Actions newsletter.py.
 * Requires Authorization: Bearer <NEWSLETTER_API_SECRET> verified with timingSafeEqual.
 * Never cached, never exposed to browsers, returns pre-signed per-user unsubscribe URLs.
 */
export async function POST(request: Request) {
  const auth = request.headers.get("authorization");
  if (!verifyNewsletterApiSecret(auth)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store, private" } }
    );
  }

  try {
    const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    const host = request.headers.get("host");
    const baseUrl = envUrl || (host ? `https://${host}` : "https://uavnewtech.vercel.app");

    const subscribers = await listActiveSubscribersForDelivery(baseUrl);
    return NextResponse.json(
      { count: subscribers.length, subscribers },
      {
        headers: {
          "Cache-Control": "no-store, private, max-age=0",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load subscriber delivery list" },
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

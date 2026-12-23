import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
import {
  decryptEmail,
  encryptEmail,
  hashEmail,
  signUnsubscribeToken,
} from "./crypto";

let schemaInitialized = false;

function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return neon(url);
}

async function ensureSchema() {
  if (schemaInitialized) return;
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS subscribers (
      id TEXT PRIMARY KEY,
      email_hash TEXT UNIQUE NOT NULL,
      email_encrypted TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      unsubscribed_at TIMESTAMPTZ
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_subscribers_status ON subscribers (status)
  `;
  schemaInitialized = true;
}

export async function upsertSubscriber(normalizedEmail: string): Promise<{
  id: string;
  isNewOrReactivated: boolean;
}> {
  await ensureSchema();
  const sql = getSql();
  const emailHash = hashEmail(normalizedEmail);
  const emailEncrypted = encryptEmail(normalizedEmail);

  const existing = (await sql`
    SELECT id, status FROM subscribers WHERE email_hash = ${emailHash} LIMIT 1
  `) as Array<{ id: string; status: string }>;

  if (existing.length > 0) {
    const row = existing[0];
    if (row.status === "active") {
      return { id: row.id, isNewOrReactivated: false };
    }
    await sql`
      UPDATE subscribers
      SET status = 'active',
          email_encrypted = ${emailEncrypted},
          unsubscribed_at = NULL
      WHERE id = ${row.id}
    `;
    return { id: row.id, isNewOrReactivated: true };
  }

  const id = crypto.randomUUID();
  await sql`
    INSERT INTO subscribers (id, email_hash, email_encrypted, status)
    VALUES (${id}, ${emailHash}, ${emailEncrypted}, 'active')
  `;
  return { id, isNewOrReactivated: true };
}

export async function findActiveSubscriberIdByEmail(
  normalizedEmail: string
): Promise<string | null> {
  await ensureSchema();
  const sql = getSql();
  const emailHash = hashEmail(normalizedEmail);
  const rows = (await sql`
    SELECT id FROM subscribers WHERE email_hash = ${emailHash} AND status = 'active' LIMIT 1
  `) as Array<{ id: string }>;
  return rows.length > 0 ? rows[0].id : null;
}

export async function unsubscribeById(subscriberId: string): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  // Cryptographically scrub the encrypted email upon removal
  const rows = (await sql`
    UPDATE subscribers
    SET status = 'unsubscribed',
        email_encrypted = 'REDACTED',
        unsubscribed_at = NOW()
    WHERE id = ${subscriberId}
    RETURNING id
  `) as Array<{ id: string }>;
  return rows.length > 0;
}

export async function listActiveSubscribersForDelivery(
  baseUrl: string
): Promise<Array<{ email: string; unsubscribe_url: string }>> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT id, email_encrypted
    FROM subscribers
    WHERE status = 'active' AND email_encrypted <> 'REDACTED'
    ORDER BY created_at ASC
  `) as Array<{ id: string; email_encrypted: string }>;

  const cleanBase = baseUrl.replace(/\/+$/, "");
  const output: Array<{ email: string; unsubscribe_url: string }> = [];

  for (const row of rows) {
    try {
      const email = decryptEmail(row.email_encrypted);
      const token = signUnsubscribeToken(row.id);
      output.push({
        email,
        unsubscribe_url: `${cleanBase}/unsubscribe?token=${encodeURIComponent(token)}`,
      });
    } catch {
      // Skip corrupted records silently without leaking any PII
    }
  }

  return output;
}

"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";

  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    token ? "loading" : "idle"
  );
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function processSignedRemoval() {
      try {
        const res = await fetch("/api/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (res.ok && data.ok) {
          setStatus("success");
          setMessage(
            data.message ||
              "Your email has been unsubscribed and permanently erased."
          );
        } else {
          setStatus("error");
          setMessage(
            data.error || "This removal link is invalid or has expired."
          );
        }
      } catch {
        if (!cancelled) {
          setStatus("error");
          setMessage("Network error while processing your removal.");
        }
      }
    }

    processSignedRemoval();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleEmailRemovalRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;

    setStatus("loading");
    setMessage("");
    try {
      const res = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), website }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatus("success");
        setMessage(data.message);
        setEmail("");
      } else {
        setStatus("error");
        setMessage(data.error || "Unable to process request.");
      }
    } catch {
      setStatus("error");
      setMessage("Network error. Please try again.");
    }
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <div className="border border-hairline bg-sheet p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-pine">
          Privacy &amp; Subscription Management
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          Remove your email
        </h1>

        {token && status === "loading" && (
          <p className="mt-4 text-sm text-slateink">
            Verifying your cryptographic removal link and scrubbing your record...
          </p>
        )}

        {status === "success" && (
          <div className="mt-5 border-l-2 border-pine bg-teal-50/50 p-4">
            <p className="text-sm font-medium text-ink">{message}</p>
            <p className="mt-2 text-xs text-slateink">
              You can re-subscribe anytime from the archive homepage.
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="mt-5 border-l-2 border-red-600 bg-red-50/50 p-4">
            <p className="text-sm text-red-800">{message}</p>
          </div>
        )}

        {(!token || status === "error") && status !== "success" && (
          <form onSubmit={handleEmailRemovalRequest} className="mt-6 space-y-4" noValidate>
            <p className="text-sm leading-relaxed text-slateink">
              Enter your email address below. To prevent unauthorized changes or address
              enumeration, we verify ownership before erasing your encrypted subscription record.
            </p>

            {/* Honeypot */}
            <div className="hidden" aria-hidden="true">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="unsub-email"
                className="block font-mono text-[11px] uppercase tracking-[0.1em] text-slateink"
              >
                Subscribed Email Address
              </label>
              <input
                id="unsub-email"
                type="email"
                required
                autoComplete="email"
                placeholder="researcher@institution.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={status === "loading"}
                className="mt-1.5 w-full border border-hairline bg-paper px-3.5 py-2.5 text-sm text-ink focus:border-pine focus:outline-none focus:ring-1 focus:ring-pine"
              />
            </div>

            <button
              type="submit"
              disabled={status === "loading"}
              className="w-full bg-ink px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-pine disabled:opacity-60"
            >
              {status === "loading" ? "Processing..." : "Request Email Removal"}
            </button>
          </form>
        )}

        <div className="mt-8 border-t border-hairline pt-5 text-xs text-slateink">
          <Link
            href="/"
            className="font-medium text-ink underline decoration-hairline underline-offset-4 hover:decoration-ink"
          >
            &larr; Return to UAVNewTech Archive
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-hairline bg-sheet">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 lg:px-8">
          <Link href="/" className="font-serif text-xl font-bold tracking-tight text-ink">
            UAVNewTech
          </Link>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-slateink">
            Unsubscribe
          </span>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="mx-auto max-w-lg px-6 py-16 text-sm text-slateink">
            Loading...
          </div>
        }
      >
        <UnsubscribeContent />
      </Suspense>
    </div>
  );
}

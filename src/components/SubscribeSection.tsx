"use client";

import React, { useState } from "react";
import Link from "next/link";

export function SubscribeSection() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;

    setStatus("loading");
    setMessage("");

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), website }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatus("success");
        setMessage(data.message || "Subscription confirmed.");
        setEmail("");
      } else {
        setStatus("error");
        setMessage(data.error || "Unable to complete subscription.");
      }
    } catch {
      setStatus("error");
      setMessage("Network error. Please try again.");
    }
  }

  return (
    <section
      id="subscribe"
      aria-labelledby="subscribe-heading"
      className="border-t-2 border-ink bg-sheet"
    >
      <div className="mx-auto max-w-6xl px-6 py-14 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-pine">
              Weekly Scientific Briefing
            </p>
            <h2
              id="subscribe-heading"
              className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-[34px]"
            >
              Peer-reviewed UAV &amp; remote sensing intelligence, every Monday.
            </h2>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-slateink">
              Four prioritized scientific papers and three vetted technical editorials, distilled
              into crisp scientific prose with direct DOI and source links. No marketing noise, no
              social-media filler.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="border border-hairline bg-paper p-6 sm:p-7">
              <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                {/* Honeypot anti-bot field */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="website-field">Website</label>
                  <input
                    id="website-field"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <label
                  htmlFor="subscriber-email"
                  className="block font-mono text-[11px] uppercase tracking-[0.1em] text-slateink"
                >
                  Research or Work Email
                </label>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    id="subscriber-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="researcher@institution.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={status === "loading"}
                    className="w-full flex-1 border border-hairline bg-sheet px-3.5 py-2.5 text-sm text-ink placeholder:text-slateink/50 focus:border-pine focus:outline-none focus:ring-1 focus:ring-pine"
                  />
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="inline-flex items-center justify-center whitespace-nowrap bg-ink px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-pine disabled:opacity-60"
                  >
                    {status === "loading" ? "Subscribing..." : "Subscribe"}
                  </button>
                </div>

                {message && (
                  <p
                    role="status"
                    className={`pt-1 text-sm ${
                      status === "success" ? "text-pine" : "text-red-700"
                    }`}
                  >
                    {message}
                  </p>
                )}
              </form>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-4 text-xs text-slateink">
                <span className="inline-flex items-center gap-1.5">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    className="h-3.5 w-3.5 text-pine"
                    aria-hidden="true"
                  >
                    <path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6l7-3Z" />
                    <path d="M9.5 12l1.8 1.8 3.7-3.8" />
                  </svg>
                  AES-256 encrypted storage &middot; Individual delivery &middot; Zero data sharing
                </span>
                <Link
                  href="/unsubscribe"
                  className="underline decoration-hairline underline-offset-4 transition-colors hover:text-ink hover:decoration-ink"
                >
                  Manage or remove email
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

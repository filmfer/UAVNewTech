import React from "react";
import Link from "next/link";
import { getArticlesArchive } from "@/lib/articles";
import { ArchiveClient } from "@/components/ArchiveClient";
import { SubscribeSection } from "@/components/SubscribeSection";

export const revalidate = 300;

function formatUpdatedDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return dt.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function HomePage() {
  const archive = getArticlesArchive();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Editorial Folio Navigation */}
      <header className="border-b border-hairline bg-sheet">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 lg:px-8">
          <div className="flex items-baseline gap-3">
            <Link
              href="/"
              className="font-serif text-xl font-bold tracking-tight text-ink"
            >
              UAVNewTech
            </Link>
            <span className="hidden font-mono text-[10.5px] uppercase tracking-[0.14em] text-slateink sm:inline">
              Research Briefing
            </span>
          </div>

          <nav
            aria-label="Primary"
            className="flex items-center gap-5 text-xs font-medium text-slateink"
          >
            <a href="#archive" className="transition-colors hover:text-ink">
              Archive
            </a>
            <a href="#subscribe" className="transition-colors hover:text-ink">
              Subscribe
            </a>
            <Link href="/unsubscribe" className="transition-colors hover:text-ink">
              Unsubscribe
            </Link>
            <a
              href="https://github.com/filmfer/UAVNewTech"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden border-l border-hairline pl-5 font-mono text-[11px] transition-colors hover:text-ink sm:inline"
            >
              GitHub &rarr;
            </a>
          </nav>
        </div>
      </header>

      {/* Editorial Masthead with Adapted Banner */}
      <section className="border-b border-hairline bg-[#0F172A] text-white">
        <div className="mx-auto max-w-6xl">
          <div className="relative overflow-hidden">
            {/* Adapted Editorial Header Artwork */}
            <img
              src="/images/header-banner.jpg"
              alt="Surveying VTOL UAV performing LiDAR topographic scanning beneath an Earth-observation satellite"
              className="h-[290px] w-full object-cover object-right sm:h-[360px] lg:h-[400px]"
            />

            {/* Restrained left-side scrim ensuring high legibility over calm negative space */}
            <div
              className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/95 via-[#0B1220]/70 to-transparent"
              aria-hidden="true"
            />

            <div className="absolute inset-0 flex items-center">
              <div className="max-w-xl px-6 py-8 sm:px-10 lg:px-12">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-teal-300">
                  Scientific &amp; Technical Intelligence
                </p>
                <h1 className="mt-2.5 font-serif text-3xl font-semibold leading-[1.15] tracking-tight text-white sm:text-5xl">
                  Real innovation in UAVs, LiDAR &amp; Remote Sensing.
                </h1>
                <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-200/90 sm:text-[15px]">
                  Prioritizing peer-reviewed papers and preprints first, followed by vetted
                  scientific and geospatial editorials — synthesized for technical clarity.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <a
                    href="#subscribe"
                    className="inline-flex items-center bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-teal-50"
                  >
                    Receive Weekly Briefing
                  </a>
                  <a
                    href="#archive"
                    className="font-mono text-[11px] uppercase tracking-[0.1em] text-slate-200 underline decoration-slate-400/60 underline-offset-4 hover:text-white"
                  >
                    Explore {archive.total_count} indexed works
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Understated Metadata Ribbon */}
          <div className="grid grid-cols-2 divide-x divide-slate-800 border-t border-slate-800 bg-[#0B1220] px-4 py-3.5 text-xs sm:grid-cols-4 sm:px-8">
            <div className="px-3">
              <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                Scientific Papers
              </span>
              <span className="mt-0.5 block font-mono text-base font-semibold text-teal-300">
                {archive.scientific_count}
              </span>
            </div>
            <div className="px-3">
              <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                Credible Editorials
              </span>
              <span className="mt-0.5 block font-mono text-base font-semibold text-white">
                {archive.editorial_count}
              </span>
            </div>
            <div className="hidden px-3 sm:block">
              <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                Primary Indexes
              </span>
              <span className="mt-0.5 block text-xs text-slate-200">
                OpenAlex &middot; arXiv &middot; Curated Press
              </span>
            </div>
            <div className="hidden px-3 sm:block">
              <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                Last Indexed
              </span>
              <span className="mt-0.5 block font-mono text-xs text-slate-200">
                {formatUpdatedDate(archive.updated_at)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Archive */}
      <main id="archive" className="flex-1">
        <ArchiveClient articles={archive.articles} />
      </main>

      {/* Newsletter Subscription Section */}
      <SubscribeSection />

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-hairline bg-paper py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-xs text-slateink sm:flex-row sm:items-center lg:px-8">
          <p>
            <strong className="font-serif font-semibold text-ink">UAVNewTech</strong> &mdash;
            Automated scientific curation for UAVs, LiDAR &amp; Earth observation.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/unsubscribe" className="hover:text-ink underline underline-offset-4">
              Unsubscribe
            </Link>
            <a
              href="https://github.com/filmfer/UAVNewTech"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-ink underline underline-offset-4"
            >
              Source Repository
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

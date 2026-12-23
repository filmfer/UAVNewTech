"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { Article } from "@/lib/articles";
import { CATEGORIES, CATEGORY_LIST, type CategoryId } from "@/lib/categories";
import { CategoryIcon, EditorialTierIcon, ScientificTierIcon } from "./CategoryIcon";

interface ArchiveClientProps {
  articles: Article[];
}

type QuarterFilter = "all" | "Q4" | "Q3" | "Q2" | "Q1";
type SortMode = "newest" | "innovation" | "scientific";

const PAGE_SIZE = 16;

function formatDate(iso: string): string {
  if (!iso) return "";
  const dt = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function getQuarter(iso: string): QuarterFilter {
  if (!iso || iso.length < 7) return "Q4";
  const month = Number(iso.slice(5, 7));
  if (month >= 1 && month <= 3) return "Q1";
  if (month >= 4 && month <= 6) return "Q2";
  if (month >= 7 && month <= 9) return "Q3";
  return "Q4";
}

export function ArchiveClient({ articles }: ArchiveClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | "all">("all");
  const [selectedTier, setSelectedTier] = useState<"all" | "scientific" | "editorial">("all");
  const [selectedQuarter, setSelectedQuarter] = useState<QuarterFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, selectedTier, selectedQuarter, sortMode, query]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: articles.length };
    for (const c of CATEGORY_LIST) counts[c.id] = 0;
    for (const a of articles) {
      counts[a.category] = (counts[a.category] || 0) + 1;
    }
    return counts;
  }, [articles]);

  const filtered = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const matched = articles.filter((a) => {
      if (selectedCategory !== "all" && a.category !== selectedCategory) return false;
      if (selectedTier !== "all" && a.source_tier !== selectedTier) return false;
      if (selectedQuarter !== "all" && getQuarter(a.published_date) !== selectedQuarter) {
        return false;
      }
      if (tokens.length > 0) {
        const catMeta = CATEGORIES[a.category];
        const hay = [
          a.title,
          a.source_name,
          a.publication_type,
          a.key_takeaway,
          a.ai_summary,
          a.raw_abstract,
          a.doi,
          a.published_date,
          formatDate(a.published_date),
          catMeta?.name || "",
          (a.authors || []).join(" "),
        ]
          .join(" ")
          .toLowerCase();

        // Multi-word AND matching for precise scientific lookup
        for (const tok of tokens) {
          if (!hay.includes(tok)) return false;
        }
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortMode === "innovation") {
        if (b.innovation_score !== a.innovation_score) {
          return b.innovation_score - a.innovation_score;
        }
        return (b.published_date || "").localeCompare(a.published_date || "");
      }
      if (sortMode === "scientific") {
        const tierDiff =
          (b.source_tier === "scientific" ? 1 : 0) -
          (a.source_tier === "scientific" ? 1 : 0);
        if (tierDiff !== 0) return tierDiff;
        if (b.innovation_score !== a.innovation_score) {
          return b.innovation_score - a.innovation_score;
        }
        return (b.published_date || "").localeCompare(a.published_date || "");
      }
      // newest first
      const dateCmp = (b.published_date || "").localeCompare(a.published_date || "");
      if (dateCmp !== 0) return dateCmp;
      return b.innovation_score - a.innovation_score;
    });
  }, [articles, selectedCategory, selectedTier, selectedQuarter, sortMode, query]);

  const isDefaultView =
    selectedCategory === "all" &&
    selectedTier === "all" &&
    selectedQuarter === "all" &&
    sortMode === "newest" &&
    !query.trim();

  const leadArticle = isDefaultView
    ? filtered.find((a) => a.source_tier === "scientific") || filtered[0]
    : null;

  const listArticles = leadArticle
    ? filtered.filter((a) => a.id !== leadArticle.id)
    : filtered;

  const displayedArticles = listArticles.slice(0, visibleCount);
  const hasMore = displayedArticles.length < listArticles.length;

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 lg:px-8">
      {/* Category Navigation & Search Controls */}
      <div className="border-b border-hairline pb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-slateink">
              2026 Research Index
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
              Browse &amp; Search by Technical Domain
            </h2>
          </div>

          {/* Search Bar */}
          <div className="w-full md:w-80">
            <label htmlFor="archive-search" className="sr-only">
              Search papers, abstracts, authors, DOIs, or sensors
            </label>
            <input
              id="archive-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, abstracts, authors, DOI, sensors..."
              className="w-full border border-hairline bg-sheet px-3.5 py-2 text-xs text-ink placeholder:text-slateink/60 focus:border-pine focus:outline-none focus:ring-1 focus:ring-pine"
            />
          </div>
        </div>

        {/* Category Pills with Accurate SVG Icons */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === "all"
                ? "border-ink bg-ink text-white"
                : "border-hairline bg-sheet text-slateink hover:border-ink/40 hover:text-ink"
            }`}
          >
            <span>All Domains</span>
            <span
              className={`font-mono text-[10px] ${
                selectedCategory === "all" ? "text-white/75" : "text-slateink/70"
              }`}
            >
              {categoryCounts.all}
            </span>
          </button>

          {CATEGORY_LIST.map((cat) => {
            const active = selectedCategory === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                style={
                  active
                    ? { backgroundColor: cat.accent, borderColor: cat.accent, color: "#FFFFFF" }
                    : undefined
                }
                className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? ""
                    : "border-hairline bg-sheet text-slateink hover:border-ink/40 hover:text-ink"
                }`}
              >
                <span style={!active ? { color: cat.accent } : undefined}>
                  <CategoryIcon category={cat.id} className="h-3.5 w-3.5" />
                </span>
                <span>{cat.shortName}</span>
                <span
                  className={`font-mono text-[10px] ${
                    active ? "text-white/80" : "text-slateink/70"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Secondary Filter Ribbon: Tier, Quarter (2026), Sort, Count */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Source Tier */}
            <div
              className="inline-flex border border-hairline bg-sheet p-0.5 text-xs"
              role="group"
              aria-label="Filter by source tier"
            >
              {(
                [
                  { id: "all", label: "All Sources" },
                  { id: "scientific", label: "Scientific" },
                  { id: "editorial", label: "Editorial" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTier(t.id)}
                  className={`px-2.5 py-1 font-medium transition-colors ${
                    selectedTier === t.id
                      ? "bg-ink text-white"
                      : "text-slateink hover:text-ink"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* 2026 Quarter Filter */}
            <div
              className="inline-flex border border-hairline bg-sheet p-0.5 font-mono text-[11px]"
              role="group"
              aria-label="Filter by 2026 quarter"
            >
              {(
                [
                  { id: "all", label: "All 2026" },
                  { id: "Q4", label: "Q4" },
                  { id: "Q3", label: "Q3" },
                  { id: "Q2", label: "Q2" },
                  { id: "Q1", label: "Q1" },
                ] as const
              ).map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedQuarter(q.id)}
                  className={`px-2.5 py-1 transition-colors ${
                    selectedQuarter === q.id
                      ? "bg-pine text-white"
                      : "text-slateink hover:text-ink"
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-slateink">
            <label className="inline-flex items-center gap-1.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.08em]">
                Sort
              </span>
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                className="border border-hairline bg-sheet px-2 py-1 text-xs text-ink focus:border-pine focus:outline-none"
              >
                <option value="newest">Newest First</option>
                <option value="innovation">Highest Innovation</option>
                <option value="scientific">Scientific First</option>
              </select>
            </label>

            <span className="font-mono text-[11px] text-slateink">
              {filtered.length} / {articles.length} works
            </span>
          </div>
        </div>

        {selectedCategory !== "all" && (
          <p className="mt-3 text-xs text-slateink">
            <strong className="font-semibold text-ink">
              {CATEGORIES[selectedCategory].name}:
            </strong>{" "}
            {CATEGORIES[selectedCategory].description}
          </p>
        )}
      </div>

      {/* Empty State */}
      {filtered.length === 0 && (
        <div className="my-14 border border-hairline bg-sheet p-10 text-center">
          <p className="font-serif text-xl text-ink">No matching articles in this filter.</p>
          <p className="mt-1 text-sm text-slateink">
            Try broadening your keywords or clearing the category and quarter filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setSelectedTier("all");
              setSelectedQuarter("all");
              setSortMode("newest");
              setQuery("");
            }}
            className="mt-4 border border-ink px-4 py-1.5 text-xs font-medium text-ink hover:bg-ink hover:text-white"
          >
            Reset all filters
          </button>
        </div>
      )}

      {/* Featured Lead Scientific Paper */}
      {leadArticle && (
        <article className="mt-8 border border-hairline bg-sheet p-6 sm:p-8 lg:p-10">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-pine">
                  Lead Scientific Highlight
                </span>
                <span className="text-hairline">&middot;</span>
                <CategoryBadge category={leadArticle.category} />
                <TierBadge
                  tier={leadArticle.source_tier}
                  publicationType={leadArticle.publication_type}
                />
              </div>

              <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug tracking-tight text-ink sm:text-[30px]">
                <a
                  href={leadArticle.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-pine transition-colors"
                >
                  {leadArticle.title}
                </a>
              </h3>

              <p className="mt-3 text-[15px] font-medium leading-relaxed text-ink/90">
                {leadArticle.key_takeaway}
              </p>
              <p className="mt-2.5 text-[15px] leading-relaxed text-slateink">
                {leadArticle.ai_summary}
              </p>

              <div className="mt-5">
                <a
                  href={leadArticle.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 border-b border-pine pb-0.5 text-sm font-medium text-pine transition-colors hover:border-ink hover:text-ink"
                >
                  <span>Read original publication</span>
                  <span aria-hidden="true">&rarr;</span>
                </a>
              </div>
            </div>

            <aside className="flex flex-col justify-between border-t border-hairline pt-5 text-xs text-slateink lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
              <dl className="space-y-3">
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-slateink/70">
                    Journal / Venue
                  </dt>
                  <dd className="mt-0.5 font-medium text-ink">{leadArticle.source_name}</dd>
                </div>
                {leadArticle.authors?.length > 0 && (
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-slateink/70">
                      Authors
                    </dt>
                    <dd className="mt-0.5 text-ink/90">
                      {leadArticle.authors.slice(0, 4).join(", ")}
                      {leadArticle.authors.length > 4 ? " et al." : ""}
                    </dd>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-slateink/70">
                      Published
                    </dt>
                    <dd className="mt-0.5 font-mono text-ink">
                      {formatDate(leadArticle.published_date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-slateink/70">
                      Innovation Index
                    </dt>
                    <dd className="mt-0.5 font-mono text-pine font-semibold">
                      {leadArticle.innovation_score}/100
                    </dd>
                  </div>
                </div>
                {leadArticle.doi && (
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-slateink/70">
                      Identifier
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-[11px] text-slateink">
                      DOI: {leadArticle.doi}
                    </dd>
                  </div>
                )}
              </dl>
            </aside>
          </div>
        </article>
      )}

      {/* Categorized Article Index */}
      {displayedArticles.length > 0 && (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {displayedArticles.map((article) => (
            <article
              key={article.id}
              className="flex flex-col justify-between border border-hairline bg-sheet p-6 transition-colors hover:border-ink/35"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CategoryBadge category={article.category} />
                  <TierBadge
                    tier={article.source_tier}
                    publicationType={article.publication_type}
                  />
                </div>

                <h3 className="mt-3.5 font-serif text-[20px] font-semibold leading-snug text-ink">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-pine"
                  >
                    {article.title}
                  </a>
                </h3>

                <p className="mt-2 font-mono text-[11px] text-slateink">
                  <span className="font-sans font-medium text-ink/80">
                    {article.source_name}
                  </span>
                  {article.published_date ? ` · ${formatDate(article.published_date)}` : ""}
                  {article.authors?.length > 0
                    ? ` · ${article.authors[0]}${article.authors.length > 1 ? " et al." : ""}`
                    : ""}
                </p>

                {article.key_takeaway && (
                  <p className="mt-3 text-[13.5px] font-medium leading-relaxed text-ink/90">
                    {article.key_takeaway}
                  </p>
                )}

                <p className="mt-2 text-[14px] leading-relaxed text-slateink">
                  {article.ai_summary}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-hairline pt-4">
                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine transition-colors hover:text-ink"
                >
                  <span>
                    {article.source_tier === "scientific"
                      ? "Original paper"
                      : "Original editorial"}
                  </span>
                  <span aria-hidden="true">&rarr;</span>
                </a>

                <span className="font-mono text-[10.5px] text-slateink/80">
                  {article.doi ? `DOI:${article.doi}` : article.source_domain}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Clean Load More Pagination */}
      {hasMore && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="border border-ink bg-sheet px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-ink transition-colors hover:bg-ink hover:text-white"
          >
            Load more ({listArticles.length - displayedArticles.length} remaining)
          </button>
        </div>
      )}
    </div>
  );
}

function CategoryBadge({ category }: { category: CategoryId }) {
  const meta = CATEGORIES[category] || CATEGORIES["autonomous-uav-ai"];
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em]"
      style={{ color: meta.accent }}
    >
      <CategoryIcon category={meta.id} className="h-3.5 w-3.5" />
      <span>{meta.shortName}</span>
    </span>
  );
}

function TierBadge({
  tier,
  publicationType,
}: {
  tier: "scientific" | "editorial";
  publicationType: string;
}) {
  const isSci = tier === "scientific";
  return (
    <span
      className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.05em] ${
        isSci
          ? "border-teal-200 bg-teal-50/70 text-pine"
          : "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      {isSci ? (
        <ScientificTierIcon className="h-3 w-3" />
      ) : (
        <EditorialTierIcon className="h-3 w-3" />
      )}
      <span>{publicationType || (isSci ? "Scientific" : "Editorial")}</span>
    </span>
  );
}

import fs from "node:fs";
import path from "node:path";
import type { CategoryId } from "./categories";

export interface Article {
  id: string;
  title: string;
  url: string;
  source_name: string;
  source_domain: string;
  source_tier: "scientific" | "editorial";
  publication_type: string;
  category: CategoryId;
  authors: string[];
  published_date: string;
  date_scraped: string;
  doi: string;
  raw_abstract: string;
  ai_summary: string;
  key_takeaway: string;
  innovation_score: number;
}

export interface ArticlesArchive {
  updated_at: string;
  total_count: number;
  scientific_count: number;
  editorial_count: number;
  articles: Article[];
}

export function getArticlesArchive(): ArticlesArchive {
  const filePath = path.join(process.cwd(), "data", "articles.json");
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as ArticlesArchive;
    return {
      updated_at: parsed.updated_at || new Date().toISOString(),
      total_count: parsed.articles?.length || 0,
      scientific_count:
        parsed.articles?.filter((a) => a.source_tier === "scientific").length || 0,
      editorial_count:
        parsed.articles?.filter((a) => a.source_tier !== "scientific").length || 0,
      articles: parsed.articles || [],
    };
  } catch {
    return {
      updated_at: new Date().toISOString(),
      total_count: 0,
      scientific_count: 0,
      editorial_count: 0,
      articles: [],
    };
  }
}

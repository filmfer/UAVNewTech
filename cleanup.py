"""
UAVNewTech Monthly Archive Janitor (v2)
Removes articles older than DAYS_TO_KEEP from data/articles.json and
synchronizes top_drone_remote_sensing_links.txt.
"""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
ARTICLES_JSON = BASE_DIR / "data" / "articles.json"
LEGACY_TXT = BASE_DIR / "top_drone_remote_sensing_links.txt"
DAYS_TO_KEEP = 365


def run_cleanup() -> None:
    if not ARTICLES_JSON.exists():
        print("Archive file not found. Nothing to clean.")
        return

    print(f"Starting monthly cleanup (threshold: {DAYS_TO_KEEP} days)...")
    data = json.loads(ARTICLES_JSON.read_text(encoding="utf-8"))
    articles = data.get("articles", [])
    cutoff = datetime.now(timezone.utc) - timedelta(days=DAYS_TO_KEEP)

    kept = []
    removed = 0
    for article in articles:
        date_str = (article.get("date_scraped") or article.get("published_date") or "")[:10]
        keep = True
        if date_str:
            try:
                dt = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
                if dt < cutoff:
                    keep = False
            except ValueError:
                keep = True
        if keep:
            kept.append(article)
        else:
            removed += 1

    if removed == 0:
        print(f"Archive is clean ({len(kept)} articles retained).")
        return

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    data["updated_at"] = now_iso
    data["total_count"] = len(kept)
    data["scientific_count"] = sum(1 for a in kept if a.get("source_tier") == "scientific")
    data["editorial_count"] = sum(1 for a in kept if a.get("source_tier") == "editorial")
    data["articles"] = kept

    ARTICLES_JSON.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Resync legacy txt
    lines = []
    for a in kept:
        lines.append(
            f"Date Scraped: {a.get('date_scraped', now_iso[:10])}\n"
            f"Tier: {a.get('source_tier', 'editorial')} | Category: {a.get('category', 'autonomous-uav-ai')}\n"
            f"Source: {a.get('source_name', '')}\n"
            f"Title: {a.get('title', '')}\n"
            f"Snippet: {a.get('ai_summary') or a.get('raw_abstract', '')}\n"
            f"Link: {a.get('url', '')}\n"
            f"{'-' * 40}\n"
        )
    LEGACY_TXT.write_text("".join(lines), encoding="utf-8")

    print(f"Cleanup complete: removed {removed} old articles, kept {len(kept)}.")


if __name__ == "__main__":
    run_cleanup()

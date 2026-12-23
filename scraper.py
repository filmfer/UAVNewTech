"""
UAVNewTech Intelligence Collector (v2)
--------------------------------------
Prioritizes real scientific innovation in UAVs, LiDAR, and Remote Sensing:
  Tier 1 (Highest Priority): Peer-reviewed scientific papers & preprints
      - OpenAlex scholarly index (IEEE, Elsevier/ScienceDirect, Springer, Nature, MDPI, ISPRS, Taylor & Francis, Wiley)
      - arXiv preprints (cs.RO, cs.CV, eess.IV, eess.SP)
      - Crossref recent journal publications
  Tier 2 (Secondary Priority): Credible scientific & geospatial editorials
      - Curated RSS/Atom feeds (Commercial UAV News, GIM International, Geospatial World, LiDAR News, ESA EO, NASA Earth Observatory, DroneLife)
      - Optional Google Custom Search restricted to scientific publishers & vetted editorials
  Strict Blocklist: Rejects social media, PR wires, stock releases, and retail listings.
  AI Synthesis: Uses Google Gemini (gemini-2.5-flash) to produce concise, engaging,
      scientifically rigorous abstracts and innovation scores.
"""

import hashlib
import html
import json
import logging
import os
import re
import ssl
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from categories import CATEGORIES, CATEGORY_ORDER, classify_category_fallback

SSL_CONTEXT = ssl.create_default_context()


def http_get(url: str, params: Optional[Dict[str, Any]] = None, timeout: int = 20) -> bytes:
    """HTTPS GET using the OS trust store with full TLS verification."""
    if params:
        qs = urllib.parse.urlencode(params)
        sep = "&" if "?" in url else "?"
        url = f"{url}{sep}{qs}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, application/xml, application/rss+xml, text/xml, */*",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CONTEXT) as resp:
        return resp.read()


def http_post_json(
    url: str,
    body: Dict[str, Any],
    params: Optional[Dict[str, Any]] = None,
    timeout: int = 45,
) -> Dict[str, Any]:
    """HTTPS POST JSON using the OS trust store with full TLS verification."""
    if params:
        qs = urllib.parse.urlencode(params)
        sep = "&" if "?" in url else "?"
        url = f"{url}{sep}{qs}"
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "User-Agent": USER_AGENT,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CONTEXT) as resp:
        return json.loads(resp.read().decode("utf-8"))

# --- Paths & Config ---
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
ARTICLES_JSON = DATA_DIR / "articles.json"
LEGACY_TXT = BASE_DIR / "top_drone_remote_sensing_links.txt"
LOG_FILE = BASE_DIR / "scraper.log"

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or ""
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY") or ""
SITE_ID = os.getenv("CUSTOM_SEARCH_ENGINE_ID") or ""
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

MAX_ARTICLES_STORED = 250
MAX_NEW_PER_RUN = 18
LOOKBACK_DAYS = 45
REQUEST_TIMEOUT = 20

USER_AGENT = "UAVNewTech-ResearchAgent/2.0 (https://github.com/filmfer/UAVNewTech; mailto:filmfer@gmail.com)"

# --- Logging ---
logging.basicConfig(
    filename=str(LOG_FILE),
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
)

# --- Domain Governance ---
BLOCKED_DOMAINS = {
    # Social media & forums
    "facebook.com", "m.facebook.com", "instagram.com", "x.com", "twitter.com",
    "linkedin.com", "tiktok.com", "youtube.com", "youtu.be", "reddit.com",
    "pinterest.com", "threads.net", "quora.com", "medium.com",
    # PR wires & stock promotion
    "prnewswire.com", "globenewswire.com", "businesswire.com", "accesswire.com",
    "einpresswire.com", "otcmarkets.com", "markets.businessinsider.com",
    "benzinga.com", "marketwatch.com", "investing.com", "seekingalpha.com",
    "finance.yahoo.com", "yahoo.com", "streetinsider.com", "morningstar.com",
    # Retail / ecommerce / generic directories
    "amazon.com", "ebay.com", "aliexpress.com", "alibaba.com", "masterdrone.it",
    "bhphotovideo.com", "adorama.com", "store.dji.com", "shopify.com",
    "researchandmarkets.com", "mordorintelligence.com", "grandviewresearch.com",
    "fortunebusinessinsights.com", "marketsandmarkets.com", "precedenceresearch.com",
}

SCIENTIFIC_DOMAINS = {
    "arxiv.org", "doi.org", "ieeexplore.ieee.org", "sciencedirect.com",
    "mdpi.com", "nature.com", "science.org", "springer.com", "link.springer.com",
    "tandfonline.com", "onlinelibrary.wiley.com", "wiley.com", "isprs.org",
    "copernicus.org", "egusphere.copernicus.org", "frontiersin.org", "plos.org",
    "iopscience.iop.org", "spiedigitallibrary.org", "acs.org", "rsc.org",
    "academic.oup.com", "cambridge.org", "biorxiv.org", "eartharxiv.org",
    "essopenarchive.org", "agupubs.onlinelibrary.wiley.com", "cell.com",
    "pnas.org", "asprs.org", "ingentaconnect.com", "openalex.org",
}

HIGH_IMPACT_VENUES = [
    "remote sensing of environment",
    "isprs journal of photogrammetry and remote sensing",
    "ieee transactions on geoscience and remote sensing",
    "ieee geoscience and remote sensing letters",
    "computers and electronics in agriculture",
    "international journal of applied earth observation",
    "nature",
    "science",
    "remote sensing",
    "drones",
    "precision agriculture",
    "forest ecology and management",
    "ieee robotics and automation",
    "journal of field robotics",
    "giscience & remote sensing",
    "agricultural and forest meteorology",
    "biosystems engineering",
    "sensors",
    "arxiv",
]

EDITORIAL_DOMAINS = {
    "commercialuavnews.com": "Commercial UAV News",
    "gim-international.com": "GIM International",
    "geospatialworld.net": "Geospatial World",
    "lidarnews.com": "LiDAR News",
    "blog.lidarnews.com": "LiDAR News",
    "dronelife.com": "DroneLife",
    "esa.int": "ESA Earth Observation",
    "earthobservatory.nasa.gov": "NASA Earth Observatory",
    "nasa.gov": "NASA",
    "spectrum.ieee.org": "IEEE Spectrum",
    "technologyreview.com": "MIT Technology Review",
    "xyht.com": "xyHt Magazine",
    "gpsworld.com": "GPS World",
    "insideunmannedsystems.com": "Inside Unmanned Systems",
    "unmannedsystemstechnology.com": "Unmanned Systems Technology",
    "agfundernews.com": "AgFunderNews",
    "precisionag.com": "PrecisionAg",
    "phys.org": "Phys.org",
    "sciencedaily.com": "ScienceDaily",
    "eurekalert.org": "EurekAlert! (AAAS)",
    "bloomberg.com": "Bloomberg",
}

CURATED_RSS_FEEDS: List[Tuple[str, str, str]] = [
    ("GIM International", "https://www.gim-international.com/rss", "editorial"),
    ("Geospatial World", "https://www.geospatialworld.net/feed/", "editorial"),
    ("LiDAR News", "https://blog.lidarnews.com/feed/", "editorial"),
    ("GPS World", "https://www.gpsworld.com/feed/", "editorial"),
    ("xyHt Magazine", "https://www.xyht.com/feed/", "editorial"),
    ("DroneLife", "https://dronelife.com/feed/", "editorial"),
    ("IEEE Spectrum Robotics", "https://spectrum.ieee.org/feeds/topic/robotics.rss", "editorial"),
    ("Phys.org Earth Sciences", "https://phys.org/rss-feed/earth-news/", "editorial"),
]

OPENALEX_QUERIES = [
    "UAV LiDAR canopy forest photogrammetry",
    "unmanned aerial vehicle precision agriculture hyperspectral multispectral",
    "drone wildfire forest fire detection remote sensing",
    "autonomous UAV SLAM edge AI navigation remote sensing",
    "UAV synthetic aperture radar satellite fusion earth observation",
]

ARXIV_QUERIES = [
    '(all:"UAV" OR all:"drone" OR all:"unmanned aerial") AND (all:"LiDAR" OR all:"point cloud" OR all:"photogrammetry")',
    '(all:"UAV" OR all:"drone") AND (all:"wildfire" OR all:"forest fire" OR all:"forestry" OR all:"canopy")',
    '(all:"UAV" OR all:"drone") AND (all:"precision agriculture" OR all:"hyperspectral" OR all:"remote sensing")',
]

# Required domain relevance terms (at least one core term must appear)
CORE_RELEVANCE_TERMS = [
    "uav", "uas", "drone", "unmanned aerial", "lidar", "photogrammetry",
    "remote sensing", "hyperspectral", "multispectral", "synthetic aperture radar",
    "earth observation", "point cloud", "aerial mapping", "bathymetric",
    "thermal imagery", "canopy", "wildfire", "precision agriculture", "sar ",
    "sentinel-1", "sentinel-2", "insar", "bvlos", "vtol", "slam",
]

INNOVATION_SIGNAL_TERMS = [
    "novel", "framework", "architecture", "benchmark", "fusion", "real-time",
    "deep learning", "transformer", "gaussian splatting", "nerf", "foundation model",
    "self-supervised", "autonomous", "solid-state", "single-photon", "radiative transfer",
    "accuracy", "outperforms", "millimeter", "centimeter", "multi-modal", "swarm",
    "edge ai", "onboard", "breakthrough", "first-ever", "open-source", "dataset",
    "inversion", "biomass", "early detection", "spectral", "calibration", "algorithm",
]

SPAM_TITLE_PATTERNS = [
    "global strategic business report",
    "market size",
    "market forecast",
    "market share",
    "cagr",
    "stock",
    "completes private placement",
    "financial results",
    "webinar",
    "special issue",
    "call for papers",
    "video friday",
    "drone attack",
    "drone strike",
    "moratorium",
    "halts new drone",
    "ban on drones",
]


def get_domain(url: str) -> str:
    try:
        host = urllib.parse.urlparse(url).netloc.lower()
        return host[4:] if host.startswith("www.") else host
    except Exception:
        return ""


def is_blocked_url(url: str) -> bool:
    if not url or not url.startswith(("http://", "https://")):
        return True
    domain = get_domain(url)
    if not domain:
        return True
    for blocked in BLOCKED_DOMAINS:
        if domain == blocked or domain.endswith("." + blocked):
            return True
    return False


def is_spam_title(title: str) -> bool:
    low = title.lower()
    return any(pat in low for pat in SPAM_TITLE_PATTERNS)


def is_domain_relevant(title: str, abstract: str, source_tier: str = "scientific") -> bool:
    text = f"{title} {abstract}".lower()
    hits = sum(1 for term in CORE_RELEVANCE_TERMS if term in text)
    title_low = title.lower()
    title_hit = any(
        t in title_low
        for t in [
            "uav", "uas", "drone", "lidar", "remote sensing", "photogrammetry",
            "hyperspectral", "multispectral", "sar", "radar", "satellite",
            "earth observation", "canopy", "wildfire", "agriculture", "aerial",
            "point cloud", "forest", "autonomous", "mapping", "geospatial",
        ]
    )
    if source_tier == "editorial":
        # Editorials must mention real sensing/mapping/autonomy innovation, not just generic drone politics
        tech_hit = any(
            t in text
            for t in [
                "lidar", "photogrammetry", "remote sensing", "hyperspectral",
                "multispectral", "thermal", "canopy", "mapping", "survey",
                "satellite", "sar", "radar", "autonomous", "ai ", "sensor",
                "wildfire", "agriculture", "inspection", "3d", "point cloud",
                "bvlos", "bathymetric", "geospatial", "earth observation",
            ]
        )
        return title_hit and tech_hit and hits >= 1
    return hits >= 2 or (hits >= 1 and title_hit)


def clean_html_text(raw: str) -> str:
    if not raw:
        return ""
    text = html.unescape(raw)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def reconstruct_openalex_abstract(inverted_index: Optional[Dict[str, List[int]]]) -> str:
    if not inverted_index:
        return ""
    positions: List[Tuple[int, str]] = []
    for word, idxs in inverted_index.items():
        for idx in idxs:
            positions.append((idx, word))
    positions.sort(key=lambda x: x[0])
    return " ".join(w for _, w in positions)


def compute_article_id(url: str, doi: str = "") -> str:
    key = (doi.strip().lower() if doi else url.strip().lower()).encode("utf-8")
    return hashlib.sha256(key).hexdigest()[:12]


def normalize_title(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", title.lower())


def compute_base_innovation_score(item: Dict[str, Any]) -> int:
    score = 50
    if item.get("source_tier") == "scientific":
        score += 24
        if item.get("publication_type") == "Peer-Reviewed Paper":
            score += 6
        venue = (item.get("source_name") or "").lower()
        if any(v in venue for v in HIGH_IMPACT_VENUES):
            score += 8
        if item.get("doi"):
            score += 3
    else:
        score += 8
        domain = item.get("source_domain", "")
        if domain in {"esa.int", "earthobservatory.nasa.gov", "nasa.gov", "spectrum.ieee.org", "technologyreview.com"}:
            score += 10

    blob = f"{item.get('title', '')} {item.get('raw_abstract', '')}".lower()
    signal_hits = sum(1 for kw in INNOVATION_SIGNAL_TERMS if kw in blob)
    score += min(signal_hits * 2, 14)

    # Recency bonus
    pub_date = item.get("published_date", "")
    try:
        dt = datetime.strptime(pub_date[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
        age_days = (datetime.now(timezone.utc) - dt).days
        if age_days <= 7:
            score += 6
        elif age_days <= 21:
            score += 3
    except Exception:
        pass

    return max(10, min(99, score))


# ==============================================================================
# TIER 1A: OpenAlex Scholarly Papers
# ==============================================================================
def fetch_openalex_papers() -> List[Dict[str, Any]]:
    cutoff = (datetime.now(timezone.utc) - timedelta(days=LOOKBACK_DAYS)).strftime("%Y-%m-%d")
    results: List[Dict[str, Any]] = []

    for query in OPENALEX_QUERIES:
        url = "https://api.openalex.org/works"
        params = {
            "search": query,
            "filter": f"from_publication_date:{cutoff},has_abstract:true,language:en,type:article|preprint",
            "sort": "relevance_score:desc",
            "per-page": 6,
            "mailto": "filmfer@gmail.com",
            "select": "id,doi,title,publication_date,type,primary_location,authorships,abstract_inverted_index,cited_by_count",
        }
        try:
            raw = http_get(url, params=params, timeout=REQUEST_TIMEOUT)
            works = json.loads(raw.decode("utf-8")).get("results", [])
        except Exception as exc:
            logging.warning(f"OpenAlex fetch failed for '{query}': {exc}")
            continue

        for w in works:
            title = clean_html_text(w.get("title") or "")
            if not title or is_spam_title(title):
                continue

            abstract = clean_html_text(reconstruct_openalex_abstract(w.get("abstract_inverted_index")))
            if len(abstract) < 80 or not is_domain_relevant(title, abstract):
                continue

            loc = w.get("primary_location") or {}
            source = loc.get("source") or {}
            venue_name = source.get("display_name") or "Peer-Reviewed Journal"
            doi_raw = w.get("doi") or ""
            doi = doi_raw.replace("https://doi.org/", "").replace("http://doi.org/", "").strip()
            landing = loc.get("landing_page_url") or (f"https://doi.org/{doi}" if doi else "")
            if not landing or is_blocked_url(landing):
                continue

            authors = []
            for a in (w.get("authorships") or [])[:4]:
                name = (a.get("author") or {}).get("display_name")
                if name:
                    authors.append(name)

            work_type = w.get("type", "article")
            pub_type = "Preprint" if work_type == "preprint" or "arxiv" in venue_name.lower() else "Peer-Reviewed Paper"

            results.append({
                "title": title,
                "url": landing,
                "source_name": venue_name,
                "source_domain": get_domain(landing),
                "source_tier": "scientific",
                "publication_type": pub_type,
                "authors": authors,
                "published_date": (w.get("publication_date") or datetime.now(timezone.utc).strftime("%Y-%m-%d"))[:10],
                "doi": doi,
                "raw_abstract": abstract[:1800],
            })
        time.sleep(0.8)

    logging.info(f"OpenAlex yielded {len(results)} candidate papers.")
    return results


# ==============================================================================
# TIER 1B: arXiv Preprints
# ==============================================================================
def fetch_arxiv_preprints() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    cutoff_dt = datetime.now(timezone.utc) - timedelta(days=LOOKBACK_DAYS)

    for query in ARXIV_QUERIES:
        params = {
            "search_query": query,
            "start": 0,
            "max_results": 6,
            "sortBy": "submittedDate",
            "sortOrder": "descending",
        }
        try:
            raw = http_get(
                "https://export.arxiv.org/api/query",
                params=params,
                timeout=REQUEST_TIMEOUT,
            )
            root = ET.fromstring(raw)
        except Exception as exc:
            logging.warning(f"arXiv fetch failed for '{query}': {exc}")
            continue

        for entry in root.findall("atom:entry", ns):
            title = clean_html_text(entry.findtext("atom:title", "", ns))
            abstract = clean_html_text(entry.findtext("atom:summary", "", ns))
            link = (entry.findtext("atom:id", "", ns) or "").strip()
            pub_raw = (entry.findtext("atom:published", "", ns) or "").strip()

            if not title or not link or is_spam_title(title):
                continue

            # Ensure https link
            link = link.replace("http://arxiv.org/", "https://arxiv.org/")

            try:
                pub_dt = datetime.fromisoformat(pub_raw.replace("Z", "+00:00"))
                if pub_dt < cutoff_dt:
                    continue
                pub_date = pub_dt.strftime("%Y-%m-%d")
            except Exception:
                pub_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

            if not is_domain_relevant(title, abstract):
                continue

            authors = [
                clean_html_text(a.findtext("atom:name", "", ns))
                for a in entry.findall("atom:author", ns)[:4]
            ]
            arxiv_id = link.split("/abs/")[-1] if "/abs/" in link else ""
            doi = f"10.48550/arXiv.{arxiv_id.split('v')[0]}" if arxiv_id else ""

            results.append({
                "title": title,
                "url": link,
                "source_name": "arXiv Preprint",
                "source_domain": "arxiv.org",
                "source_tier": "scientific",
                "publication_type": "Preprint",
                "authors": [a for a in authors if a],
                "published_date": pub_date,
                "doi": doi,
                "raw_abstract": abstract[:1800],
            })
        time.sleep(0.5)

    logging.info(f"arXiv yielded {len(results)} candidate preprints.")
    return results


# ==============================================================================
# TIER 2A: Curated Credible Editorial RSS/Atom Feeds
# ==============================================================================
def fetch_editorial_rss() -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    cutoff_dt = datetime.now(timezone.utc) - timedelta(days=LOOKBACK_DAYS)

    for source_label, feed_url, tier in CURATED_RSS_FEEDS:
        try:
            raw = http_get(feed_url, timeout=REQUEST_TIMEOUT)
            root = ET.fromstring(raw)
        except Exception as exc:
            logging.warning(f"RSS fetch failed for {source_label}: {exc}")
            continue

        # Handle both RSS (<item>) and Atom (<entry>)
        items = root.findall(".//item")
        is_atom = False
        if not items:
            items = root.findall(".//{http://www.w3.org/2005/Atom}entry")
            is_atom = True

        count_for_feed = 0
        for item in items[:15]:
            if count_for_feed >= 3:
                break

            if is_atom:
                ns = "{http://www.w3.org/2005/Atom}"
                title = clean_html_text(item.findtext(f"{ns}title") or "")
                link_el = item.find(f"{ns}link")
                link = (link_el.attrib.get("href", "") if link_el is not None else "").strip()
                summary = clean_html_text(
                    item.findtext(f"{ns}summary") or item.findtext(f"{ns}content") or ""
                )
                date_raw = item.findtext(f"{ns}updated") or item.findtext(f"{ns}published") or ""
            else:
                title = clean_html_text(item.findtext("title") or "")
                link = (item.findtext("link") or "").strip()
                summary = clean_html_text(item.findtext("description") or "")
                date_raw = item.findtext("pubDate") or ""

            if not title or not link or is_blocked_url(link) or is_spam_title(title):
                continue

            pub_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            if date_raw:
                try:
                    dt = parsedate_to_datetime(date_raw)
                    if dt.tzinfo is None:
                        dt = dt.replace(tzinfo=timezone.utc)
                    if dt < cutoff_dt:
                        continue
                    pub_date = dt.strftime("%Y-%m-%d")
                except Exception:
                    try:
                        dt = datetime.fromisoformat(date_raw.replace("Z", "+00:00"))
                        if dt < cutoff_dt:
                            continue
                        pub_date = dt.strftime("%Y-%m-%d")
                    except Exception:
                        pass

            if not is_domain_relevant(title, summary, source_tier=tier):
                continue

            results.append({
                "title": title,
                "url": link,
                "source_name": source_label,
                "source_domain": get_domain(link),
                "source_tier": tier,
                "publication_type": "Technical Editorial",
                "authors": [],
                "published_date": pub_date,
                "doi": "",
                "raw_abstract": summary[:1200],
            })
            count_for_feed += 1

    logging.info(f"Editorial RSS feeds yielded {len(results)} candidate articles.")
    return results


# ==============================================================================
# TIER 2B: Optional Filtered Google Custom Search (Scientific + Credible Editorial)
# ==============================================================================
def fetch_filtered_google_cse() -> List[Dict[str, Any]]:
    if not GOOGLE_API_KEY or not SITE_ID:
        return []

    cse_queries = [
        ("scientific", 'UAV LiDAR remote sensing (site:sciencedirect.com OR site:ieeexplore.ieee.org OR site:mdpi.com OR site:nature.com OR site:springer.com)'),
        ("scientific", 'drone wildfire OR precision agriculture remote sensing (site:sciencedirect.com OR site:ieeexplore.ieee.org OR site:mdpi.com OR site:arxiv.org)'),
        ("editorial", 'UAV LiDAR remote sensing innovation (site:commercialuavnews.com OR site:gim-international.com OR site:geospatialworld.net OR site:lidarnews.com OR site:spectrum.ieee.org OR site:technologyreview.com)'),
    ]

    results: List[Dict[str, Any]] = []
    for default_tier, query in cse_queries:
        try:
            raw = http_get(
                "https://www.googleapis.com/customsearch/v1",
                params={
                    "key": GOOGLE_API_KEY,
                    "cx": SITE_ID,
                    "q": query,
                    "num": 5,
                    "dateRestrict": "m1",
                },
                timeout=REQUEST_TIMEOUT,
            )
            items = json.loads(raw.decode("utf-8")).get("items", [])
        except Exception as exc:
            logging.warning(f"Google CSE query failed: {exc}")
            continue

        for item in items:
            link = item.get("link", "")
            title = clean_html_text(item.get("title", ""))
            snippet = clean_html_text(item.get("snippet", ""))
            if not link or not title or is_blocked_url(link) or is_spam_title(title):
                continue
            if not is_domain_relevant(title, snippet):
                continue

            domain = get_domain(link)
            is_sci = any(domain == d or domain.endswith("." + d) for d in SCIENTIFIC_DOMAINS)
            tier = "scientific" if is_sci else default_tier
            source_name = EDITORIAL_DOMAINS.get(domain, domain)
            if is_sci:
                pub_map = {
                    "sciencedirect.com": "ScienceDirect / Elsevier",
                    "ieeexplore.ieee.org": "IEEE Xplore",
                    "mdpi.com": "MDPI Journals",
                    "nature.com": "Nature Portfolio",
                    "springer.com": "Springer Nature",
                    "link.springer.com": "Springer Nature",
                    "arxiv.org": "arXiv Preprint",
                }
                source_name = pub_map.get(domain, domain)

            results.append({
                "title": title,
                "url": link,
                "source_name": source_name,
                "source_domain": domain,
                "source_tier": tier,
                "publication_type": "Peer-Reviewed Paper" if tier == "scientific" else "Technical Editorial",
                "authors": [],
                "published_date": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                "doi": "",
                "raw_abstract": snippet[:1200],
            })

    logging.info(f"Filtered Google CSE yielded {len(results)} candidate items.")
    return results


# ==============================================================================
# AI Scientific Summarization (Google Gemini 2.5 Flash)
# ==============================================================================
def fallback_scientific_summary(item: Dict[str, Any]) -> Dict[str, Any]:
    """Deterministic, clean scientific-editorial summary when Gemini key is absent."""
    raw = clean_html_text(item.get("raw_abstract", ""))
    # Split into sentences cleanly
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", raw) if len(s.strip()) > 25]
    if sentences:
        hook = sentences[0]
        if len(hook) > 160:
            hook = hook[:157].rsplit(" ", 1)[0] + "..."
        summary = " ".join(sentences[:3])
        if len(summary) > 460:
            summary = summary[:457].rsplit(" ", 1)[0] + "..."
    else:
        hook = f"New {item.get('publication_type', 'research').lower()} in {item.get('source_name', 'remote sensing')}."
        summary = raw or f"Published by {item.get('source_name', 'source')}: {item.get('title', '')}."

    return {
        "category": classify_category_fallback(item.get("title", ""), raw),
        "key_takeaway": hook,
        "ai_summary": summary,
        "innovation_score": compute_base_innovation_score(item),
        "is_real_innovation": True,
    }


def enrich_with_gemini(candidates: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Uses Google Gemini API (gemini-2.5-flash) in batches to generate:
    - Engaging, scientifically rigorous summary (Nature Briefing / MIT Tech Review tone)
    - One-line technical hook (key_takeaway)
    - Accurate category classification
    - Innovation score & genuine-innovation gate
    """
    api_key = GEMINI_API_KEY
    if not api_key:
        logging.info("GEMINI_API_KEY not set; using deterministic scientific summary fallback.")
        print("ℹ️ GEMINI_API_KEY not set — using deterministic scientific abstract distillation.")
        return [
            {**item, **fallback_scientific_summary(item)}
            for item in candidates
        ]

    enriched: List[Dict[str, Any]] = []
    batch_size = 6
    category_list = ", ".join(CATEGORY_ORDER)

    for i in range(0, len(candidates), batch_size):
        batch = candidates[i : i + batch_size]
        payload_items = [
            {
                "idx": idx,
                "title": c["title"],
                "source": c["source_name"],
                "tier": c["source_tier"],
                "publication_type": c["publication_type"],
                "abstract": c["raw_abstract"][:1100],
            }
            for idx, c in enumerate(batch)
        ]

        prompt = f"""You are the Senior Science Editor for UAVNewTech, an authoritative research digest on UAVs, LiDAR, Photogrammetry, and Remote Sensing (editorial voice: Nature Briefing / MIT Technology Review).

Analyze each item below and return a JSON array with one object per item (matching its "idx").

For each item:
1. "idx": integer matching input.
2. "is_real_innovation": boolean. Set false ONLY if the item is pure PR fluff, a generic market-size report, a product store listing, or unrelated to UAVs/LiDAR/remote sensing/Earth observation.
3. "category": exact ID from [{category_list}]. Choose the single most accurate domain category.
4. "key_takeaway": A sharp, intellectually engaging 1-sentence scientific hook (14-24 words) capturing the concrete methodological breakthrough or empirical result. No hype words ("game-changing", "revolutionizes", "delves into"), no exclamation marks.
5. "ai_summary": 2-3 sentences (55-85 words) written in crisp, authoritative scientific prose that holds a technical reader's attention. State the scientific problem or gap, the concrete method/sensor/model architecture used, and the quantitative result or operational significance.
6. "innovation_score": integer 1-100. Prioritize novel scientific methods, validated field experiments, new sensor/LiDAR/algorithmic breakthroughs (75-96 for strong papers; 55-78 for substantive technical editorials).

Input articles:
{json.dumps(payload_items, ensure_ascii=False)}
"""

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
        try:
            data = http_post_json(
                url,
                params={"key": api_key},
                body={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.25,
                        "responseMimeType": "application/json",
                    },
                },
                timeout=45,
            )
            raw_text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "[]")
            )
            parsed = json.loads(raw_text)
            if isinstance(parsed, dict) and "items" in parsed:
                parsed = parsed["items"]

            by_idx = {int(obj["idx"]): obj for obj in parsed if isinstance(obj, dict) and "idx" in obj}

            for idx, item in enumerate(batch):
                ai = by_idx.get(idx)
                if not ai:
                    enriched.append({**item, **fallback_scientific_summary(item)})
                    continue
                if ai.get("is_real_innovation") is False:
                    logging.info(f"Gemini filtered out low-innovation item: {item['title']}")
                    continue

                cat = ai.get("category", "")
                if cat not in CATEGORIES:
                    cat = classify_category_fallback(item["title"], item["raw_abstract"])

                base_score = compute_base_innovation_score(item)
                ai_score = int(ai.get("innovation_score", base_score))
                # Blend AI judgment with tier-prioritized structural score
                blended = int(round(0.65 * ai_score + 0.35 * base_score))
                if item["source_tier"] == "scientific":
                    blended = min(99, blended + 4)

                enriched.append({
                    **item,
                    "category": cat,
                    "key_takeaway": clean_html_text(str(ai.get("key_takeaway", "")))[:220],
                    "ai_summary": clean_html_text(str(ai.get("ai_summary", "")))[:650],
                    "innovation_score": max(1, min(99, blended)),
                    "ai_generated": True,
                })
        except Exception as exc:
            logging.error(f"Gemini batch summarization failed: {exc}")
            print(f"⚠️ Gemini batch failed ({exc}); using deterministic fallback for batch.")
            for item in batch:
                enriched.append({**item, **fallback_scientific_summary(item)})

        time.sleep(0.5)

    return enriched


# ==============================================================================
# Persistence & Legacy Sync
# ==============================================================================
def load_existing_articles() -> List[Dict[str, Any]]:
    if not ARTICLES_JSON.exists():
        return []
    try:
        data = json.loads(ARTICLES_JSON.read_text(encoding="utf-8"))
        return data.get("articles", []) if isinstance(data, dict) else []
    except Exception as exc:
        logging.warning(f"Failed loading {ARTICLES_JSON}: {exc}")
        return []


def save_articles(articles: List[Dict[str, Any]]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # Sort: prioritize newest scrape/publish window, scientific tier first, highest innovation score
    def sort_key(a: Dict[str, Any]) -> Tuple[str, int, int]:
        pub = (a.get("published_date") or a.get("date_scraped") or "2020-01-01")[:10]
        tier_rank = 1 if a.get("source_tier") == "scientific" else 0
        score = int(a.get("innovation_score", 50))
        # Group by year-month first so recent science leads, then tier, then score
        return (pub[:7], tier_rank, score)

    sorted_articles = sorted(articles, key=sort_key, reverse=True)[:MAX_ARTICLES_STORED]

    sci_count = sum(1 for a in sorted_articles if a.get("source_tier") == "scientific")
    ed_count = sum(1 for a in sorted_articles if a.get("source_tier") == "editorial")

    payload = {
        "updated_at": now_iso,
        "total_count": len(sorted_articles),
        "scientific_count": sci_count,
        "editorial_count": ed_count,
        "articles": sorted_articles,
    }
    ARTICLES_JSON.write_text(
        json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    # Keep top_drone_remote_sensing_links.txt cleanly synchronized for backward compatibility
    lines = []
    for a in sorted_articles:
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


def main() -> None:
    print("Starting UAVNewTech v2 Innovation Collector...")
    existing = load_existing_articles()
    seen_urls = {a["url"].strip().lower() for a in existing if a.get("url")}
    seen_dois = {a["doi"].strip().lower() for a in existing if a.get("doi")}
    seen_titles = {normalize_title(a["title"]) for a in existing if a.get("title")}

    # 1. Gather multi-tier candidates
    print("  [Tier 1] Querying OpenAlex scholarly database...")
    candidates = fetch_openalex_papers()

    print("  [Tier 1] Querying arXiv preprints...")
    candidates.extend(fetch_arxiv_preprints())

    print("  [Tier 2] Querying curated scientific & geospatial editorial feeds...")
    candidates.extend(fetch_editorial_rss())

    if GOOGLE_API_KEY and SITE_ID:
        print("  [Tier 1/2] Querying filtered Google Custom Search...")
        candidates.extend(fetch_filtered_google_cse())

    # 2. Deduplicate and pre-rank candidates
    fresh: List[Dict[str, Any]] = []
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    for c in candidates:
        url_key = c["url"].strip().lower()
        doi_key = (c.get("doi") or "").strip().lower()
        title_key = normalize_title(c["title"])

        if url_key in seen_urls or (doi_key and doi_key in seen_dois) or title_key in seen_titles:
            continue

        seen_urls.add(url_key)
        if doi_key:
            seen_dois.add(doi_key)
        seen_titles.add(title_key)

        c["id"] = compute_article_id(c["url"], c.get("doi", ""))
        c["date_scraped"] = today_str
        c["base_score"] = compute_base_innovation_score(c)
        fresh.append(c)

    # Prioritize scientific papers (70% of slots) + top credible editorials (30% of slots)
    sci_fresh = sorted(
        [x for x in fresh if x["source_tier"] == "scientific"],
        key=lambda x: (x["base_score"], x["published_date"]),
        reverse=True,
    )
    ed_fresh = sorted(
        [x for x in fresh if x["source_tier"] == "editorial"],
        key=lambda x: (x["base_score"], x["published_date"]),
        reverse=True,
    )

    max_sci = int(MAX_NEW_PER_RUN * 0.7)
    max_ed = MAX_NEW_PER_RUN - max_sci
    selected = sci_fresh[:max_sci] + ed_fresh[:max_ed]
    # Backfill if one tier had fewer items
    if len(selected) < MAX_NEW_PER_RUN:
        remaining = sci_fresh[max_sci:] + ed_fresh[max_ed:]
        selected.extend(remaining[: MAX_NEW_PER_RUN - len(selected)])

    if not selected:
        print("No new unique scientific/editorial articles found.")
        logging.info("No new unique articles found in run.")
        return

    print(
        f"  Selected {len(selected)} new candidates "
        f"({sum(1 for x in selected if x['source_tier'] == 'scientific')} scientific, "
        f"{sum(1 for x in selected if x['source_tier'] == 'editorial')} editorial). "
        "Running AI scientific synthesis..."
    )

    # 3. Enrich with Gemini scientific summaries
    enriched = enrich_with_gemini(selected)

    # Clean internal helper field
    for item in enriched:
        item.pop("base_score", None)
        item.pop("is_real_innovation", None)

    merged = enriched + existing
    save_articles(merged)

    print(f"Done. Added {len(enriched)} curated articles. Total archive: {min(len(merged), MAX_ARTICLES_STORED)}.")
    logging.info(f"Saved {len(enriched)} new articles; archive size {min(len(merged), MAX_ARTICLES_STORED)}.")


if __name__ == "__main__":
    main()

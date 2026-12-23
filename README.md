# UAVNewTech

<img width="1100" alt="UAVNewTech Editorial Header — Survey UAV LiDAR and Earth Observation" src="public/images/header-banner.jpg" />

### Scientific & Technical Intelligence for UAVs, LiDAR & Remote Sensing

**UAVNewTech** is an automated scientific curation platform, weekly editorial briefing, and categorized web archive covering breakthroughs in autonomous UAVs, airborne LiDAR, photogrammetry, precision agriculture, forestry & wildfire monitoring, and Earth observation.

---

## Core Capabilities

### 1. Tiered Innovation Search (`scraper.py`)
Prioritizes real scientific and engineering breakthroughs while blocking social media, PR wires, and marketing noise:
* **Tier 1 — Peer-Reviewed Papers & Preprints (Primary):** Indexes recent research directly from **OpenAlex** (IEEE, ScienceDirect/Elsevier, MDPI *Remote Sensing* & *Drones*, Nature, Springer, ISPRS, Taylor & Francis) and **arXiv** (`cs.RO`, `cs.CV`, `eess.IV`).
* **Tier 2 — Credible Technical Editorials (Secondary):** Monitors curated scientific and geospatial publications (*LiDAR News*, *GIM International*, *Geospatial World*, *GPS World*, *xyHt*, *IEEE Spectrum Robotics*, *DroneLife*, *Phys.org Earth Sciences*) plus domain-filtered Google Custom Search.
* **AI Scientific Synthesis:** Uses **Google Gemini (`gemini-2.5-flash`)** to distill abstracts into crisp, authoritative scientific-editorial summaries, sharp one-line technical takeaways, accurate domain categories, and innovation scores.

### 2. Six Technical Categories with Custom Iconography
* **LiDAR & 3D Photogrammetry** — Point clouds, laser scanning, bathymetric & canopy-penetrating LiDAR
* **Precision Agriculture** — Crop stress phenotyping, hyperspectral yield modeling, orchard canopies
* **Forestry & Wildfire** — Carbon/biomass inventories, early wildfire detection, sub-canopy autonomy
* **Autonomous UAVs & Edge AI** — GNSS-denied navigation, BVLOS routing, swarms, onboard vision
* **Satellite, SAR & Earth Observation** — Cross-view UAV-satellite fusion, SAR, orbital missions
* **Hyperspectral & Novel Sensors** — Optical polarimetry, spectral payloads, endurance & energy systems

### 3. Restrained Editorial Weekly Newsletter (`newsletter.py`)
* Print-inspired scientific editorial design (*Nature Briefing* aesthetic — clean serif headlines, warm archival paper tones, zero flashy gradient clutter).
* Features the adapted wide editorial header banner, prioritized **Section I (Scientific Literature)** and **Section II (Credible Technical Editorials)**, original DOI/article links, and RFC 8058 one-click unsubscribe headers.
* Sends strictly **individual emails one-by-one** (never CC/BCC).

### 4. Next.js Webapp & Zero-Leak Subscriber System (Vercel + Neon Postgres)
* Interactive categorized research archive with original source links, DOIs, source-tier filters, and instant search.
* Automatic subscription (`/api/subscribe`) and unsubscription (`/unsubscribe` & `/api/unsubscribe`).
* **Privacy & Security Controls:**
  * **AES-256-GCM encryption at rest** for all stored subscriber emails in Neon Postgres, paired with an **HMAC-SHA256 blind index** for lookup without plaintext storage.
  * **Cryptographic scrubbing on removal:** Unsubscribing overwrites the encrypted email with `REDACTED`.
  * **Zero public exposure:** Subscriber emails are never committed to GitHub, never logged, and never exposed via public endpoints. Delivery uses a timing-safe Bearer-authenticated internal endpoint (`/api/internal/subscribers`).
  * **Signed HMAC unsubscribe tokens:** Removal URLs contain opaque signed subscriber IDs (never raw email addresses) with `Referrer-Policy: no-referrer`.
  * **Anti-enumeration & abuse protection:** Uniform API responses, honeypot traps, strict email validation, and sliding-window IP rate limiting.

---

## Configuration

### Vercel Environment Variables
| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | Neon Postgres connection string (provisioned via Vercel Storage) |
| `SUBSCRIBER_ENCRYPTION_KEY` | High-entropy secret for AES-256-GCM subscriber encryption at rest |
| `SUBSCRIBER_HMAC_SECRET` | High-entropy secret for email blind indexing & signed unsubscribe tokens |
| `NEWSLETTER_API_SECRET` | Shared Bearer secret authorizing `newsletter.py` to fetch delivery recipients |
| `NEXT_PUBLIC_SITE_URL` | Live Vercel production URL |
| `EMAIL_USER` / `EMAIL_PASSWORD` | Optional Gmail App Password credentials for welcome & removal confirmation emails |

### GitHub Repository Secrets
| Secret Name | Purpose |
| :--- | :--- |
| `GEMINI_API_KEY` | Google Gemini API key (`gemini-2.5-flash`) for scientific summaries |
| `WEBAPP_URL` | Deployed Vercel URL (used for banner image & internal subscriber fetch) |
| `NEWSLETTER_API_SECRET` | Matches the Vercel `NEWSLETTER_API_SECRET` value |
| `EMAIL_USER` / `EMAIL_PASSWORD` | Gmail SMTP credentials for Monday individual briefings |
| `GOOGLE_API_KEY` / `CUSTOM_SEARCH_ENGINE_ID` | Optional filtered Google Custom Search enrichment |

---

## Local Development

```bash
# Run the innovation collector
python scraper.py

# Preview the redesigned editorial newsletter locally
python newsletter.py

# Run the Next.js webapp
npm install
npm run dev
```

---
© 2026 UAVNewTech. Open Source under MIT License.

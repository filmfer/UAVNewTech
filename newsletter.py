"""
UAVNewTech Weekly Scientific Briefing (v2)
------------------------------------------
Generates an understated, print-inspired scientific editorial newsletter
featuring:
  - Adapted editorial header banner (served from the Vercel webapp)
  - Section I: Prioritized Peer-Reviewed Papers & Preprints
  - Section II: Credible Technical & Geospatial Editorials
  - Accurate category badges and glyphs
  - Zero-leak individual SMTP delivery using pre-signed per-subscriber
    HMAC unsubscribe tokens fetched via authenticated HTTPS API.
"""

import html
import json
import os
import smtplib
import ssl
import urllib.error
import urllib.request
from datetime import datetime, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
from typing import Any, Dict, List, Optional

from categories import CATEGORIES

# --- Config ---
BASE_DIR = Path(__file__).resolve().parent
ARTICLES_JSON = BASE_DIR / "data" / "articles.json"
PREVIEW_HTML = BASE_DIR / "newsletter_preview.html"

EMAIL_SENDER = os.getenv("EMAIL_USER", "").strip()
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD", "").strip()
FALLBACK_RECEIVER = os.getenv("EMAIL_RECEIVER", "").strip() or EMAIL_SENDER

BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
RESEND_API_KEY = os.getenv("RESEND_API_KEY", "").strip()
RESEND_FROM = os.getenv("RESEND_FROM", "UAVNewTech <onboarding@resend.dev>").strip()

WEBAPP_URL = os.getenv("WEBAPP_URL", "https://uavnewtech.vercel.app").rstrip("/")
NEWSLETTER_API_SECRET = os.getenv("NEWSLETTER_API_SECRET", "").strip()

SSL_CONTEXT = ssl.create_default_context()


def load_curated_articles() -> Dict[str, List[Dict[str, Any]]]:
    """Loads structured articles and partitions into Scientific (priority) and Editorial."""
    if not ARTICLES_JSON.exists():
        return {"scientific": [], "editorial": []}

    try:
        payload = json.loads(ARTICLES_JSON.read_text(encoding="utf-8"))
        articles = payload.get("articles", [])
    except Exception as exc:
        print(f"Error reading {ARTICLES_JSON}: {exc}")
        return {"scientific": [], "editorial": []}

    scientific = [a for a in articles if a.get("source_tier") == "scientific"]
    editorial = [a for a in articles if a.get("source_tier") != "scientific"]

    # Rank each tier by recency window + innovation_score
    scientific.sort(
        key=lambda a: (
            (a.get("published_date") or a.get("date_scraped") or "")[:7],
            int(a.get("innovation_score", 50)),
            a.get("published_date", ""),
        ),
        reverse=True,
    )
    editorial.sort(
        key=lambda a: (
            (a.get("published_date") or a.get("date_scraped") or "")[:7],
            int(a.get("innovation_score", 50)),
            a.get("published_date", ""),
        ),
        reverse=True,
    )

    return {
        "scientific": scientific[:4],
        "editorial": editorial[:3],
    }


def fetch_subscribers_securely() -> List[Dict[str, str]]:
    """
    Retrieves active subscribers + pre-signed HMAC unsubscribe URLs from the
    Vercel backend over TLS using a timing-safe Bearer token.
    Never logs or persists subscriber addresses to disk.
    """
    if WEBAPP_URL and NEWSLETTER_API_SECRET:
        endpoint = f"{WEBAPP_URL}/api/internal/subscribers"
        req = urllib.request.Request(
            endpoint,
            data=b"{}",
            headers={
                "Authorization": f"Bearer {NEWSLETTER_API_SECRET}",
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": "UAVNewTech-Mailer/2.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=20, context=SSL_CONTEXT) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                subs = data.get("subscribers", [])
                if isinstance(subs, list) and len(subs) > 0:
                    print(f"Fetched {len(subs)} active subscriber(s) securely via API.")
                    return subs
                print("API returned 0 active subscribers; falling back to maintainer address.")
        except Exception as exc:
            print(f"Warning: could not fetch subscribers from API ({exc}).")

    if FALLBACK_RECEIVER:
        print("Using fallback maintainer recipient (configure NEWSLETTER_API_SECRET to enable full list).")
        return [{
            "email": FALLBACK_RECEIVER,
            "unsubscribe_url": f"{WEBAPP_URL}/unsubscribe",
        }]

    return []


def esc(value: Any) -> str:
    return html.escape(str(value or ""), quote=True)


def format_date(date_str: str) -> str:
    if not date_str:
        return ""
    try:
        dt = datetime.strptime(date_str[:10], "%Y-%m-%d")
        return dt.strftime("%b %d, %Y")
    except Exception:
        return date_str[:10]


def render_article_row(article: Dict[str, Any], is_scientific: bool = True) -> str:
    cat_id = article.get("category", "autonomous-uav-ai")
    cat = CATEGORIES.get(cat_id, CATEGORIES["autonomous-uav-ai"])
    accent = cat["accent"]
    glyph = cat["email_glyph"]
    cat_label = esc(cat["name"].upper())

    pub_type = esc(article.get("publication_type") or ("Peer-Reviewed Paper" if is_scientific else "Technical Editorial"))
    title = esc(article.get("title", "Untitled"))
    url = esc(article.get("url", "#"))
    source = esc(article.get("source_name", ""))
    pub_date = esc(format_date(article.get("published_date") or article.get("date_scraped", "")))
    doi = esc(article.get("doi", ""))
    authors = article.get("authors") or []
    author_line = ""
    if authors:
        shown = ", ".join(esc(a) for a in authors[:3])
        if len(authors) > 3:
            shown += " et al."
        author_line = f" &middot; {shown}"

    hook = esc(article.get("key_takeaway", ""))
    summary = esc(article.get("ai_summary") or article.get("raw_abstract", ""))

    tier_badge_bg = "#F0FDFA" if is_scientific else "#F8FAFC"
    tier_badge_color = "#0F766E" if is_scientific else "#475569"
    tier_badge_border = "#CCFBF1" if is_scientific else "#E2E8F0"

    doi_html = ""
    if doi:
        doi_html = f' &middot; <span style="font-family:Consolas,\'SFMono-Regular\',monospace;font-size:11px;color:#64748B;">DOI:{doi}</span>'

    hook_html = ""
    if hook and hook.lower() != summary[: len(hook)].lower():
        hook_html = (
            f'<p style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Helvetica,Arial,sans-serif;'
            f'font-size:14px;line-height:1.55;font-weight:600;color:#1E293B;">{hook}</p>'
        )

    cta_text = "Read original paper &rarr;" if is_scientific else "Read original editorial &rarr;"

    return f"""
    <tr>
      <td style="padding:24px 0;border-bottom:1px solid #E7E5DF;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="padding-bottom:8px;">
              <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.08em;color:{accent};">{glyph}&nbsp; {cat_label}</span>
              &nbsp;&nbsp;
              <span style="display:inline-block;padding:2px 7px;font-family:Consolas,'SFMono-Regular',monospace;font-size:10px;letter-spacing:0.04em;text-transform:uppercase;color:{tier_badge_color};background-color:{tier_badge_bg};border:1px solid {tier_badge_border};border-radius:3px;">{pub_type}</span>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:6px;">
              <a href="{url}" target="_blank" rel="noopener noreferrer" style="font-family:Georgia,'Times New Roman',serif;font-size:{'20px' if is_scientific else '18px'};line-height:1.32;font-weight:700;color:#111827;text-decoration:none;">{title}</a>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;color:#64748B;line-height:1.4;">
              <strong style="color:#334155;font-weight:600;">{source}</strong>{author_line}{f' &middot; {pub_date}' if pub_date else ''}{doi_html}
            </td>
          </tr>
          <tr>
            <td>
              {hook_html}
              <p style="margin:0 0 14px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14.5px;line-height:1.65;color:#374151;">{summary}</p>
              <a href="{url}" target="_blank" rel="noopener noreferrer" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;font-weight:600;color:#0F766E;text-decoration:none;border-bottom:1px solid #99F6E4;padding-bottom:1px;">{cta_text}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    """


def generate_newsletter_html(
    curated: Dict[str, List[Dict[str, Any]]],
    unsubscribe_url: str,
    issue_date: Optional[datetime] = None,
) -> str:
    """Renders an email-client-safe, restrained editorial HTML briefing."""
    now = issue_date or datetime.now(timezone.utc)
    issue_num = now.isocalendar()[1]
    formatted_date = now.strftime("%B %d, %Y").upper()
    banner_url = f"{WEBAPP_URL}/images/header-banner.jpg"
    archive_url = WEBAPP_URL

    sci_rows = "".join(render_article_row(a, is_scientific=True) for a in curated["scientific"])
    ed_rows = "".join(render_article_row(a, is_scientific=False) for a in curated["editorial"])

    sci_section = ""
    if sci_rows:
        sci_section = f"""
        <tr>
          <td style="padding:32px 36px 0 36px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-bottom:10px;border-bottom:2px solid #111827;">
                  <span style="font-family:Consolas,'SFMono-Regular',monospace;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#0F766E;">Section I &middot; Peer-Reviewed &amp; Preprints</span>
                </td>
              </tr>
              {sci_rows}
            </table>
          </td>
        </tr>
        """

    ed_section = ""
    if ed_rows:
        ed_section = f"""
        <tr>
          <td style="padding:28px 36px 0 36px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-bottom:10px;border-bottom:1px solid #111827;">
                  <span style="font-family:Consolas,'SFMono-Regular',monospace;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#475569;">Section II &middot; Credible Technical Editorials</span>
                </td>
              </tr>
              {ed_rows}
            </table>
          </td>
        </tr>
        """

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>UAVNewTech Weekly Briefing</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F5F0;color:#111827;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F6F5F0;padding:28px 12px;">
    <tr>
      <td align="center">
        <!-- Editorial Sheet -->
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;width:100%;background-color:#FFFFFF;border:1px solid #E6E4DD;">
          
          <!-- Folio Bar -->
          <tr>
            <td style="padding:14px 36px;background-color:#0F172A;border-bottom:1px solid #1E293B;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-family:Consolas,'SFMono-Regular',monospace;font-size:10.5px;letter-spacing:0.14em;color:#94A3B8;text-transform:uppercase;">
                    UAVNEWTECH &middot; RESEARCH BRIEFING
                  </td>
                  <td align="right" style="font-family:Consolas,'SFMono-Regular',monospace;font-size:10.5px;letter-spacing:0.10em;color:#CBD5E1;text-transform:uppercase;">
                    ISSUE {issue_num:02d} &middot; {formatted_date}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Adapted Editorial Header Banner -->
          <tr>
            <td style="background-color:#0F172A;padding:0;line-height:0;">
              <a href="{esc(archive_url)}" target="_blank" rel="noopener noreferrer" style="display:block;">
                <img src="{esc(banner_url)}" alt="UAVNewTech — LiDAR Survey Drone and Earth Observation Horizon" width="640" style="display:block;width:100%;max-width:640px;height:auto;border:0;" />
              </a>
            </td>
          </tr>

          <!-- Editorial Masthead -->
          <tr>
            <td style="padding:28px 36px 22px 36px;border-bottom:1px solid #E7E5DF;">
              <h1 style="margin:0 0 8px 0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.18;font-weight:700;letter-spacing:-0.01em;color:#0F172A;">
                UAVNewTech Weekly
              </h1>
              <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14.5px;line-height:1.55;color:#475569;">
                Curated peer-reviewed research and technical intelligence in autonomous UAVs, LiDAR, photogrammetry, and Earth observation.
              </p>
            </td>
          </tr>

          <!-- Curated Content Sections -->
          {sci_section}
          {ed_section}

          <!-- Web Archive Callout -->
          <tr>
            <td style="padding:32px 36px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F8F7F4;border:1px solid #E7E5DF;">
                <tr>
                  <td style="padding:20px 24px;">
                    <p style="margin:0 0 6px 0;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#0F172A;">
                      Explore the full categorized archive
                    </p>
                    <p style="margin:0 0 12px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13.5px;line-height:1.55;color:#475569;">
                      Filter all indexed papers and editorials by domain &mdash; LiDAR &amp; 3D, Precision Agriculture, Forestry &amp; Wildfire, Autonomy, SAR, and Hyperspectral Sensors.
                    </p>
                    <a href="{esc(archive_url)}" target="_blank" rel="noopener noreferrer" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;font-weight:600;color:#0F766E;text-decoration:none;border-bottom:1px solid #0F766E;padding-bottom:1px;">
                      Open UAVNewTech Web Archive &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer & One-Click Unsubscribe -->
          <tr>
            <td style="padding:22px 36px 28px 36px;background-color:#FAF9F6;border-top:1px solid #E7E5DF;">
              <p style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#64748B;">
                You are receiving this weekly digest because you subscribed to UAVNewTech. Your address is stored encrypted and never shared or published.
              </p>
              <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#64748B;">
                <a href="{esc(archive_url)}" style="color:#334155;text-decoration:underline;">Web Archive</a>
                &nbsp;&middot;&nbsp;
                <a href="{esc(unsubscribe_url)}" style="color:#334155;text-decoration:underline;">Unsubscribe instantly</a>
                &nbsp;&middot;&nbsp;
                <a href="https://github.com/filmfer/UAVNewTech" style="color:#334155;text-decoration:underline;">Source on GitHub</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def open_smtp_connection(sender: str, password: str) -> smtplib.SMTP:
    """
    Connects to Gmail SMTP reliably from cloud CI runners (GitHub Actions):
    tries STARTTLS on port 587 first (avoids port-465 drops on Azure runners),
    then falls back to implicit TLS on port 465.
    """
    errors: List[str] = []

    # 1. Try STARTTLS on port 587
    try:
        smtp = smtplib.SMTP("smtp.gmail.com", 587, timeout=30)
        smtp.ehlo()
        smtp.starttls(context=SSL_CONTEXT)
        smtp.ehlo()
        smtp.login(sender, password)
        print("Connected to Gmail SMTP via STARTTLS (port 587).")
        return smtp
    except Exception as exc:
        errors.append(f"port 587 STARTTLS: {exc}")

    # 2. Fallback to implicit SSL on port 465
    try:
        smtp = smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30, context=SSL_CONTEXT)
        smtp.ehlo()
        smtp.login(sender, password)
        print("Connected to Gmail SMTP via SSL (port 465).")
        return smtp
    except Exception as exc:
        errors.append(f"port 465 SSL: {exc}")

    raise RuntimeError(" ; ".join(errors))


def send_individual_emails(curated: Dict[str, List[Dict[str, Any]]], subscribers: List[Dict[str, str]]) -> None:
    if not EMAIL_SENDER or not EMAIL_PASSWORD:
        print("EMAIL_USER or EMAIL_PASSWORD not set; skipping SMTP delivery.")
        return

    if not subscribers:
        print("No active subscribers to deliver to.")
        return

    now = datetime.now(timezone.utc)
    subject = f"UAVNewTech Weekly — Research Briefing ({now.strftime('%b %d, %Y')})"
    sent_count = 0
    failed_count = 0

    try:
        with open_smtp_connection(EMAIL_SENDER, EMAIL_PASSWORD) as smtp:
            for sub in subscribers:
                recipient = (sub.get("email") or "").strip()
                unsub_url = (sub.get("unsubscribe_url") or f"{WEBAPP_URL}/unsubscribe").strip()
                if not recipient:
                    continue

                html_body = generate_newsletter_html(curated, unsubscribe_url=unsub_url, issue_date=now)
                msg = MIMEMultipart("alternative")
                msg["From"] = f"UAVNewTech Research Briefing <{EMAIL_SENDER}>"
                msg["To"] = recipient  # Strictly individual delivery — never CC/BCC
                msg["Subject"] = subject
                msg["List-Unsubscribe"] = f"<{unsub_url}>"
                msg["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"

                plain_fallback = (
                    f"UAVNewTech Weekly Research Briefing ({now.strftime('%B %d, %Y')})\n"
                    f"View the full categorized archive: {WEBAPP_URL}\n"
                    f"Unsubscribe: {unsub_url}\n"
                )
                msg.attach(MIMEText(plain_fallback, "plain", "utf-8"))
                msg.attach(MIMEText(html_body, "html", "utf-8"))

                try:
                    smtp.send_message(msg)
                    sent_count += 1
                except Exception:
                    # Never log recipient email addresses in CI logs
                    failed_count += 1
    except Exception as exc:
        print(f"SMTP session error: {exc}")
        return

    print(f"Delivery complete: {sent_count} sent, {failed_count} failed.")


def send_via_brevo_https(
    curated: Dict[str, List[Dict[str, Any]]],
    subscribers: List[Dict[str, str]],
    now: datetime,
    subject: str,
) -> bool:
    """Delivers individual emails over HTTPS port 443 via Brevo API (never blocked in CI)."""
    if not BREVO_API_KEY:
        return False

    sender_email = EMAIL_SENDER or "filmfer@gmail.com"
    sent = 0
    failed = 0
    for sub in subscribers:
        recipient = (sub.get("email") or "").strip()
        unsub_url = (sub.get("unsubscribe_url") or f"{WEBAPP_URL}/unsubscribe").strip()
        if not recipient:
            continue

        html_body = generate_newsletter_html(curated, unsubscribe_url=unsub_url, issue_date=now)
        plain_fallback = (
            f"UAVNewTech Weekly Research Briefing ({now.strftime('%B %d, %Y')})\n"
            f"View the full categorized archive: {WEBAPP_URL}\n"
            f"Unsubscribe: {unsub_url}\n"
        )
        payload = json.dumps({
            "sender": {"name": "UAVNewTech Research Briefing", "email": sender_email},
            "to": [{"email": recipient}],
            "subject": subject,
            "htmlContent": html_body,
            "textContent": plain_fallback,
            "headers": {
                "List-Unsubscribe": f"<{unsub_url}>",
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
        }).encode("utf-8")

        req = urllib.request.Request(
            "https://api.brevo.com/v3/smtp/email",
            data=payload,
            headers={
                "api-key": BREVO_API_KEY,
                "Content-Type": "application/json",
                "Accept": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=20, context=SSL_CONTEXT):
                sent += 1
        except urllib.error.HTTPError as exc:
            failed += 1
            try:
                err_body = exc.read().decode("utf-8", errors="ignore")
                err_json = json.loads(err_body)
                print(
                    f"Brevo API rejected request: HTTP {exc.code} "
                    f"(code={err_json.get('code')}, message={err_json.get('message')})"
                )
            except Exception:
                print(f"Brevo API rejected request: HTTP {exc.code}")
        except Exception as exc:
            failed += 1
            print(f"Brevo network error: {type(exc).__name__}: {exc}")

    print(f"Brevo HTTPS delivery complete: {sent} sent, {failed} failed.")
    return True


def send_via_resend_https(
    curated: Dict[str, List[Dict[str, Any]]],
    subscribers: List[Dict[str, str]],
    now: datetime,
    subject: str,
) -> bool:
    """Delivers individual emails over HTTPS port 443 via Resend API (never blocked in CI)."""
    if not RESEND_API_KEY:
        return False

    sent = 0
    failed = 0
    for sub in subscribers:
        recipient = (sub.get("email") or "").strip()
        unsub_url = (sub.get("unsubscribe_url") or f"{WEBAPP_URL}/unsubscribe").strip()
        if not recipient:
            continue

        html_body = generate_newsletter_html(curated, unsubscribe_url=unsub_url, issue_date=now)
        plain_fallback = (
            f"UAVNewTech Weekly Research Briefing ({now.strftime('%B %d, %Y')})\n"
            f"View the full categorized archive: {WEBAPP_URL}\n"
            f"Unsubscribe: {unsub_url}\n"
        )
        payload = json.dumps({
            "from": RESEND_FROM,
            "to": [recipient],
            "subject": subject,
            "html": html_body,
            "text": plain_fallback,
            "headers": {
                "List-Unsubscribe": f"<{unsub_url}>",
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
        }).encode("utf-8")

        req = urllib.request.Request(
            "https://api.resend.com/emails",
            data=payload,
            headers={
                "Authorization": f"Bearer {RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=20, context=SSL_CONTEXT):
                sent += 1
        except urllib.error.HTTPError as exc:
            failed += 1
            try:
                err_body = exc.read().decode("utf-8", errors="ignore")
                err_json = json.loads(err_body)
                print(
                    f"Brevo API rejected request: HTTP {exc.code} "
                    f"(code={err_json.get('code')}, message={err_json.get('message')})"
                )
            except Exception:
                print(f"Brevo API rejected request: HTTP {exc.code}")
        except Exception as exc:
            failed += 1
            print(f"Brevo network error: {type(exc).__name__}: {exc}")

    print(f"Resend HTTPS delivery complete: {sent} sent, {failed} failed.")
    return True


def send_via_vercel_relay(
    curated: Dict[str, List[Dict[str, Any]]],
    now: datetime,
    subject: str,
) -> bool:
    """
    Zero-egress delivery via Vercel /api/internal/send-newsletter over HTTPS port 443.
    Subscriber emails never leave Vercel's runtime.
    """
    if not WEBAPP_URL or not NEWSLETTER_API_SECRET:
        return False

    html_template = generate_newsletter_html(
        curated, unsubscribe_url="{{UNSUBSCRIBE_URL}}", issue_date=now
    )
    text_template = (
        f"UAVNewTech Weekly Research Briefing ({now.strftime('%B %d, %Y')})\n"
        f"View the full categorized archive: {WEBAPP_URL}\n"
        "Unsubscribe: {{UNSUBSCRIBE_URL}}\n"
    )
    payload = json.dumps({
        "subject": subject,
        "html_template": html_template,
        "text_template": text_template,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{WEBAPP_URL}/api/internal/send-newsletter",
        data=payload,
        headers={
            "Authorization": f"Bearer {NEWSLETTER_API_SECRET}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "UAVNewTech-Mailer/2.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=55, context=SSL_CONTEXT) as resp:
            result = json.loads(resp.read().decode("utf-8"))
            if result.get("ok"):
                print(
                    f"Vercel zero-egress delivery complete: "
                    f"{result.get('sent', 0)} sent, {result.get('failed', 0)} failed."
                )
                return True
    except urllib.error.HTTPError as exc:
        if exc.code == 503:
            print("Vercel email transport not configured yet; falling back to local transport.")
            return False
        print(f"Vercel relay returned HTTP {exc.code}; falling back.")
        return False
    except Exception as exc:
        print(f"Vercel relay unavailable ({exc}); falling back.")
        return False
    return False


def main() -> None:
    print("Loading curated scientific & editorial articles...")
    curated = load_curated_articles()
    total = len(curated["scientific"]) + len(curated["editorial"])
    if total == 0:
        print("No curated articles available. Skipping newsletter generation.")
        return

    print(f"Selected {len(curated['scientific'])} scientific papers and {len(curated['editorial'])} editorials.")

    now = datetime.now(timezone.utc)
    subject = f"UAVNewTech Weekly — Research Briefing ({now.strftime('%b %d, %Y')})"

    # Write clean public preview (zero subscriber data)
    preview_html = generate_newsletter_html(curated, unsubscribe_url=f"{WEBAPP_URL}/unsubscribe", issue_date=now)
    PREVIEW_HTML.write_text(preview_html, encoding="utf-8")
    print(f"Saved editorial preview to {PREVIEW_HTML.name}.")

    # 1. Preferred: Zero-egress delivery through Vercel (subscriber emails never leave Vercel)
    if send_via_vercel_relay(curated, now, subject):
        return

    # 2. Otherwise fetch subscribers over TLS and deliver via HTTPS API (Brevo/Resend) or SMTP
    subscribers = fetch_subscribers_securely()
    if send_via_brevo_https(curated, subscribers, now, subject):
        return
    if send_via_resend_https(curated, subscribers, now, subject):
        return

    send_individual_emails(curated, subscribers)


if __name__ == "__main__":
    main()

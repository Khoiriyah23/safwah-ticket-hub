/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
//
// This file runs on Cloudflare's Pages Functions runtime, not in the app's
// TypeScript project — it has no access to the app's tsconfig, and its
// globals come from the Workers runtime rather than the browser. Typing it
// properly means adding @cloudflare/workers-types as a dependency for one
// 80-line file; until then the check is disabled deliberately rather than
// by accident.
// Cloudflare Pages Function for /events/:id
//
// The site is a single-page app, so every URL serves the same index.html and
// link crawlers (WhatsApp, Telegram, Facebook, X) can't see which event a link
// points to. This function looks the event up and writes that event's title,
// description and cover image into the page's <head> before it is served.
// Anything that goes wrong falls back to the normal page untouched.

const SITE = "Safwah Ticketing";
const DEFAULT_API = "https://api.safwahtickets.com";

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

// Cloudinary covers are re-served as a 1200x630 JPEG crop, a size and format
// WhatsApp renders reliably. Other hosts are used as they are.
function previewImage(url) {
  if (!url) return null;
  const m = String(url).match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/);
  if (m) return { src: `${m[1]}w_1200,h_630,c_fill,f_jpg,q_auto/${m[2]}`, sized: true };
  return { src: String(url), sized: false };
}

function priceText(event, tiers) {
  if (event.eventType === "invitation") return "Invitation only · Free RSVP";
  const prices = (tiers ?? []).map((t) => Number(t.price)).filter((n) => Number.isFinite(n));
  if (prices.length === 0) return "";
  const lowest = Math.min(...prices);
  return lowest === 0 ? "Free" : `From ₦${(lowest / 100).toLocaleString("en-NG")}`;
}

function describe(event, tiers) {
  const parts = [];
  if (event.startDate) {
    const d = new Date(event.startDate);
    if (!isNaN(d.getTime())) {
      parts.push(
        new Intl.DateTimeFormat("en-NG", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone: "Africa/Lagos",
        }).format(d),
      );
    }
  }
  const venueName = event.venue?.name;
  const venueCity = event.venue?.city;
  // Skip the city when the venue name already includes it
  const venue =
    venueName && venueCity && venueName.toLowerCase().includes(venueCity.toLowerCase())
      ? venueName
      : [venueName, venueCity].filter(Boolean).join(", ");
  if (venue) parts.push(venue);
  const price = priceText(event, tiers);
  if (price) parts.push(price);

  const lead = parts.join(" · ");
  // Web addresses read badly in a preview, so they are left out of the text
  const body = String(event.description ?? "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const full = body ? (lead ? `${lead} — ${body}` : body) : lead;
  return full.length > 200 ? `${full.slice(0, 197)}…` : full;
}

export const onRequestGet = async (context) => {
  // The normal page (index.html through the SPA fallback)
  const response = await context.next();

  try {
    if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;

    const rawId = Array.isArray(context.params.id) ? context.params.id[0] : context.params.id;
    const apiBase = context.env?.API_BASE || DEFAULT_API;

    // Cached at the edge for 5 minutes, so a busy event costs the API a handful
    // of calls, not one per visitor. Fails open after 2.5 seconds.
    const apiRes = await fetch(`${apiBase}/api/events/${encodeURIComponent(rawId)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(2500),
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { "200-299": 300, "404": 30, "500-599": 0 },
      },
    });
    if (!apiRes.ok) return response;

    const { event, tiers } = await apiRes.json();
    if (!event?.title) return response;

    const url = new URL(context.request.url);
    // Full URL including any ?query: each shared variant gets its own preview,
    // so a changed link is a new link to WhatsApp instead of the cached one.
    const canonical = url.href;
    const description = describe(event, tiers);
    const image = previewImage(event.coverImage);

    const tags = [
      `<meta name="description" content="${esc(description)}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="${SITE}">`,
      `<meta property="og:url" content="${esc(canonical)}">`,
      `<meta property="og:title" content="${esc(event.title)}">`,
      `<meta property="og:description" content="${esc(description)}">`,
      `<meta name="twitter:card" content="summary_large_image">`,
      `<meta name="twitter:title" content="${esc(event.title)}">`,
      `<meta name="twitter:description" content="${esc(description)}">`,
    ];
    // Only swap the site-wide image when this event has its own cover
    const remove = [
      'meta[name="description"]',
      'meta[property="og:type"]',
      'meta[property="og:site_name"]',
      'meta[property="og:url"]',
      'meta[property="og:title"]',
      'meta[property="og:description"]',
      'meta[name="twitter:card"]',
      'meta[name="twitter:title"]',
      'meta[name="twitter:description"]',
    ];
    if (image) {
      tags.push(`<meta property="og:image" content="${esc(image.src)}">`);
      tags.push(`<meta name="twitter:image" content="${esc(image.src)}">`);
      if (image.sized) {
        tags.push(`<meta property="og:image:width" content="1200">`);
        tags.push(`<meta property="og:image:height" content="630">`);
      }
      remove.push('meta[property^="og:image"]', 'meta[name="twitter:image"]');
    }

    return new HTMLRewriter()
      .on("title", {
        element(el) {
          el.setInnerContent(`${event.title} | ${SITE}`);
        },
      })
      .on(remove.join(", "), {
        element(el) {
          el.remove();
        },
      })
      .on("head", {
        element(el) {
          el.append(tags.join("\n"), { html: true });
        },
      })
      .transform(response);
  } catch {
    return response;
  }
};

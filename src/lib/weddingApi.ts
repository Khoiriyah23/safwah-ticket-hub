import { apiDownload, apiFetch } from "./api";
import type { ResolvedVerse } from "../templates/types";

/**
 * The wedding builder's API client.
 *
 * Kept apart from api.ts so nothing serving live ticket traffic has to move,
 * but it goes through the same apiFetch — one token, one error shape.
 */

// ---------------------------------------------------------------------------
// Field definitions
//
// The backend owns these (src/templates/types.ts there). The builder renders
// its entire form from what GET /templates returns, so these must stay in
// step with the backend's definitions.
// ---------------------------------------------------------------------------

export type SelectOption = {
  value: string;
  label: string;
  tradition?: "muslim" | "christian";
};

export type FieldBase = {
  key: string;
  label: string;
  group: string;
  required?: boolean;
  placeholder?: string;
  help?: string;
  maxLength?: number;
  showWhen?: { key: string; equals: string[] }[];
};

export type ListItemField = {
  key: string;
  label: string;
  type: "text" | "time" | "textarea" | "color" | "select";
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  options?: SelectOption[];
  default?: string;
};

export type FieldDef =
  | (FieldBase & { type: "text" | "textarea" | "date" | "time" | "url" })
  | (FieldBase & { type: "color"; default: string })
  | (FieldBase & { type: "boolean"; default: boolean })
  | (FieldBase & { type: "select"; options: SelectOption[]; default: string })
  | (FieldBase & { type: "image" })
  | (FieldBase & { type: "gallery"; max: number })
  | (FieldBase & {
      type: "list";
      itemFields: ListItemField[];
      max: number;
      addLabel: string;
    });

export type TemplateGroup = { id: string; label: string; help?: string };

export type WeddingTemplate = {
  id: string;
  name: string;
  description: string;
  version: number;
  thumbnail: string;
  groups: TemplateGroup[];
  fields: FieldDef[];
};

export type WeddingVerse = {
  value: string;
  tradition: "muslim" | "christian";
  label: string;
  text: string;
  translation: string;
  source: string;
};

// ---------------------------------------------------------------------------
// Sites
// ---------------------------------------------------------------------------

export type WeddingSiteStatus = "draft" | "published";

export type ApiWeddingSite = {
  _id: string;
  user: string;
  templateId: string;
  templateVersion: number;
  slug: string | null;
  status: WeddingSiteStatus;
  draftContent: Record<string, unknown>;
  publishedContent: Record<string, unknown> | null;
  publishedAt: string | null;
  customDomain: string | null;
  event: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApiWeddingRsvp = {
  _id: string;
  name: string;
  phone: string | null;
  email: string | null;
  attending: "yes" | "no" | "maybe";
  side: "partner1" | "partner2" | null;
  relationship: string | null;
  guests: number;
  message: string | null;
  createdAt: string;
};

export type WishStatus = "pending" | "approved" | "hidden";

export type ApiWeddingWish = {
  _id: string;
  displayName: string;
  message: string;
  status: WishStatus;
  createdAt: string;
};

export type RsvpTotals = {
  yes: number;
  no: number;
  maybe: number;
  headcount: number;
};

export type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

export type SlugVerdict = {
  available: boolean;
  reason?: string;
  message?: string;
  suggestions?: string[];
};

const BASE = "/api/weddings";

/**
 * Where a published invitation lives. The backend builds this from
 * env.weddingRootDomain when it publishes; the builder needs the same thing
 * to show the couple their link before they ever press publish.
 */
const ROOT_DOMAIN = import.meta.env.VITE_WEDDING_ROOT_DOMAIN ?? "safwahtickets.com";

export const weddingSiteUrl = (slug: string): string => `https://${slug}.${ROOT_DOMAIN}`;

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export async function fetchWeddingTemplates(): Promise<{
  templates: WeddingTemplate[];
  verses: WeddingVerse[];
}> {
  const res = await apiFetch<{
    templates: WeddingTemplate[];
    verses: WeddingVerse[];
  }>(`${BASE}/templates`);
  return { templates: res.templates, verses: res.verses };
}

// ---------------------------------------------------------------------------
// The couple's own sites
// ---------------------------------------------------------------------------

export async function fetchMyWeddingSites(): Promise<ApiWeddingSite[]> {
  const res = await apiFetch<{ sites: ApiWeddingSite[] }>(`${BASE}/sites`);
  return res.sites;
}

export async function fetchWeddingSite(siteId: string): Promise<ApiWeddingSite> {
  const res = await apiFetch<{ site: ApiWeddingSite }>(`${BASE}/sites/${siteId}`);
  return res.site;
}

export async function createWeddingSite(templateId: string): Promise<ApiWeddingSite> {
  const res = await apiFetch<{ site: ApiWeddingSite }>(`${BASE}/sites`, {
    method: "POST",
    body: JSON.stringify({ templateId }),
  });
  return res.site;
}

/**
 * Autosave. The whole draft goes every time — the backend replaces rather
 * than merges, because a merge would make it impossible to clear a field.
 */
export async function updateWeddingDraft(
  siteId: string,
  draftContent: Record<string, unknown>,
): Promise<ApiWeddingSite> {
  const res = await apiFetch<{ site: ApiWeddingSite }>(`${BASE}/sites/${siteId}`, {
    method: "PATCH",
    body: JSON.stringify({ draftContent }),
  });
  return res.site;
}

export async function switchWeddingTemplate(
  siteId: string,
  templateId: string,
): Promise<ApiWeddingSite> {
  const res = await apiFetch<{ site: ApiWeddingSite }>(`${BASE}/sites/${siteId}/template`, {
    method: "PATCH",
    body: JSON.stringify({ templateId }),
  });
  return res.site;
}

export async function deleteWeddingSite(siteId: string): Promise<void> {
  await apiFetch(`${BASE}/sites/${siteId}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Slug and publishing
// ---------------------------------------------------------------------------

export async function checkWeddingSlug(slug: string, siteId?: string): Promise<SlugVerdict> {
  const params = new URLSearchParams({ slug });
  if (siteId) params.set("siteId", siteId);
  return apiFetch<SlugVerdict>(`${BASE}/slugs/check?${params.toString()}`);
}

export async function setWeddingSlug(
  siteId: string,
  slug: string,
): Promise<{ site: ApiWeddingSite; previousSlug: string | null; url: string }> {
  return apiFetch<{ site: ApiWeddingSite; previousSlug: string | null; url: string }>(
    `${BASE}/sites/${siteId}/slug`,
    { method: "PATCH", body: JSON.stringify({ slug }) },
  );
}

export async function publishWeddingSite(
  siteId: string,
): Promise<{ site: ApiWeddingSite; url: string }> {
  return apiFetch<{ site: ApiWeddingSite; url: string }>(`${BASE}/sites/${siteId}/publish`, {
    method: "POST",
  });
}

export async function unpublishWeddingSite(siteId: string): Promise<ApiWeddingSite> {
  const res = await apiFetch<{ site: ApiWeddingSite }>(`${BASE}/sites/${siteId}/unpublish`, {
    method: "POST",
  });
  return res.site;
}

export async function fetchWeddingUploadSignature(siteId: string): Promise<UploadSignature> {
  const res = await apiFetch<{ upload: UploadSignature }>(
    `${BASE}/sites/${siteId}/upload-signature`,
    { method: "POST" },
  );
  return res.upload;
}

// ---------------------------------------------------------------------------
// RSVPs
// ---------------------------------------------------------------------------

export async function fetchWeddingRsvps(
  siteId: string,
): Promise<{ rsvps: ApiWeddingRsvp[]; count: number; totals: RsvpTotals }> {
  return apiFetch<{ rsvps: ApiWeddingRsvp[]; count: number; totals: RsvpTotals }>(
    `${BASE}/sites/${siteId}/rsvps`,
  );
}

export async function downloadWeddingRsvps(siteId: string): Promise<void> {
  await apiDownload(`${BASE}/sites/${siteId}/rsvps?format=csv`, "rsvps.csv");
}

// ---------------------------------------------------------------------------
// Wishes
// ---------------------------------------------------------------------------

export async function fetchWeddingWishes(siteId: string): Promise<ApiWeddingWish[]> {
  const res = await apiFetch<{ wishes: ApiWeddingWish[] }>(
    `${BASE}/sites/${siteId}/wishes/manage`,
  );
  return res.wishes;
}

export async function moderateWeddingWish(
  siteId: string,
  wishId: string,
  status: WishStatus,
): Promise<ApiWeddingWish> {
  const res = await apiFetch<{ wish: ApiWeddingWish }>(
    `${BASE}/sites/${siteId}/wishes/${wishId}`,
    { method: "PATCH", body: JSON.stringify({ status }) },
  );
  return res.wish;
}

export async function deleteWeddingWish(siteId: string, wishId: string): Promise<void> {
  await apiFetch(`${BASE}/sites/${siteId}/wishes/${wishId}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Verse resolution
//
// Draft content stores a verse row as { pick, text, translation, source }.
// The renderer wants flat ResolvedVerse objects. publishSite does this on the
// server; the preview has to do exactly the same thing here, or the couple
// sees one thing in the builder and publishes another.
// ---------------------------------------------------------------------------

export function resolveVerseRows(
  content: Record<string, unknown>,
  library: WeddingVerse[],
): ResolvedVerse[] {
  if (!content.faith || content.faith === "none") return [];

  const rows = Array.isArray(content.verses)
    ? (content.verses as Record<string, unknown>[])
    : [];

  const out: ResolvedVerse[] = [];
  for (const row of rows) {
    if (!row) continue;

    const picked =
      row.pick === "custom" ? null : (library.find((v) => v.value === row.pick) ?? null);

    if (picked) {
      out.push({
        text: picked.text,
        translation: picked.translation,
        source: picked.source,
      });
      continue;
    }

    if (!row.text) continue;
    out.push({
      text: String(row.text),
      translation: row.translation ? String(row.translation) : null,
      source: row.source ? String(row.source) : null,
    });
  }
  return out;
}
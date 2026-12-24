import { apiDownload, apiFetch, apiText } from "./api";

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
  requiredWhen?: { key: string; equals: string[] };
  showWhen?: { key: string; equals: string[] };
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
  guestName: string;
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

/** Links built from the couple's names, already filtered to free ones. */
export async function suggestWeddingSlugs(siteId: string): Promise<string[]> {
  const res = await apiFetch<{ suggestions: string[] }>(
    `${BASE}/slugs/suggest?siteId=${encodeURIComponent(siteId)}`,
  );
  return res.suggestions;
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

/**
 * The draft as a full HTML page, rendered by the server with the same
 * function publishing uses. Returns the document itself, for a sandboxed
 * iframe — never for innerHTML.
 */
export async function previewWeddingSite(
  siteId: string,
  draftContent: Record<string, unknown>,
): Promise<string> {
  return apiText(`${BASE}/sites/${siteId}/preview`, {
    method: "POST",
    body: JSON.stringify({ draftContent }),
  });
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

/**
 * Straight to Cloudinary, not through the API — a dozen wedding photos would
 * otherwise cross the VPS twice for no benefit.
 *
 * The signature covers folder and timestamp only, so nothing else may be
 * added to this form or Cloudinary rejects it.
 */
export async function uploadWeddingImage(siteId: string, file: File): Promise<string> {
  const upload = await fetchWeddingUploadSignature(siteId);

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", upload.apiKey);
  form.append("timestamp", String(upload.timestamp));
  form.append("folder", upload.folder);
  form.append("signature", upload.signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${upload.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) throw { status: res.status, message: "That photo could not be uploaded" };

  const json = (await res.json()) as { secure_url?: string };
  if (!json.secure_url) throw { message: "That photo could not be uploaded" };
  return json.secure_url;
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

export async function deleteWeddingRsvp(siteId: string, rsvpId: string): Promise<void> {
  await apiFetch(`${BASE}/sites/${siteId}/rsvps/${rsvpId}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Wishes
// ---------------------------------------------------------------------------

export async function fetchWeddingWishes(siteId: string): Promise<ApiWeddingWish[]> {
  const res = await apiFetch<{ wishes: ApiWeddingWish[] }>(`${BASE}/sites/${siteId}/wishes/manage`);
  return res.wishes;
}

export async function moderateWeddingWish(
  siteId: string,
  wishId: string,
  status: WishStatus,
): Promise<ApiWeddingWish> {
  const res = await apiFetch<{ wish: ApiWeddingWish }>(`${BASE}/sites/${siteId}/wishes/${wishId}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return res.wish;
}

export async function deleteWeddingWish(siteId: string, wishId: string): Promise<void> {
  await apiFetch(`${BASE}/sites/${siteId}/wishes/${wishId}`, { method: "DELETE" });
}

// Shared helpers for rich-text event descriptions.
// New descriptions are stored as sanitized HTML. Older events are plain text,
// so every helper below handles both.

/** Styles for rendered descriptions (no typography plugin needed). */
export const RICH_CLASS =
  "space-y-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mt-1 [&_a]:font-medium [&_a]:text-brand-purple [&_a]:underline [&_strong]:font-semibold [&_em]:italic";

/** True when the text carries editor markup rather than being plain text. */
export function isHtml(text: string): boolean {
  return /<\/?(p|br|strong|em|h2|h3|ul|ol|li|a)[\s>/]/i.test(text);
}

/** Visible text only, for length checks and previews. */
export function stripHtml(text: string): string {
  if (!isHtml(text)) return text;
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Turn a stored description into something the editor can load. */
export function toEditorHtml(text: string): string {
  if (!text) return "";
  if (isHtml(text)) return text;
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");
}

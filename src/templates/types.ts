/**
 * Mirrors the field set the backend defines in src/templates/fields.ts.
 *
 * Only the TypeScript shape is duplicated — the field definitions themselves
 * live on the backend and reach the builder through GET /api/weddings/templates,
 * so the two can never disagree about what a template accepts.
 */

export interface ScheduleItem {
  time?: string
  title?: string
  description?: string
}

/** Flattened at publish, whether it came from the library or the couple. */
export interface ResolvedVerse {
  text: string
  translation?: string | null
  source?: string | null
}

export interface WeddingContent {
  partner1?: string
  partner2?: string
  tagline?: string

  brideParents?: string
  groomParents?: string

  date?: string // YYYY-MM-DD
  time?: string // HH:mm
  venueName?: string
  venueAddress?: string
  mapUrl?: string
  receptionDetails?: string

  faith?: 'none' | 'muslim' | 'christian'
  verse?: ResolvedVerse | null

  story?: string
  heroPhoto?: string
  gallery?: string[]

  schedule?: ScheduleItem[]
  dressCode?: string
  hashtag?: string

  accent?: string
  showCountdown?: boolean
  rsvpEnabled?: boolean
  rsvpDeadline?: string
}

export interface RenderOptions {
  content: WeddingContent
  siteId: string
  slug: string
  /** preview = inside the builder; the RSVP form shows but cannot submit. */
  mode: 'preview' | 'live'
  /** Where the RSVP form posts. Absent in preview. */
  apiBase?: string
}

export type TemplateRenderer = (options: RenderOptions) => string
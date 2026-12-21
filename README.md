# Safwah Ticketing — Web App

![Safwah Ticketing homepage](docs/homepage.png)

The React front end for [Safwah Ticketing](https://safwahtickets.com), a Nigerian
event ticketing platform. Attendees browse events, pay with Paystack and receive
QR tickets; organizers run their events, check guests in at the gate, sell merch
and publish wedding invitation sites.

The API it talks to lives in
[safwah-ticketing-BE](https://github.com/Khoiriyah23/safwah-ticketing-BE).

## Features

**For attendees**

- Browse and search published events, filtered by type, city and date
- Checkout with Paystack, including group tickets and per-event checkout questions
- QR tickets, viewable in the app, downloadable as a PDF or shared by link
- Order history, and a public page for any ticket by its code

**For organizers**

- Create and edit events: tiers, group discounts, sales windows, sponsors, venue
- Live sales analytics, attendee lists and CSV or PDF exports
- Gate check-in by QR, with multiple scanners working the same event at once
- Attendance tracking across multi-session events
- Merch sales alongside tickets, with order fulfilment
- Application-based events, where guests request a place and are approved
- Bulk ticket issuance for guests who did not buy online

**Online events**

- Browser-based rooms for events that run remotely, with capacity-limited access

**Wedding invitations**

- Guided builder that publishes an invitation site on its own subdomain,
  with RSVPs and well-wishes flowing back into the dashboard

**For administrators**

- Oversight of events, organizers, users and transactions across the platform

## Stack

- **React 19** with **TypeScript**
- **Vite 8** (Rolldown) for builds
- **TanStack Router** — file-based routing, with generated route types
- **TanStack Query** for server state
- **Tailwind CSS 4**, with Radix primitives in a shadcn-style component layer
- **react-hook-form** and **Zod** for forms and validation
- **mapbox-gl** for venue selection, **html5-qrcode** for gate scanning,
  **jsPDF** for ticket and attendee exports, **Recharts** for analytics,
  **tiptap** for rich-text event descriptions, **framer-motion** for animation
- Deployed on **Cloudflare Pages**

## Running it locally

Requires Node 24 or later.

```bash
git clone https://github.com/Khoiriyah23/safwah-ticket-hub.git
cd safwah-ticket-hub
npm ci
cp .env.example .env
npm run dev
```

The app starts on http://localhost:5173 and talks to the production API by
default. To run it against a backend on your own machine, point `VITE_API_BASE`
at it — see `.env.example`.

## Checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run build       # production build
npm run format      # prettier --write .
```

All three checks pass. Lint reports 17 warnings, all of them either
`react-refresh/only-export-components` on component files that also export
variants, or `react-hooks/exhaustive-deps` on effects where adding the
dependency would cause a re-fetch loop. There is no test suite yet.

## Environment variables

| Variable                   | Required | Purpose                                                                       |
| -------------------------- | -------- | ----------------------------------------------------------------------------- |
| `VITE_API_BASE`            | Yes      | The API this app talks to                                                     |
| `VITE_MAPBOX_TOKEN`        | No       | Venue picker and event maps; they render empty without it                     |
| `VITE_WEDDING_ROOT_DOMAIN` | No       | Domain published invitation sites live under. Defaults to `safwahtickets.com` |

`VITE_APP_VERSION` is not set by hand — `vite.config.ts` injects a build id,
which the app uses to tell an open tab that a new version has shipped.

## Project layout

```
src/
  routes/        file-based routes; the filename is the URL
  components/    shared components
    ui/          Radix-based primitives, shadcn style
  lib/           API client, auth context, CSV and rich-text helpers
  hooks/
  styles.css     Tailwind layer and design tokens
functions/
  events/[id].ts Cloudflare Pages Function — see below
public/
```

### The Pages Function

This is a single-page app, so every URL serves the same `index.html`. Link
crawlers — WhatsApp, Telegram, X — cannot run JavaScript, so a shared event
link would otherwise preview as the generic homepage.

`functions/events/[id].ts` runs at the edge for `/events/:id`, looks the event
up and writes that event's title, description and cover image into the page's
`<head>` before it is served. Anything that goes wrong falls back to the normal
page untouched.

## Licence

All rights reserved. This source is published for review; it is not licensed
for reuse.

---

Built and maintained by Imran Olona Mustopha, founder and lead developer of
Safwah Brand Ltd.

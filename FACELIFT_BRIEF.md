# MhinoTracker — Facelift Brief

> **Purpose:** Single-source artifact for an agent redesigning the UI/UX of this app. Covers architecture, current UI, design tokens, data contracts, and known gaps. Read this before touching code.

---

## 1. What This App Does

**MhinoTracker** is a personal location tracker that reads GPS history from a Google Sheet and displays it on an interactive map with road-following routes.

| Layer | Role |
|-------|------|
| **Data source** | Google Sheets (service account, read-only) |
| **Backend** | Next.js 15 App Router API route |
| **Frontend** | Single-page client dashboard: map + scrollable history list |
| **Routing** | OpenRouteService (ORS) API — client-side fetch with localStorage cache |
| **Deployment** | Render.com (`render.yaml`) |

There is **one page** (`/`), **one API route** (`GET /api/locations`), and **no auth**. The app is public once deployed.

---

## 2. Repository Map

```
mhino-tracker/
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout, fonts, metadata
│   │   ├── page.tsx            # Main dashboard (only page)
│   │   ├── globals.css         # Tailwind v4 + shadcn tokens + Leaflet CSS
│   │   └── api/locations/route.ts
│   ├── components/
│   │   ├── map.tsx             # Leaflet map + markers + route polyline
│   │   ├── location-list.tsx   # History sidebar card
│   │   └── ui/                 # shadcn/new-york primitives (partial set)
│   │       ├── button.tsx      # Used
│   │       ├── card.tsx        # Used
│   │       └── input.tsx       # **Unused**
│   └── lib/
│       ├── google-sheets.ts    # Server-side Sheets fetch + LocationData type
│       ├── routing.ts          # ORS API + polyline decode + localStorage cache
│       └── utils.ts            # cn() helper
├── components.json             # shadcn config (style: new-york, base: neutral)
├── render.yaml                 # Render deploy config
├── setup-google-sheets.md      # Setup guide (partially outdated — see §8)
└── README.md                   # User-facing docs
```

**Not present:** `src/hooks/` (aliased in `components.json` but empty), `.env.example`, tests, dark-mode toggle, auto-refresh, routing pages.

---

## 3. Data Flow

```mermaid
flowchart LR
  GS[Google Sheet] -->|Sheets API v4| API["/api/locations"]
  API -->|JSON LocationData[]| Page[page.tsx]
  Page --> Map[Map component]
  Page --> List[LocationList component]
  Map --> ORS[OpenRouteService API]
  ORS -->|polyline segments| Cache[localStorage route cache]
  Cache --> Map
```

### 3.1 Google Sheet Schema (actual code)

`src/lib/google-sheets.ts` reads range `A:F`, skips row 1 (header), maps:

| Col | Field | Usage |
|-----|-------|-------|
| A | `timestamp` | ISO-ish string, used for sorting on map |
| B | *(device)* | **Ignored** — not mapped |
| C | `latitude` | Required (rows with 0 lat/lng filtered out) |
| D | `longitude` | Required |
| E | `city` | Combined with state → `address` |
| F | `state` | Combined with city → `address` |

```ts
interface LocationData {
  id: string;           // row index as string ("1", "2", …)
  timestamp: string;
  latitude: number;
  longitude: number;
  address?: string;     // "city, state" or partial
  notes?: string;       // never populated from sheet currently
}
```

### 3.2 API Contract

- **Request:** `GET /api/locations`
- **Success:** `200` → `LocationData[]`
- **Failure:** `500` → `{ error: "Failed to fetch locations" }`

### 3.3 Environment Variables

| Variable | Where | Required |
|----------|-------|----------|
| `GOOGLE_SHEET_ID` | Server | Yes |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Server (production) | Yes on Render |
| `GOOGLE_SERVICE_ACCOUNT_FILE` | Server (local dev fallback) | Optional locally |

No env vars for ORS — API key is **hardcoded** in `src/lib/routing.ts` (see §8).

---

## 4. Component Behavior (Current UI)

### 4.1 `page.tsx` — Dashboard Shell

**Layout:**
- `container mx-auto p-4 space-y-6`
- Header: title "MhinoTracker" + Refresh button (Lucide `RefreshCw`, spins while loading)
- Error banner: red-tinted box with generic Sheets config hint
- Loading: centered **128×128px** spinner (`h-32 w-32`) — disproportionately large
- Content: 2-column grid on `lg+`, stacked on mobile

**State:**
- Fetches once on mount; refresh is manual only
- No polling, no SWR/React Query

**Metadata mismatch:** `layout.tsx` still has `title: "Create Next App"` and generic description — not updated for this product.

### 4.2 `map.tsx` — Map View

**Fixed height:** `500px` everywhere (loading placeholder, map container).

**Map provider:**
- Leaflet via `react-leaflet` (all subcomponents dynamically imported, `ssr: false`)
- Tiles: OpenStreetMap default (`tile.openstreetmap.org`)
- Default marker icons patched from cdnjs (Leaflet SSR/webpack issue workaround)

**Behavior:**
- Centers on **most recent** location (sorted by timestamp desc)
- Default center if empty: NYC `[40.7128, -74.0060]`, zoom `10`
- Markers placed in **chronological order** (timestamp asc)
- Route: blue polyline `#3b82f6`, weight 4, opacity 0.7
- Popup content: stop #, time, address, notes, coordinates

**RoutingControl (internal):**
- Calls `getRouteForWaypoints()` from `@/lib/routing`
- While loading or <2 route points: renders nothing (no loading indicator on map)
- Falls back to straight lines on failure

**Client gate:** `isClient` state prevents SSR hydration issues; shows gray "Loading map..." box until ready.

### 4.3 `location-list.tsx` — History Panel

**Structure:** Single shadcn `Card` with scrollable inner list (`max-h-[500px]`).

**Each item:**
- Left: `#index` (1-based, **sheet row order**, not chronological)
- Right: bordered box with address (or "Unknown Address"), date only (no time), optional notes

**Empty state:** Card with "No locations found".

**Not implemented:** click-to-focus map, highlight current stop, sort controls, time display, coordinate display.

### 4.4 Unused / Dead Code

| Item | Notes |
|------|-------|
| `Input` component | Imported nowhere |
| `leaflet-routing-machine` npm dep | CSS imported in `globals.css`; **JS never used** — custom ORS routing instead |
| Dark mode tokens | Full `.dark` palette in CSS; **no toggle**, app always light |
| `notes` field | In type + UI conditionals but never populated from Sheets |

---

## 5. Design System Inventory

### 5.1 Stack

- **Tailwind CSS v4** (`@import "tailwindcss"` in globals.css)
- **shadcn/ui** — style `new-york`, base color `neutral`, CSS variables enabled
- **Fonts:** Geist Sans + Geist Mono (Next.js `next/font/google`)
- **Icons:** Lucide React (only `RefreshCw` used in app code)
- **Animation:** `tw-animate-css` available; minimal usage (button spin, loading spinner)

### 5.2 Color Tokens (light mode defaults)

All defined as OKLCH in `:root` — mapped to Tailwind via `@theme inline`:

| Token | Light value (approx) | Usage today |
|-------|---------------------|-------------|
| `--background` | white | page bg |
| `--foreground` | near-black | text |
| `--primary` | dark gray/black | button bg, spinner border |
| `--muted-foreground` | mid gray | secondary text, list dates |
| `--destructive` | red-orange | error banner |
| `--card` | white | list card |
| `--border` | light gray | borders |
| `--radius` | `0.625rem` | rounded corners |

Dark mode palette exists (`.dark` class) but is **never applied**.

### 5.3 shadcn Components Available vs Needed

**Installed:** Button, Card (+ subcomponents), Input

**Likely useful for facelift** (not installed — add via `npx shadcn@latest add …` if desired):
- Badge, Skeleton, ScrollArea, Separator, Tabs, Sheet/Drawer (mobile), Tooltip, Sonner/toast

### 5.4 Current Visual Character

- Generic **Create Next App / shadcn starter** aesthetic
- Neutral grayscale, no brand color beyond map route blue
- No logo, favicon customization, or tagline
- Minimal information hierarchy — h1 + two h2 section labels
- Map and list are equal-weight columns with no visual framing beyond card border
- Hardcoded `bg-gray-200` on map loading state (bypasses design tokens)

---

## 6. Routing & Caching (Non-UI but Affects UX)

File: `src/lib/routing.ts`

- Fetches driving routes segment-by-segment between consecutive waypoints
- **localStorage** cache key: `mhino_tracker_routes`, version `1.0`, 7-day TTL
- In-memory module-level cache for full route (`lastWaypoints`, `lastRoutePoints`)
- Polyline decoded with custom Google polyline algorithm
- Extensive `console.log` in production code

**UX implications:**
- First load with many points = sequential ORS calls (can feel slow; map shows no route until done)
- Cached segments = instant on revisit
- ORS free tier: 2000 req/month (documented in README)

---

## 7. Responsive Behavior

| Breakpoint | Behavior |
|------------|----------|
| `< lg` | Single column: Map section above History |
| `≥ lg` | Two equal columns, 24px gap |
| Map height | Fixed 500px at all sizes — may feel cramped on mobile |
| Touch | Standard Leaflet pinch/zoom; no custom mobile chrome |

---

## 8. Known Inconsistencies & Tech Debt

Document these so the facelift agent doesn't inherit confusion:

1. **README vs code column schema:** README says `timestamp | device | lat | lng | city | state`. `setup-google-sheets.md` says a *different* 5-column layout (no device, lat/lng in B/C). **Code matches README** (6 columns, device ignored).

2. **Layout metadata:** Still "Create Next App" — should become "MhinoTracker" (or chosen brand).

3. **List sort order ≠ map sort order:** Map uses chronological markers; list uses API/ sheet order with `#index` that doesn't match chronological stop numbers on map.

4. **Hardcoded ORS API key** in client bundle (`routing.ts` line 12). Facelift agent should **not relocate secrets** without user approval; flag for env var migration separately.

5. **`leaflet-routing-machine` dependency** is dead weight — CSS only. Safe to remove in a cleanup pass (not required for UI facelift).

6. **Error message** mentions "API key" but app uses service account JSON — misleading copy.

7. **No `.env.example`** in repo despite README referencing it.

8. **Public assets:** Default Next.js SVGs in `/public` (`vercel.svg`, etc.) — unused.

---

## 9. Facelift Scope Guidance

### 9.1 Safe to Change (UI-only)

- All Tailwind classes in `page.tsx`, `map.tsx`, `location-list.tsx`
- `globals.css` tokens (colors, radius, typography)
- `layout.tsx` metadata, fonts, optional theme provider
- Add shadcn components, icons, loading skeletons
- Map chrome: custom tile style, marker icons, route colors, height/aspect ratio
- List: sort order, timestamps, hover states, map sync on click
- Header: branding, subtitle, last-updated timestamp, auto-refresh toggle
- Loading/error/empty states
- Dark mode toggle (tokens already exist)

### 9.2 Change With Care

- `LocationData` shape — affects API + both components
- Google Sheets column mapping — breaks production data if wrong
- `routing.ts` — functional, not visual; avoid unless fixing loading UX (e.g., skeleton route)
- Dynamic imports in `map.tsx` — required for Leaflet SSR

### 9.3 Do Not Break

- `GET /api/locations` response shape
- Service account env var names (`GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON`)
- Leaflet client-only rendering pattern
- Render deploy (`npm run build` / `npm start`)

---

## 10. Suggested Facelift Directions (Non-Prescriptive)

These are opportunities, not requirements — pick based on product intent:

| Area | Current | Opportunity |
|------|---------|-------------|
| **Brand** | Plain "MhinoTracker" h1 | Logo, accent color, favicon, meaningful metadata |
| **Layout** | 50/50 grid | Full-bleed map with floating history panel, or map-first mobile layout |
| **Loading** | Giant spinner | Skeleton map frame + list placeholders; route loading indicator |
| **History list** | Flat numbered rows | Timeline, relative times ("2h ago"), sync highlight with map marker |
| **Map** | OSM default, blue line | Themed tiles (Carto, Stadia), gradient route, numbered custom pins |
| **Header** | Title + refresh | Status pill (last sync), auto-refresh interval, compact mobile header |
| **Empty/error** | Minimal text | Illustrated empty state, actionable error steps |
| **Dark mode** | Unused CSS | Toggle in header; map tiles may need dark variant |
| **Accessibility** | Basic | Focus states exist on Button; improve list keyboard nav, popup a11y |

---

## 11. Key File References

| Concern | File | Lines of interest |
|---------|------|-------------------|
| Page layout & fetch | `src/app/page.tsx` | Full file (~75 lines) |
| Map rendering | `src/components/map.tsx` | `RoutingControl`, marker popups, 500px height |
| History UI | `src/components/location-list.tsx` | Card list structure |
| Design tokens | `src/app/globals.css` | `:root`, `.dark`, `@theme inline` |
| Root shell | `src/app/layout.tsx` | Fonts, metadata |
| Data type | `src/lib/google-sheets.ts` | `LocationData`, column mapping |
| Route styling | `src/components/map.tsx` | Polyline `color="#3b82f6"` |
| shadcn config | `components.json` | style, aliases, icon library |

---

## 12. Dev Commands

```bash
npm install
npm run dev      # http://localhost:3000 (Turbopack)
npm run build
npm run lint
```

**Local env** (create `.env.local`):
```
GOOGLE_SHEET_ID=your_sheet_id
GOOGLE_SERVICE_ACCOUNT_FILE=./credentials.json
```

---

## 13. Acceptance Criteria for Facelift (Suggested)

A facelift PR should ideally:

1. Preserve all data/API behavior in §3
2. Update `layout.tsx` metadata to match product name
3. Improve visual hierarchy on mobile and desktop
4. Replace generic starter aesthetics with intentional branding
5. Use design tokens consistently (no raw `gray-200` where tokens exist)
6. Improve loading and empty states
7. Not introduce new runtime dependencies without justification
8. Pass `npm run build` and `npm run lint`

---

## 14. Quick Mental Model

> **One sheet → one API → one page.**  
> Left/top: where you've been (map with road routes).  
> Right/bottom: when/where list (mostly unstyled card).  
> Everything else is plumbing (Google auth, ORS caching, Leaflet SSR guards).

The app is small (~400 lines of app logic). A facelift is primarily **visual/UX work** on 3 components + `globals.css` + `layout.tsx`, with optional shadcn component additions.

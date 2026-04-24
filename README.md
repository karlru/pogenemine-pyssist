# sportrec-custom

A lightweight custom map viewer for [Sportrec](https://sportrec.eu) GPS tracking events. Sportrec provides live GPS tracking for races (orienteering, trail running, MTB, sailing, etc.) but locks you into their own map interface. This project lets you display the same live participant dots on any map tiles you choose.

Built for **Põgenemine Püssist 2026** (`https://sportrec.eu/gps/pogenemine-2026`), but works with any Sportrec event by changing the hashlink.

## Files

| File | Purpose |
|---|---|
| `public/index.html` | Live map — polls Sportrec, shows route/POIs, self-location |
| `public/route.gpx` | Race route + waypoints (GPX file you supply) |
| `public/manifest.webmanifest` | PWA manifest (add to home screen) |
| `public/icons/` | PWA icons |
| `functions/api/[[path]].js` | Cloudflare Pages Function — CORS proxy for Sportrec API |
| `proxy.js` | Local dev only — serves `public/` and proxies API (replaces CF Functions locally) |
| `replay.html` | Dev-only replay tool — not deployed |

## Quick start (local dev)

Node.js is the only requirement.

```bash
node proxy.js
```

Then open **http://localhost:3000** — live map for Põgenemine Püssist 2026.

## Deploy to Cloudflare Pages

1. `git init && git add . && git commit -m "initial"`
2. Push to a GitHub repository.
3. In the [Cloudflare dashboard](https://dash.cloudflare.com/): **Pages → Create a project → Connect to Git → select your repo**.
4. Build settings:
   - **Framework preset:** None
   - **Build command:** *(leave empty)*
   - **Build output directory:** `public`
5. Click **Save and Deploy**.

The `functions/` directory is picked up automatically by Cloudflare Pages — no `wrangler.toml` needed. Each `git push` to the default branch triggers a new deploy (~30s).

Optionally bind a custom domain under **Pages → your project → Custom domains**.

## Adding your race route

Drop your GPX file at `public/route.gpx`. The app reads:

- **Tracks** (`<trk>`) → drawn as a coloured polyline on the map.
- **Waypoints** (`<wpt>`) → shown as labelled markers. Waypoints whose name matches `start`, `finish`, `algus`, or `lõpp` (case-insensitive) get a highlighted orange icon.

If `route.gpx` is missing, the map works normally without it.

## PWA icons

Replace `public/icons/icon-192.png` and `public/icons/icon-512.png` with your own artwork (any PNG). The placeholders are auto-generated minimal icons. For best results on iOS, provide a 512×512 PNG without rounded corners (iOS clips it itself).

## How the Sportrec integration works

Sportrec's GPS tracking pages are served from `sportrec.eu/gps/<event-slug>`. Each event has a short **hashlink** (e.g. `1ku0uod`) that acts as a public identifier for the event's data. The hashlink is embedded in the page source as a JavaScript variable and is also returned by the API.

Sportrec does not document a public API, but their GPS tracking frontend makes two types of requests that can be replicated:

### 1. Competition info

```
GET https://sportrec.eu/gps/competitioninfo/{hashlink}?n
```

Called once on load. Returns a JSON object with:

- `competition` — event metadata: title, start/end timestamps, `ui_refresh_interval` (how often to poll, in seconds), geographic bounds and center
- `participants` — object keyed by `device_id`, each entry containing the participant's name, assigned colour (`marker_color`), race class, and start time
- `mapLayers` — tile layer definitions for the built-in Sportrec map switcher (not used here)
- `pois` — points of interest (start, checkpoints, etc.)

### 2. Live positions

```
GET https://sportrec.eu/gps/competitionhistory2/{hashlink}?live=1
```

Polled every `ui_refresh_interval` seconds (7–8 s for most events). Returns positions for all currently transmitting trackers:

```json
{
  "601": {
    "1745658000000": { "p": [59.37355, 24.62375], "s": 3.1, "a": 57, "b": 100 }
  },
  "602": { ... }
}
```

Top-level keys are `device_id` values (matching the participants list). Each entry maps a **millisecond Unix timestamp** to a position object:

| Field | Meaning |
|---|---|
| `p` | `[latitude, longitude]` |
| `s` | Speed in km/h |
| `a` | Altitude / bearing |
| `b` | Battery percentage |

When no trackers are live (race not started, or finished), the endpoint returns `[]`.

For a full event history (used by the replay tool), omit `?live=1`:

```
GET https://sportrec.eu/gps/competitionhistory2/{hashlink}
```

### Why a proxy is needed

Sportrec's API endpoints do not include `Access-Control-Allow-Origin` headers, so a browser cannot call them directly from a different origin. `proxy.js` is a minimal Node.js HTTP server that forwards `/api/*` requests to `https://sportrec.eu/gps/*` and adds the necessary CORS headers.

```
Browser → http://localhost:3000/api/competitioninfo/1ku0uod?n
Proxy   → https://sportrec.eu/gps/competitioninfo/1ku0uod?n
```

## Changing the event

To point the live map at a different Sportrec event:

1. Find the event's hashlink: open the event page in a browser, view source, and search for `hashlink` or `$competitioninfo`. The value after `competitioninfo/` and before `?` is the hashlink.
2. Edit the `HASHLINK` constant at the top of `index.html`.

## Using a custom base map

Change the `TILE_URL` constant near the top of `index.html` (or `replay.html`) to any standard XYZ tile URL:

```js
// OpenStreetMap (default)
const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

// Estonian Maa-amet base map
const TILE_URL = "https://tiles.maaamet.ee/tm/tms/1.0.0/kaart2/{z}/{x}/{y}.jpg";

// Estonian Maa-amet aerial
const TILE_URL = "https://tiles.maaamet.ee/tm/tms/1.0.0/foto/{z}/{x}/{y}.jpg";
```

## Replay tool

The replay tool at `replay.html` is useful for testing the map before a live event. It fetches the complete GPS history of any past Sportrec event and plays it back at an adjustable speed.

- Default speed is **60×** (1 minute of race time per real second)
- Use the **–** and **+** buttons to halve or double the speed (range: 1× to 3600×)
- Click anywhere on the progress bar to jump to that point in the race
- The replay drives the exact same `updateMarker` function used by the live map

To load the 2025 event for testing, enter hashlink `1k0128f` in the form (it is pre-filled by default).

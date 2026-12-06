# Eazycam website: Astro site and browser-only tools

Date: 2026-12-06 · Branch: `astro-site` (from `design-prototype`)

## Intent

Turn the approved clickable prototype (`prototype/index.html`) into the real website, and make the tools on it actually work. Every tool in this phase runs entirely in the visitor's browser: no backend, no per-use cost, and files never leave the device. Tools are built and shipped **one at a time**: each is finished and reviewed by the owner before the next one starts.

## Goals

- The real site in Astro, matching the prototype's design: home, Eazycam product page, tools hub, one page per tool.
- Each tool lives at its own address (`/tools/<slug>/`) with its own title, description and structured data, for search engines and AI assistants.
- Working tools, built in this order, one at a time:
  - **Wave 1, light (no large downloads):** Screen + Webcam Recorder, Teleprompter, Screen Ring Light, Virtual Background Maker, Countdown & Scene Switcher, OBS Stream Overlays, Multi-angle Recorder, Overhead Hands Cam, Phone Document Camera.
  - **Wave 2, most searched (large first download, then cached):** Background Blur & Replace, Photo Background Remover, Video Compressor, Auto Subtitles, Voice Enhancer.
- Tools not yet built still have their page (preview, description, plans), marked "Coming soon", so the hub and search presence are complete from day one.

## Non-goals (this phase)

- Anything needing a server: Video Message Recorder (sharing links), Remote Podcast Recorder, AI Headshot Generator, Transcript summary, Long Video to Shorts.
- Eye Contact Fix (no good free in-browser model).
- Feeding output into Zoom/Meet as a camera. A web page cannot create a system camera. Live Name Tag and Live Captions come later as an OBS browser source / screen-share window; true "camera in Zoom" needs the Eazycam desktop app.
- Enforcing free-trial limits. Without a backend, limits can only be counted on the visitor's device. Plan badges and the plans section are shown; a `trial` helper records uses locally but does not block anything until real limits and a backend exist.
- A logo. The site uses the existing text wordmark (eazy + green cam) until the owner approves a mark.

## Anti-goals

- Uploading user media anywhere, or third-party trackers inside tools.
- Tools that look finished but silently fail: every tool must handle "no camera / permission denied / unsupported browser" with a clear message.
- Rebuilding the design: the prototype is the approved reference for layout, type scale (display 52 / title 40 / h2 36 / body 16 …), colours, light/dark, motion and responsive behaviour.

## Approaches considered

1. **Astro static site, plain TypeScript per tool (chosen by the owner).** Each page is static HTML (fast, SEO-friendly); each tool's logic is a small client script loaded only on its page. No UI framework.
2. Keep growing the single-file prototype. Fastest to demo, but everything would be rebuilt later. Rejected by the owner.
3. Astro with a UI framework (React/Svelte) for tools. More weight than these tools need; rejected as my call.

## Design

### Structure

```
src/
  data/tools.ts          single source: slug, name, category, description, status (live|soon), runs (browser|ai), pro features, FAQ
  data/site.ts           nav, footer links, SEO defaults
  layouts/Base.astro     <head> (title, description, canonical, OG, JSON-LD), nav, footer, theme, view transitions
  components/            Nav, Footer, ToolCard, ToolPreview (the prototype's preview kit), PlanBadges, Plans, Faq, Breadcrumbs, DeviceFrame
  pages/index.astro      home (story sections from the prototype)
  pages/eazycam.astro    product page
  pages/tools/index.astro          hub (search, category tabs, at-a-glance table)
  pages/tools/[slug].astro         one page per tool; live tools mount their app, soon tools show preview + plans
  tools/<slug>/app.ts    the working tool (client-side), mounted into the page
  tools/shared/          media helpers (camera/screen access, recording to file, downloads, permissions, trial helper)
public/
  stats.json             install/usage numbers (written daily by scripts/update-stats.mjs)
  frames/, img/          device frames and photos already used by the prototype
```

### Each tool page

Breadcrumbs, title, one-line description, plan badges → **the working tool** (or "Coming soon" + preview) → plans (free trial / Pro, limits "set soon") → how it works → FAQ → related tools. JSON-LD: `WebApplication` (+ `FAQPage`, `BreadcrumbList`).

### Wave 1 tools, how each works (all browser APIs, no downloads)

| Tool | Approach |
|---|---|
| Screen + Webcam Recorder | `getDisplayMedia` + `getUserMedia`, composited on a canvas (camera bubble, draggable corner), `MediaRecorder` → WebM/MP4 download. Mic + system audio mixed with Web Audio. |
| Teleprompter | Text input, adjustable speed/size/mirror, scroll by speed; optional voice-follow using the Web Speech API where available (Chrome/Edge), plain auto-scroll elsewhere. Full-screen mode. |
| Screen Ring Light | Full-screen canvas: ring/soft-panel shape, brightness and colour-temperature sliders; Wake Lock to keep the screen on. |
| Virtual Background Maker | Canvas editor: templates, colours, logo upload (local), name/role text; export PNG at 1920×1080 (Zoom/Teams/Meet presets). |
| Countdown & Scene Switcher | Scenes (Starting soon, Live, BRB, Ending) with countdown; keyboard shortcuts; a clean "output" view to capture in OBS or share. |
| OBS Stream Overlays | Editor for lower-thirds, frames, starting-soon cards; produces a URL (settings in the query string) that OBS adds as a browser source. Static, no server needed. |
| Multi-angle Recorder | Lists all cameras (`enumerateDevices`; Eazycam phones appear as cameras), records each to its own file in sync with one start/stop. |
| Overhead Hands Cam | Camera view with four draggable corners; perspective-corrects to a flat top-down view (canvas homography); record or full-screen to share. |
| Phone Document Camera | Same correction core as Overhead Cam, tuned for paper: high-contrast "scan" filter, snapshot to PNG/PDF, full-screen view for screen-sharing in a call. |

Wave 2 tools get their own short section added to this document before each is started (library choice, download size, fallbacks).

### Free trial and Pro (owner's decision: everything free for now)

Until billing exists, every tool exports full quality with no watermark for everyone. The plans section stays visible: the Pro card shows a disabled **"Pro coming soon"** button (no destination). `PlanBadges` and `Plans` render from `tools.ts`. `tools/shared/trial.ts` exposes `recordUse(slug)`, `remaining(slug)` and per-tool switches for a use limit, an export-quality cap and a watermark; all switches are off by default, so nothing is blocked or watermarked. Real limits turn on later without rebuilding tools.

### Existing site pages (builder's call)

The current root pages keep their addresses so outside links keep working: `/privacy.html`, `/terms.html`, `/contact.html`, `/faq.html`, `/success.html`, plus `app-ads.txt` and `CNAME`. Foundation step 1 moves them into Astro at the same paths (content unchanged, new layout); `app-ads.txt` and `CNAME` go to `public/` as-is.

### Analytics (builder's call)

The existing site-wide Dropplink analytics (`assets/analytics.js`) stays on all pages, as on the current site. It records page visits and button events only; no tool sends media or file contents anywhere, and tool FAQs say exactly that.

### Which tools get pages (builder's call)

All 32 tools from the approved list get a page, indexed, with real description, plans, how-it-works and FAQ. Unbuilt tools say "Coming soon"; server-only tools and Eye Contact Fix are included the same way.

### SEO and GEO

Per-page `<title>`/description/canonical, Open Graph, JSON-LD, `@astrojs/sitemap`, `robots.txt`, and an `llms.txt` describing Eazycam and each tool. Clean, readable HTML (one `h1`, semantic sections, real text in tables and FAQs).

### Live numbers

The home page reads `/stats.json` (installs from Google Play + GitHub Releases, plus the owner-set rating, monthly active users and countries) and the site's Firestore for anything not in the file, exactly as the prototype does. `scripts/update-stats.mjs` writes to `public/stats.json` instead of `prototype/files/`.

### Hosting

Cloudflare Workers static assets. `wrangler.jsonc` points `assets.directory` at `./dist`; the Cloudflare project's build command becomes `npm run build` (owner sets this in the dashboard). Preview builds per branch stay as they are.

### Quality bar per tool

- Works in current Chrome, Edge and Safari on desktop; on phones where the browser supports it (screen capture is desktop-only; the tool explains this).
- Handles: no camera, permission denied, camera in use, unsupported browser, tab hidden mid-recording.
- Keyboard accessible; respects reduced motion; works in light and dark.
- A Playwright smoke test per tool using Chrome's fake camera/mic (`--use-fake-device-for-media-stream`) and fake screen capture.

### Delivery, one tool at a time

1. Site foundation: Astro project, layout, nav/footer, home, Eazycam page, hub, tool page template (all tools "Coming soon"). Owner reviews.
2. Then each tool in the order above: build → test → push to `astro-site` → owner reviews on the preview → next tool.

## Left to the builder

Component internals, file naming within the structure above, exact recording formats per browser (WebM where MP4 isn't supported), animation details as long as they match the prototype, and test structure.

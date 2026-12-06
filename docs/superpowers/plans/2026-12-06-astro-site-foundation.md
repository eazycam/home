# Astro Site Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the approved prototype as a real Astro site: home, Eazycam page, tools hub, and a page for each of the 32 tools (all "Coming soon"), ready for the tools to be added one by one.

**Architecture:** Astro static output, no UI framework. Design tokens and component CSS ported from `prototype/index.html`; behaviour ported into small TypeScript modules loaded only where used. One data file (`src/data/tools.ts`) drives cards, the hub, the table, tool pages, sitemap and `llms.txt`.

**Tech Stack:** Astro 5, TypeScript, `@astrojs/sitemap`, Vitest (data tests), `@playwright/test` with installed Chrome (`channel: 'chrome'`) for page tests, Wrangler static assets on Cloudflare.

**Spec:** `docs/superpowers/specs/2026-12-06-eazycam-astro-site-and-tools-design.md`

## Global Constraints

- Work only on branch `astro-site`. Push to `origin/astro-site`; never to `main`.
- Visual reference is `prototype/index.html`: same type scale (display 52 / title 40 / h2 36 / h3 18 / lead 18 / body 16 / ui 15 / small 14 / micro 12; mobile display 36 / title 32 / h2 28), colours (`--green #1EA73F`), light/dark tokens, spacing (`--sec 88px`, mobile 64px), Geist + Geist Mono.
- Wordmark is text only: `eazy` + green `cam`. No logo mark, no favicon from the logo drafts.
- No user media leaves the browser. No new third-party scripts; keep only the existing Dropplink analytics (`assets/analytics.js`, `assets/dropplink.min.js`).
- Pro: card visible, button disabled, text exactly "Pro coming soon". Free-trial rows show "Limit set soon".
- Every page: one `h1`, unique `<title>` and meta description, canonical `https://eazycam.app/<path>`.
- Old URLs keep working: `/privacy.html`, `/terms.html`, `/contact.html`, `/faq.html`, `/success.html` (301 to the new pages), `/app-ads.txt` unchanged.
- `prefers-reduced-motion` disables animations; no horizontal scroll at 360–1440 px.

## Review Focus

- Visitor on a 360 px phone: no sideways scroll on any page; menu button opens/closes; device scenes scale to fit. (Task 2, Task 5 tests)
- `stats.json` or Firestore unreachable: numbers band stays hidden, no zeros, no console error. (Task 5 test)
- Direct visit to an old URL such as `/privacy.html`: lands on the new privacy page. (Task 8 test)
- Visitor with JavaScript off: home, hub and tool pages still show text content, cards and FAQ (only motion/interactivity missing). (Task 7 test)
- Dark mode toggled then navigating to another page: theme persists. (Task 2 test)

---

### Task 1: Scaffold Astro and move assets

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/pages/index.astro` (placeholder), `playwright.config.ts`, `vitest.config.ts`
- Create: `public/` with `frames/` (4 device-frame PNGs), `img/` (photos from `prototype/files/img-px-*`), `stats.json`, `app-ads.txt`, `CNAME`, `assets/analytics.js`, `assets/dropplink.min.js`
- Modify: `wrangler.jsonc` (`assets.directory` → `"./dist"`), `.assetsignore` (delete; no longer needed), `.gitignore` (+ `node_modules`, `dist`, `.astro`, `test-results`)
- Modify: `scripts/update-stats.mjs` (`OUT` → `../public/stats.json`), `.github/workflows/stats.yml` (paths → `public/stats.json`)
- Test: `tests/build.spec.ts`

**Interfaces:**
- Produces: `npm run build` → `dist/`; `npm run test` (Vitest); `npm run e2e` (Playwright against `astro preview` on port 4321).

- [ ] **Step 1: Write the failing test** `tests/build.spec.ts` → `test('home responds', …)`: `GET /` returns 200; `GET /stats.json` returns JSON with numeric `total`; `GET /app-ads.txt` returns 200.
- [ ] **Step 2: Run** `npm run e2e` → FAIL (no project yet).
- [ ] **Step 3: Scaffold**: `astro.config.mjs` with `site: 'https://eazycam.app'`, `trailingSlash: 'always'`, `integrations: [sitemap()]`; Playwright `webServer: { command: 'npm run build && npx astro preview --port 4321', port: 4321 }`, `use: { channel: 'chrome' }`; copy assets listed above.
- [ ] **Step 4: Run** `npm run build && npm run e2e` → PASS. Run `node scripts/update-stats.mjs` → writes `public/stats.json`.
- [ ] **Step 5: Commit** `chore: scaffold Astro site and move assets`.

### Task 2: Design system, layout, nav and footer

**Files:**
- Create: `src/styles/tokens.css` (root + light/dark tokens), `src/styles/base.css` (reset, type classes, buttons, layout, reveal, responsive rules)
- Create: `src/layouts/Base.astro`, `src/components/Nav.astro`, `src/components/Footer.astro`, `src/scripts/site.ts`
- Create: `src/data/site.ts`
- Test: `tests/layout.spec.ts`

**Interfaces:**
- Produces: `Base.astro` props `{ title: string; description: string; path: string; jsonLd?: object[] }`; `site.ts` exports `NAV: {label,href}[]` (Eazycam `/eazycam/`, Tools `/tools/`, How it works `/#setup`, Help `/faq/`) and `FOOTER: {heading, links:{label,href}[]}[]`.
- Produces: `site.ts` client module: theme toggle (persists `localStorage['theme']`, falls back to system), mobile menu (`#menuBtn`, `.nav.open`, Esc/link closes), reveal-on-scroll (`.reveal` → `.in`). Astro `<ClientRouter />` for slide page transitions (keyframes from prototype).

- [ ] **Step 1: Write failing tests**: `nav shows wordmark and links` (desktop 1440: 4 links visible, wordmark text `eazycam`, `cam` coloured `rgb(30, 167, 63)`); `menu works on phone` (390: links hidden, click `#menuBtn` → `aria-expanded="true"` and links visible, Esc → closed); `theme persists` (toggle → `html[data-theme=dark]`, navigate to `/tools/` → still dark); `no horizontal scroll` (360 and 1440: `scrollWidth === clientWidth`).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** by porting the prototype's token, nav, footer, button and responsive CSS; footer wordmark style `.foot a.wordmark { font-size: 20px; color: var(--text) }`.
- [ ] **Step 4: Run** `npm run e2e -- layout` → PASS.
- [ ] **Step 5: Commit** `feat: base layout, nav, footer, theme and mobile menu`.

### Task 3: Tools data

**Files:**
- Create: `src/data/tools.ts`
- Test: `src/data/tools.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Cat = 'record' | 'look' | 'edit' | 'grow' | 'live';
  export interface Tool { slug: string; name: string; cat: Cat; desc: string; runs: 'browser' | 'ai'; status: 'live' | 'soon'; fresh?: boolean; pop?: number; who?: string; gets: string; faq: { q: string; a: string }[] }
  export const CATS: Record<Cat, { name: string; blurb: string }>;
  export const TOOLS: Tool[];            // 32, order as in the prototype
  export const toolBySlug: (slug: string) => Tool | undefined;
  export const related: (t: Tool, n?: number) => Tool[];   // same cat, excluding t
  ```
  Names, descriptions, categories, `ai`/`fresh`/`pop` flags and photo ids (`who`) copied from the prototype's `TOOLS` and `WHO`. All `status: 'soon'` for now.

- [ ] **Step 1: Write failing tests**: 32 tools; slugs unique and match `/^[a-z0-9-]+$/`; every `cat` in `CATS`; exactly 5 tools with `runs: 'ai'` (`video-message`, `podcast-recorder`, `ai-headshot`, `transcript-summary`, `shorts-clipper`); every tool has ≥ 2 FAQ entries; `related(t)` never contains `t`.
- [ ] **Step 2: Run** `npm run test` → FAIL.
- [ ] **Step 3: Implement** `tools.ts`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: tools data`.

### Task 4: Tool previews, cards and plan badges

**Files:**
- Create: `src/lib/previews.ts` (the prototype's preview kit: `win`, `img`, `cut`, `fl`, `wave`, `frame`, and one function per slug), `src/components/ToolPreview.astro`, `src/components/ToolCard.astro`, `src/components/PlanBadges.astro`, `src/styles/tools.css`, `src/scripts/fit.ts`
- Test: `tests/cards.spec.ts`

**Interfaces:**
- Consumes: `Tool`, `TOOLS` (Task 3).
- Produces: `previewHtml(t: Tool): string`; `<ToolPreview tool={t} />` (440×264 design box scaled by `fit.ts`); `<ToolCard tool={t} />` links to `/tools/${t.slug}/`; `<PlanBadges />`. `fit.ts` exports `fitAll()` and `scaleFit()` (same behaviour as the prototype: inner width, margin give-back).
- Image paths: `/img/px-<id>.jpg`, cut-outs `/img/px-<id>-cut.png`, frames `/frames/<name>.png`.

- [ ] **Step 1: Write failing test** (rendered on a temporary `/tools/` stub): 32 `.tcard` elements; each has a `.pv` and the text "Free trial" and "Pro" on one line (`.pl` height 20px); zero images with `naturalWidth === 0`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**, porting markup and CSS verbatim from the prototype.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: tool previews, cards and plan badges`.

### Task 5: Home page

**Files:**
- Modify: `src/pages/index.astro`
- Create: `src/components/home/` (`Hero.astro`, `Numbers.astro`, `Problem.astro`, `Setup.astro`, `Reliability.astro`, `Moments.astro`, `ToolsTeaser.astro`, `Download.astro`, `HomeFaq.astro`), `src/components/DeviceFrame.astro`, `src/scripts/home/` (`stage.ts`, `numbers.ts`, `compare.ts`, `setup.ts`, `moments.ts`)
- Test: `tests/home.spec.ts`

**Interfaces:**
- Consumes: `TOOLS`, `ToolCard`, `fit.ts`.
- Produces: `numbers.ts` reads `/stats.json` then Firestore REST (`stats/counters`, same URL and key as the prototype); stats file wins; values may be strings like `"500+"`.

- [ ] **Step 1: Write failing tests**: `numbers show live data` (band visible, first value `4,447` once counted, label "installs"); `numbers hidden when data fails` (route `/stats.json` and the Firestore URL to 500 → band `hidden`, no page errors); `compare drags` (mouse drag from 50% to 20% → `--x` ≈ 20%); `compare lets the page scroll on touch` (390 touch emulation, vertical swipe changes `scrollY`); `moments wait until visible` (active item index 0 after 6 s at top; advances after scrolled into view); `hero scene fits 360` (no horizontal scroll).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** by porting each prototype section and its script.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: home page`.

### Task 6: Eazycam product page

**Files:**
- Create: `src/pages/eazycam.astro`, `src/components/product/` (`ProductHero.astro`, `Specs.astro`, `Chapter.astro`, `Compare.astro`)
- Test: `tests/product.spec.ts`

- [ ] **Step 1: Write failing tests**: h1 "Use your phone as a webcam for your PC."; USB scene shows "USB · 3 ms" on both screens; JSON-LD contains `"@type":"SoftwareApplication"`; no horizontal scroll at 360.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** from the prototype's product page.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: Eazycam product page`.

### Task 7: Tools hub and tool page template

**Files:**
- Create: `src/pages/tools/index.astro`, `src/pages/tools/[slug].astro`, `src/components/Plans.astro`, `src/components/Faq.astro`, `src/components/Breadcrumbs.astro`, `src/scripts/hub.ts`
- Create: `src/tools/shared/trial.ts`
- Test: `tests/tools.spec.ts`, `src/tools/shared/trial.test.ts`

**Interfaces:**
- Consumes: `TOOLS`, `toolBySlug`, `related`, `ToolCard`, `ToolPreview`, `PlanBadges`.
- Produces: `[slug].astro` renders a `<div id="tool-app" data-slug>` slot: when `status === 'live'` it imports `src/tools/<slug>/app.ts` and calls `mount(el: HTMLElement): void`; when `'soon'` it shows the preview and a "Coming soon" note. Every later tool plan only adds `src/tools/<slug>/app.ts` and flips `status`.
- Produces: `trial.ts`: `recordUse(slug: string): void`, `remaining(slug: string): number` (returns `Infinity` when no limit), `LIMITS: Record<string, { uses?: number; maxHeight?: number; watermark?: boolean }>` (empty).

- [ ] **Step 1: Write failing tests**: hub lists 32 cards grouped in 5 sections; search "teleprompter" leaves 1 visible card; `/tools/teleprompter/` has one h1 "Teleprompter", JSON-LD `WebApplication` + `FAQPage` + `BreadcrumbList`, "Coming soon" note, Pro button `disabled` with text "Pro coming soon", 3 related cards; with JavaScript disabled `/tools/` still shows 32 cards; `trial.test.ts`: `remaining('x') === Infinity` and `recordUse` never throws without `localStorage`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: tools hub and tool page template`.

### Task 8: Legacy pages and redirects

**Files:**
- Create: `src/pages/privacy.astro`, `terms.astro`, `contact.astro`, `faq.astro`, `success.astro` (content copied from the root `*.html`, in `Base.astro`); `public/_redirects` with `/privacy.html /privacy/ 301` (and the same for terms, contact, faq, success)
- Delete: root `index.html`, `privacy.html`, `terms.html`, `contact.html`, `faq.html`, `success.html`, `navbar.html`, `footer.html`, `assets/styles.css`, `assets/components.js` (after content is moved)
- Test: `tests/legacy.spec.ts`

- [ ] **Step 1: Write failing tests**: each new page returns 200 with its h1; contact form keeps its Web3Forms `action` and access key; `astro preview` cannot run `_redirects`, so assert the file contains all five rules.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: move legacy pages into the new site`.

### Task 9: SEO files and final check

**Files:**
- Create: `src/pages/llms.txt.ts` (lists Eazycam and every tool with URL and one line, from `TOOLS`), `public/robots.txt` (allow all, sitemap URL)
- Test: `tests/seo.spec.ts`

- [ ] **Step 1: Write failing tests**: `/llms.txt` contains 32 tool URLs; `/robots.txt` references `https://eazycam.app/sitemap-index.xml`; `/sitemap-index.xml` exists; every built page has a unique `<title>`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npm run test && npm run e2e` → all PASS.
- [ ] **Step 5: Commit and push** `feat: SEO files` → `git push -u origin astro-site`. Owner sets the Cloudflare build command to `npm run build` and reviews the preview.

---

## After the foundation: one tool at a time

Each tool gets its own short plan (`docs/superpowers/plans/2026-12-06-tool-<slug>.md`) written when the previous tool is approved: create `src/tools/<slug>/app.ts` exporting `mount(el)`, its tests (Playwright with `--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`, `--auto-select-desktop-capture-source=Entire screen`), flip `status: 'live'`, push, owner reviews. Order: Screen + Webcam Recorder, Teleprompter, Screen Ring Light, Virtual Background Maker, Countdown & Scene Switcher, OBS Stream Overlays, Multi-angle Recorder, Overhead Hands Cam, Phone Document Camera; then Background Blur & Replace, Photo Background Remover, Video Compressor, Auto Subtitles, Voice Enhancer.

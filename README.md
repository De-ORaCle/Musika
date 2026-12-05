# Musika — Interactive Musical End-of-Year Review Template

> **"Every chapter of your year has a soundtrack."**

**Musika** is an interactive, section-by-section musical **Year in Wrapped** web template built around a personal end-of-year review. It combines **editorial serif typography** (*Instrument Serif*) with **playful color palettes**, **floating interactive props**, a **forced full-screen (`100dvw × 100dvh`) stage**, and a **Persistent Floating Vinyl Disc** in the bottom-right corner of every section.

---

## 📚 Project Documentation

1. **[Project Brief, Goals & Audio Architecture](./docs/PROJECT_BRIEF.md)** — Vision, core pillars, audio engine strategy, and default track lineup.
2. **[Step-by-Step Section Guide](./docs/SECTION_BY_SECTION_GUIDE.md)** — Aesthetic direction, color palettes, floating props, and interactive choreography for every section.

---

## ✨ Key Features

- **Forced Section-by-Section Stage (`100dvw × 100dvh`):**
  - Navigate via **On-Click Controls** (`Prev ↑` / `Next Track ↓`), **Top Tracklist Rail**, **Mouse Wheel / Trackpad Gesture**, **Vertical Touch Swipe** on mobile, or **Keyboard Arrows (`↑`/`↓`)**.
  - Every section fits cleanly inside the viewport on mobile and desktop.
- **Persistent Bottom-Right Floating Vinyl Disc:**
  - Spins when music is playing, emits floating musical notes, displays a live circular progress ring, and flashes a `"NOW SPINNING"` toast when transitioning between chapters.
  - Clicking the disc pops open the **Record Sleeve Card** showing official cover art, a 16-bar live equalizer, why the song was chosen for that section, lyric quote, scrub bar, and audio engine switcher.
- **All-in-One Dual Audio Engine:**
  - **⚡ Free Stream (Default):** Automatically fetches official 30-second previews and album art via the free iTunes Search API with smooth section-to-section crossfading and Web Audio equalizer visualization.
  - **▶ Full YT Track:** Streams full-length tracks in the background via the YouTube IFrame Player API.
  - **📂 Local MP3:** Load or attach any local `.mp3` / `.wav` file directly from the Floating Disc drawer or via `js/config.js`.
- **8 Default Interactive Chapters + Custom Section Studio:**
  1. **Introduction** — *"Youth"* by Glass Animals (Interactive Turntable & "Drop the Needle" CTA)
  2. **Year in Goals** — *"The View Between Villages"* by Noah Kahan (Filterable milestone bento cards & progress meters)
  3. **Year in Music** — *"Cautionary Tales"* by Jon Bellion (Interactive Top 5 Vinyl Crate where clicking any record spins its preview)
  4. **Year in Learning** — *"days on end"* by brenn! (Switchable decks: *Skills Unlocked*, *Mind-Altering Reads*, *Life Lessons*)
  5. **Projects** — *"My Way"* by Frank Sinatra (Spotlight Theater Showcase with interactive project switcher)
  6. **Year in Impact** — *"The Boy Who Played the Harp"* by Dave (Impact counters & tilted Kind Words polaroids)
  7. **Fun** — *"Location"* by Dave ft. Burna Boy (**Dual-lane Flowing Gallery with Just Notes on It** — pause on hover, toggle stream, or pin a new note live!)
  8. **Year in Pictures** — *"Photograph"* by Ed Sheeran (**35mm Contact Sheet & Polaroid Darkroom** — interactive filmstrip thumbnails, shutter flash viewfinder, and live **"+ Add Photo"** uploader)
  9. **Year in Summary** — *"Stupid Deep"* by Jon Bellion (Editorial Closing Letter + Official Side A/B LP Back-Cover Tracklist + **Full-Page Studio Editor**)

---

## 🚀 Local Development & Cloudflare Pages + D1 Deployment

### 1. Local Development
Run the full-stack local development server (serves static assets + `/api/*` endpoints):

```bash
npm run dev
# Opens at http://localhost:8080
```

Or run locally against Cloudflare Pages Functions + D1 with Wrangler:

```bash
npm run cf:dev
```

### 2. Deploying via GitHub → Cloudflare Pages (with D1)
This repository is pre-configured for **Cloudflare Pages + Pages Functions + Cloudflare D1**:
- **Pages Functions Router:** `functions/api/[[path]].js` mounts all `/api/*` routes (`signup`, `login`, `logout`, `me`, `reviews/:username`, `youtube-search`) onto `src/worker.js`.
- **Edge Security Middleware:** `functions/_middleware.js` blocks public HTTP access to internal repository files (`/docs/*`, `/src/*`, `/migrations/*`, `/server.js`, `/wrangler.jsonc`, `/package.json`) and attaches security headers (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **Wrangler Config:** Copy `wrangler.example.jsonc` to `wrangler.jsonc` (gitignored), add your own D1 `database_id` for binding `DB`, and run `npm run d1:migrate:remote` to apply `migrations/0001_init.sql`.
- **Build Settings on Cloudflare Pages:**
  - **Production branch:** `main`
  - **Build command:** *(leave empty — zero-build static + `functions/`)*
  - **Build output directory:** `.` (or `/`)
  - **D1 Database Binding:** `DB` → your provisioned Cloudflare D1 database

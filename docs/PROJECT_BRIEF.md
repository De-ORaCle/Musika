# Musika — End-of-Year Interactive Review Template

> **"Every chapter of your year has a soundtrack."**
> Musika is an interactive, section-by-section musical "Year in Wrapped" template built around a personal end-of-year review, combining **editorial elegance** with **playful kinetic energy**.

---

## 1. Project Aim & Vision

**Musika** transforms the traditional text-heavy annual review into an immersive, theatrical audio-visual journey. Inspired by Spotify Wrapped, Apple Music Replay, and award-winning creative portfolios, each aspect of the year lives inside its own full-viewport stage (`100dvw × 100dvh`) paired with a signature song that sets the emotional tone of that chapter.

 While designed first as a **personal end-of-year review**, Musika is architected as a **reusable, data-driven template** where anyone can edit a single configuration file (or use an in-app Section Builder) to add, remove, or customize sections, songs, colors, and memories.

---

## 2. Core Pillars & Goals

| Pillar | Description |
| :--- | :--- |
| **1. Forced Section-by-Section Stage** | No free-scrolling clutter. Navigation occurs strictly one full screen at a time via **click-to-advance controls**, **mouse wheel / trackpad gesture debouncing**, **touch swipe (up/down/left/right)**, or **keyboard arrows / spacebar**. Every section fits strictly inside `100dvw × 100dvh` on both mobile and desktop. |
| **2. Elegant Typography × Playful World** | High-contrast editorial serifs (e.g., *Instrument Serif*, *Playfair Display*, or *Fraunces*) paired with clean geometric sans (*Plus Jakarta Sans* / *Syne*) and mono accents (*JetBrains Mono*). Combined with vibrant, chapter-specific color palettes and floating interactive stickers/shapes. |
| **3. Persistent Floating Vinyl Disc** | Anchored at the bottom-right of every section. Spins smoothly when audio is active, pulses with micro-equalizer bars, and opens a sleek glassmorphic popover card on click showing **Now Playing**, cover art, lyric snippet / why this song fits the section, progress ring, and mute/play/preview controls. |
| **4. Audio Crossfading & Free Playback** | Seamless section-to-section audio transitions (fade-out old track, vinyl scratch/whoosh micro-SFX, fade-in new track) using zero-cost, reliable playback methods. |
| **5. Extensible Template Architecture** | Users can add custom sections beyond the default 8 chapters via a clean configuration schema (`musika.config.js`) or interactive "Add Section" drawer. |

---

## 3. How to Handle Music (Free & Zero-Friction Options)

Playing commercial songs like *"Youth" by Glass Animals*, *"The View Between Villages" by Noah Kahan*, and *"My Way" by Frank Sinatra* for free on the web involves choosing between four practical approaches.

### Option A: Hybrid iTunes / Deezer 30-Second Preview API + Local MP3 Override (Recommended)
- **How it works:** We automatically fetch high-quality **30-second official audio previews** and official album artwork dynamically via the **iTunes Search API** (100% free, no API key or user login required, CORS-friendly) while also supporting local `.mp3` / `.ogg` files placed in `/public/audio/` for full-length tracks.
- **Pros:**
  - Works out-of-the-box immediately with **zero setup** and **zero cost**.
  - Supports true HTML5 `<audio>` & Web Audio API features: **real-time audio visualizer bars**, smooth **volume crossfading** between sections, and automatic **looping**.
  - Any user cloning the template can simply type a song name (e.g., `"Youth Glass Animals"`) and the template resolves the audio stream + album cover automatically, or drop an `.mp3` file in `/audio` for full songs.

### Option B: Local / Self-Hosted Audio Files (`/audio/*.mp3`)
- **How it works:** You drop your `.mp3` files into the project's `assets/audio/` folder (or host them on a free CDN like Cloudinary / GitHub Releases / Cloudflare R2).
- **Pros:** Full-length songs, complete Web Audio API frequency visualization, instant offline playback, full crossfade control.
- **Cons:** Visitors downloading the repo need the audio files included.

### Option C: Hidden YouTube IFrame API Controller
- **How it works:** Uses the official YouTube IFrame Player API invisibly behind the custom Floating Vinyl Disc UI.
- **Pros:** Plays the full song for free directly from YouTube video IDs.
- **Cons:** Mobile browsers (especially iOS Safari) often block background YouTube iframe playback unless the iframe itself is tapped, and ad-blockers or regional copyright blocks on Vevo videos can sometimes interrupt playback.

### Option D: Spotify / Apple Music Embed inside the Floating Disc Drawer
- **How it works:** Clicking the floating disc reveals an official Spotify mini-embed alongside the track metadata.
- **Pros:** Official streaming widgets.
- **Cons:** Cannot auto-crossfade when swiping between sections without manual clicks inside the iframe.

> **Recommendation:** Implement **Option A (Hybrid Local MP3 + Automatic iTunes Free Stream Preview Fallback)**. That way, full `.mp3` files play whenever provided, and any song title works automatically with real Web Audio visualizers and crossfading right now with zero friction.

---

## 4. Default Sections & Soundtrack Lineup

Users can add, reorder, or customize sections freely. The default 8-chapter personal review lineup is:

| # | Section Title | Assigned Track | Artist | Vibe / Color Palette |
| :- | :--- | :--- | :--- | :--- |
| **01** | **Introduction** | *Youth* | Glass Animals | Warm nostalgia, tangerine sunset, electric cobalt & cream |
| **02** | **Year in Goals** | *The View Between Villages* | Noah Kahan | Pine emerald, misty gold, terracotta horizon, reflective triumph |
| **03** | **Year in Music** | *Cautionary Tales* | Jon Bellion | Neon magenta, vinyl obsidian, acid lime, kinetic soundwaves |
| **04** | **Year in Learning** | *days on end* | brenn! | Royal indigo, cyber mint, warm parchment, curiosity sparks |
| **05** | **Projects** | *My Way* | Frank Sinatra | Brass gold, midnight velvet, crimson spotlight, bold craftsmanship |
| **06** | **Year in Impact** | *The Boy Who Played the Harp* | Dave | Coral sunrise, ocean teal, warm ivory, expanding ripples |
| **07** | **Fun** | *Location* | Dave ft. Burna Boy | Bubblegum pink, sunny yellow, sky cyan — flowing note gallery |
| **08** | **Year in Pictures** | *Photograph* | Ed Sheeran | Warm darkroom terracotta, Kodak amber, Polaroid ivory |
| **09** | **Year in Summary** | *Stupid Deep* | Jon Bellion | Holographic iridescent gradient, celebratory confetti & receipt |

---

## 5. Design System & Aesthetic Direction

### Typography
- **Display / Headings:** *Instrument Serif* or *Fraunces* (variable optical size, expressive italics for emotional punch).
- **Body / UI:** *Plus Jakarta Sans* or *Syne* (clean, modern, highly legible on mobile & desktop).
- **Numbers / Timestamps / Track Metadata:** *Space Mono* or *JetBrains Mono* (gives that authentic vinyl sleeve / ticket stub feel).

### Playful Floating Elements ("Floating Stuffs")
Each section contains 4–7 layer-aware floating ambient props that react subtly to cursor movement (desktop) or device tilt / touch drag (mobile):
- Vinyl records, musical eighth-notes, sparkles, cassette tapes, ticket stubs, doodles, and section-specific 3D-styled SVG stickers.
- Clicking or flicking a floating prop triggers a playful micro-interaction (spin burst, sticker peel, or confetti pop).

### Viewport & Layout Constraint (`100dvw × 100dvh`)
- `overflow: hidden` on the root viewport container.
- Dynamic CSS Grid / Flexbox layout per section using fluid `clamp()` typography and responsive container queries so content never overflows or requires internal scrolling—unless a specific component (like the horizontal flowing Fun gallery or a modal card) uses an intentional gesture track.

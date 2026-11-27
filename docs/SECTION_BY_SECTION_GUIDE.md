# Musika — Step-by-Step Section Architecture & Interactive Guide

This document details the visual design, layout, animations, floating elements, and interactive mechanics of every component and section in **Musika**.

---

## Phase 0: Global Shell & Core Engine

Before individual sections render, the **Musika Stage Engine** provides the shared frame and mechanics across all viewports.

### 0.1 Forced-Scroll Stage Manager
- **Viewport Lock:** Every section is an absolute/fixed slide occupying `100dvw` width by `100dvh` height (`height: 100dvh; max-height: 100dvh; overflow: hidden`).
- **Navigation Triggers:**
  - **On-Click Controls:** Sleek floating navigation pill (`Prev ↑` / `Next ↓`) + interactive left-edge or top-edge **Vinyl Tracklist Progress Bar** (shows `01` through `08+`, clicking any dot jumps to that chapter).
  - **Wheel / Trackpad Gesture:** Wheel events are accumulated with a threshold and `850ms` cooldown lock so a single scroll gesture transitions cleanly to the next section without skipping two sections.
  - **Touch Swipe:** Vertical swipe (up/down) transitions between sections on mobile, while horizontal drags inside carousels/galleries (like the *Fun* section) are isolated cleanly.
  - **Keyboard:** `ArrowDown` / `PageDown` / `Space` advances; `ArrowUp` / `PageUp` goes back; `M` toggles mute; `D` opens the Floating Disc card.
- **Section Transition Choreography:**
  - Morphing background color canvas (`cubic-bezier(0.22, 1, 0.36, 1)`).
  - Staggered exit of outgoing floating elements and spring entrance of incoming typography & props.

### 0.2 The Floating Vinyl Disc (Bottom-Right Anchor)
Present in **every section** at `bottom: clamp(1rem, 3vw, 2rem); right: clamp(1rem, 3vw, 2rem)`.
- **Collapsed State:**
  - A tactile spinning vinyl record (`64px` on mobile, `76px` on desktop) with the current song's album art on the center label, realistic vinyl grooves, a circular progress ring around the rim, and floating mini musical notes rising from it when playing.
  - A subtle pulsing badge on section change briefly flashes the new track title for 2.5 seconds before tucking back into the disc.
- **Expanded State (On Click):**
  - Expands with a spring animation into a playful **"Now Spinning" Record Sleeve Card**:
    - Spinning vinyl sliding halfway out of a custom-colored album sleeve.
    - **Song Title & Artist** (e.g., *"Youth" — Glass Animals*).
    - **Section Connection Note:** A short personal caption explaining *why* this song defines this chapter of the year.
    - **Live Equalizer Visualizer:** 16 reactive frequency bars powered by the Web Audio API.
    - **Controls:** Play/Pause, Scrub bar, Volume slider, Mute toggle, and a button to drop/test a custom audio file.

---

## Section 01: Introduction
- **Track:** *"Youth"* — Glass Animals
- **Emotional Tone:** Nostalgic, cinematic opening credits, warm golden-hour energy.
- **Color Palette:** Sunset Tangerine (`#FF6B35`), Warm Cream (`#FFF8EE`), Deep Vinyl Charcoal (`#18151C`), Electric Cobalt accents (`#2E5BFF`).
- **Floating Props:** Drifting glass orbs, retro concert ticket stub (`ADMIT ONE: 2026`), spinning star bursts, floating waveform ribbons.
- **Interactive Experience:**
  1. **"Drop the Needle" Entry Gate:** To satisfy browser autoplay policies in a magical way, the user is greeted with an interactive turntable needle or a playful *"Press Play on My Year"* button. Dragging the tonearm or clicking "Drop Needle" starts *"Youth"* by Glass Animals with a warm vinyl crackle and launches the kinetic hero typography.
  2. **Kinetic Hero Typography:** Large editorial serif headline (*"A Year in Full Volume"*) with an interactive hover/touch spotlight effect and a quick personal bio pill (Name, Year, 3-word vibe summary).
  3. **Interactive Mood Dial:** Visitors can flick floating year stickers around the screen before clicking **"Next Track ↓"** to enter Section 02.

---

## Section 02: Year in Goals
- **Track:** *"The View Between Villages"* — Noah Kahan
- **Emotional Tone:** Journey, distance traveled, bittersweet growth, milestones crossed.
- **Color Palette:** Alpine Emerald (`#1B4332`), Golden Hour Amber (`#F4A261`), Misty Sage (`#E9F5EC`), Charcoal Ink (`#121A16`).
- **Floating Props:** Floating compass rose, milestone road signs, paper airplanes, hand-drawn checkmark badges, mountain silhouettes.
- **Interactive Experience:**
  1. **"The Road Between Villages" Interactive Milestone Map:** Instead of a boring bulleted checklist, goals are presented along an interactive winding scenic path or deck of **Milestone Postcards** that fit within the single screen.
  2. **Goal Filter Tabs:** Instant toggle pills inside the viewport: *All Goals*, *Crushed It*, *In Progress*, *Plot Twists (Pivots)*.
  3. **Card Flip / Progress Meter:** Clicking a goal card flips it to reveal the story behind the goal, completion percentage ring, and the month it happened.

---

## Section 03: Year in Music
- **Track:** *"Cautionary Tales"* — Jon Bellion
- **Emotional Tone:** Pure sonic joy, rhythm, concert nights, late-night headphones.
- **Color Palette:** Acid Lime (`#CCFF00`), Deep Obsidian (`#0F0F14`), Electric Magenta (`#FF2A85`), Lavender Mist (`#F3E8FF`).
- **Floating Props:** Mini cassette tapes, headphone icons, treble clefs, bouncing equalizer pills.
- **Interactive Experience:**
  1. **Interactive Vinyl Crate Browser:** A 3D-tilted horizontal stack of the year's **Top 5 Songs / Albums** and **Top Artists**. Hovering or tapping pulls the record sleeve up from the crate.
  2. **Listening Stats Ticker:** Playful wrapped-style counters (*Minutes Listened*, *Top Genre*, *Most Replayed 2AM Track*) that count up on section entry.
  3. **Instant Snippet Preview:** Clicking any of the Top 5 mini-records in the crate temporarily previews that track on the turntable!

---

## Section 04: Year in Learning
- **Track:** *"days on end"* — brenn!
- **Emotional Tone:** Curiosity, "aha!" moments, books read, skills unlocked, rabbit holes explored.
- **Color Palette:** Deep Cosmic Indigo (`#1E1B4B`), Cyber Mint (`#5EEAD4`), Warm Parchment (`#FEFCE8`), Vivid Violet (`#7C3AED`).
- **Floating Props:** Floating lightbulbs, open book pages, keycaps, constellation nodes, quote bubbles.
- **Interactive Experience:**
  1. **Interactive Skill & Curiosity Constellation (or Bento Flashcards):** Divided into three switchable mini-decks within the viewport:
     - **Books & Articles That Changed My Mind**
     - **Hard & Soft Skills Unlocked**
     - **Biggest Life Lessons**
  2. **Interactive "Mind Spark" Cards:** Clicking a card reveals the #1 takeaway quote or rating.

---

## Section 05: Projects
- **Track:** *"My Way"* — Frank Sinatra
- **Emotional Tone:** Pride, craftsmanship, bold execution, building things that matter, doing it on your own terms.
- **Color Palette:** Velvet Midnight (`#111318`), Spotlight Gold (`#E5A93C`), Sinatra Crimson (`#C81D25`), Crisp Ivory (`#FAF6F0`).
- **Floating Props:** Vintage microphone silhouette, blueprint gears, code brackets / paintbrush icons, golden stars, theater marquee bulbs.
- **Interactive Experience:**
  1. **"Main Stage" Project Showcase Carousel:** Displays featured projects as **Theater Marquee / Vinyl Gatefold Showcases**.
  2. **Interactive Preview Stage:** A split-screen or card-stack stage inside the viewport showing:
     - Project Title, Role & Status badge (*Shipped*, *Open Source*, *Experiment*)
     - Interactive visual preview mockup with hover tilt
     - Tech/craft tags & live action buttons (*View Live*, *The Story*).
  3. Switching between projects triggers a satisfying mechanical slide click.

---

## Section 06: Year in Impact
- **Track:** *"The Boy Who Played the Harp"* — Dave
- **Emotional Tone:** Community, people helped, mentorship, reach, gratitude, meaningful ripples.
- **Color Palette:** Deep Ocean Teal (`#0D3B4C`), Warm Coral (`#FF6F59`), Seafoam Cream (`#F0FAF8`), Sunlit Gold (`#FFD166`).
- **Floating Props:** Expanding water ripple rings, heart badges, speech bubbles, paper boats.
- **Interactive Experience:**
  1. **Interactive Ripple Pond:** Clicking anywhere (or tapping impact nodes) sends concentric visual ripples across the section background.
  2. **Impact Metrics & Kind Words Wall:** Combines bold animated impact counters (e.g., *Communities Built*, *Talks/Articles*, *People Mentored/Collaborated With*) with floating **Gratitude & Testimonial Polaroids** that wiggle when hovered.

---

## Section 07: Fun (The Flowing Note Gallery)
- **Track:** *"Location"* — Dave ft. Burna Boy (`startSec: 20`)
- **Emotional Tone:** Pure candid joy, inside jokes, chaotic good memories, late nights, random side quests.
- **Color Palette:** Playful Pastel Pop — Sunny Butter (`#FFF3B0`), Bubblegum Pink (`#FF70A6`), Sky Cyan (`#70D6FF`), Mint (`#A3F7B5`).
- **Floating Props:** Smiley stickers, camera shutters, tape strips, doodle arrows, confetti dots.
- **Interactive Experience ("Flowing Gallery with Just Notes on It"):**
  1. **Dual-Stream Marquee & Draggable Note Board:** A continuously flowing horizontal/diagonal river of memory cards, candid frames, and sticky notes that fits cleanly within the `100dvh` screen.
  2. **Handwritten Note Aesthetics:** Each item in the flowing gallery features pinned washi-tape corners, polaroid frames, or crumpled note cards with short candid notes (date, location doodle, and the funny/sweet note).
  3. **Interactive Controls:**
     - Hovering or touching a flowing card **pauses the stream** and pops the note forward with a 3D tilt.
     - Users can **drag/scrub** the flowing gallery left/right at their own speed or toggle a **"Shuffle / Scatter"** view, plus an **"Add a Memory Note"** button to pin a new note right onto the flowing stream!

---

## Section 08: Year in Pictures (35mm Contact Sheet & Polaroid Darkroom)
- **Track:** *"Photograph"* — Ed Sheeran (`startSec: 70`)
- **Emotional Tone:** Visual nostalgia, warm Kodak golden-hour memories, tactile physical snapshots.
- **Color Palette:** Darkroom Espresso (`#171210`), Kodak Terracotta (`#FF7B54`), Warm Amber (`#FFB26B`), Polaroid Ivory (`#FFFDF9`).
- **Floating Props:** 35mm camera (`📷 35MM FILM`), film roll (`🎞️ ISO 400`), framed polaroid (`🖼️ POLAROID`), golden hour sun (`🌅 GOLDEN HR`).
- **Interactive Experience:**
  1. **Interactive Polaroid Darkroom Viewfinder:** Displays the active photo inside a tilted Polaroid card with EXIF film stamp, orange date burn, location tag, and personal story caption, complete with a camera shutter flash micro-animation on switch.
  2. **35mm Perforated Contact Sheet Grid:** A sprocket-bordered filmstrip contact sheet where clicking any thumbnail frame develops it onto the main Polaroid stage.
  3. **Live "+ Add Photo" Darkroom Modal:** Visitors or template owners can upload a local image file or paste an image URL with a caption, date, and location to develop a new snapshot directly onto the filmstrip.

---

## Section 09: Year in Summary (+ Custom Section Builder)
- **Track:** Configurable Finale (Default suggestion: *"Good Life"* or reprise of *"Youth"*)
- **Emotional Tone:** Grand finale, curtain call, celebration, looking ahead to next year.
- **Color Palette:** Iridescent Prism dark/light contrast with celebratory gold, violet, and coral gradients.
- **Floating Props:** Confetti bursts, vinyl trophy, sparkle stars, next-year countdown ticket.
- **Interactive Experience:**
  1. **"My Year Receipt / Wrapped Summary Card":** An interactive, downloadable/shareable summary card showing all chapters, the full 8-track soundtrack list, top highlights, and next year's mantra.
  2. **"Replay From Top" & "+ Add Custom Section" Drawer:**
     - Because the requirement states *"The users can add theirs"*, Musika includes a built-in **"+ Customize / Add Section" studio modal** right in the interface (persisted in `localStorage` and exportable as JSON/JS config).
     - Any user can click **"+ Add Section"** to create a new chapter (e.g., *"Year in Travel"*, *"Year in Fitness"*, *"Year in Books"*), pick a color theme, choose a layout style (Cards, Flowing Notes, Stats, Showcase), and search/attach any song!

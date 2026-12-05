/**
 * MUSIKA — Year-in-Review 1080x1920 Shareable Story Card Renderer
 * Celebrates the owner's actual year (goals, learning, projects, impact, memories,
 * photos, and closing reflections) paired with each chapter's soundtrack and a
 * clean "YEAR-IN-REVIEW" footer.
 */

const PALETTES = {
  lime: {
    bg: "#121311",
    ink: "#C8F06A",
    inkSoft: "rgba(200, 240, 106, 0.82)",
    muted: "rgba(232, 244, 206, 0.72)",
    auraA: "#C8F06A",
    auraB: "#38BDF8",
    auraC: "#FF6B5B",
    foilStart: "#F6D992",
    foilMid: "#89C9FA",
    foilEnd: "#5A52D5"
  },
  periwinkle: {
    bg: "#101018",
    ink: "#B6B2FF",
    inkSoft: "rgba(182, 178, 255, 0.85)",
    muted: "rgba(218, 216, 255, 0.72)",
    auraA: "#818CF8",
    auraB: "#38BDF8",
    auraC: "#C8F06A",
    foilStart: "#F7D99C",
    foilMid: "#9FD1FA",
    foilEnd: "#6155D9"
  },
  coral: {
    bg: "#151010",
    ink: "#F7A193",
    inkSoft: "rgba(247, 161, 147, 0.86)",
    muted: "rgba(255, 222, 214, 0.74)",
    auraA: "#FF6B5B",
    auraB: "#38BDF8",
    auraC: "#34D399",
    foilStart: "#FDE2B8",
    foilMid: "#F7A193",
    foilEnd: "#7C3AED"
  }
};

function getPalette(paletteKey, section) {
  if (paletteKey === "chapter" && section?.theme) {
    const accent = section.theme.accent || "#F5B014";
    const accent2 = section.theme.accentSecondary || "#38BDF8";
    return {
      bg: "#111016",
      ink: accent,
      inkSoft: "rgba(255, 255, 255, 0.9)",
      muted: "rgba(241, 245, 249, 0.74)",
      auraA: accent,
      auraB: accent2,
      auraC: "#C8F06A",
      foilStart: "#F6D992",
      foilMid: accent,
      foilEnd: accent2
    };
  }
  return PALETTES[paletteKey] || PALETTES.lime;
}

function loadCrossOriginImage(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timeout = setTimeout(() => resolve(null), 2600);
    img.onload = () => {
      clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timeout);
      resolve(null);
    };
    img.src = url;
  });
}

function drawRoundedRectPath(ctx, x, y, w, h, radii) {
  const [tl, tr, br, bl] = Array.isArray(radii)
    ? radii
    : [radii, radii, radii, radii];
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 4) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  let truncated = false;
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      if (lines.length >= maxLines) {
        truncated = true;
        current = "";
        break;
      }
      current = word;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (truncated && lines.length) {
    lines[lines.length - 1] = truncateText(ctx, lines[lines.length - 1].replace(/[.,;:!?—–-]+$/, "") + "…", maxWidth);
  }
  return lines;
}

let _posterFontsPromise = null;

/**
 * Explicitly forces the browser to download all Google Font faces/weights used on the
 * canvas (browsers lazily defer unused faces like Instrument Serif Italic until requested,
 * causing canvas fillText to fall back to Georgia/system fonts).
 */
async function ensurePosterFontsLoaded() {
  if (!document.fonts || typeof document.fonts.load !== "function") return;
  if (!_posterFontsPromise) {
    const specs = [
      '400 72px "Instrument Serif"',
      'italic 400 72px "Instrument Serif"',
      '400 32px "Plus Jakarta Sans"',
      '500 32px "Plus Jakarta Sans"',
      '600 32px "Plus Jakarta Sans"',
      '700 36px "Plus Jakarta Sans"',
      '800 72px "Plus Jakarta Sans"',
      '400 26px "Space Mono"',
      '700 28px "Space Mono"'
    ];
    _posterFontsPromise = Promise.allSettled(specs.map((s) => document.fonts.load(s, "Aa0123456789“”—•")))
      .then(() => document.fonts.ready)
      .catch(() => {});
  }
  await _posterFontsPromise;
}

function truncateText(ctx, text, maxWidth) {
  const str = String(text || "").trim();
  if (ctx.measureText(str).width <= maxWidth) return str;
  let cut = str;
  while (cut.length > 3 && ctx.measureText(cut + "…").width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  // Prefer trimming cleanly at the last word boundary so words aren't chopped mid-letter
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace > cut.length * 0.55) {
    cut = cut.slice(0, lastSpace);
  }
  return cut.replace(/[.,;:!?—–\-\s]+$/, "") + "…";
}

function drawAuraWaves(ctx, W, H, pal, variant = "top") {
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  // Soft ambient corner glows
  const g1 = ctx.createRadialGradient(W * 0.16, H * 0.08, 30, W * 0.22, H * 0.12, W * 0.8);
  g1.addColorStop(0, pal.auraA + "64");
  g1.addColorStop(0.45, pal.auraB + "28");
  g1.addColorStop(1, "transparent");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.88, H * 0.16, 20, W * 0.84, H * 0.2, W * 0.68);
  g2.addColorStop(0, pal.auraC + "55");
  g2.addColorStop(0.5, pal.auraA + "1A");
  g2.addColorStop(1, "transparent");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  const g3 = ctx.createRadialGradient(W * 0.18, H * 0.92, 20, W * 0.2, H * 0.92, W * 0.62);
  g3.addColorStop(0, pal.auraB + "34");
  g3.addColorStop(1, "transparent");
  ctx.fillStyle = g3;
  ctx.fillRect(0, 0, W, H);

  // Chromatic swept ribbons positioned neatly near the upper edge so text stays super legible
  ctx.globalCompositeOperation = "screen";
  const loops = variant === "foil" ? 2 : 3;
  for (let i = 0; i < loops; i++) {
    const cy = variant === "foil" ? H * (0.14 + i * 0.72) : H * (0.04 + i * 0.045);
    const rx = W * (0.52 + i * 0.12);
    const ry = 82 + i * 32;

    const offsets = [
      { dx: -9, dy: -5, color: pal.auraC, alpha: 0.34, width: 26 },
      { dx: 0, dy: 0, color: pal.auraB, alpha: 0.44, width: 22 },
      { dx: 9, dy: 5, color: pal.auraA, alpha: 0.4, width: 18 },
      { dx: 0, dy: 0, color: "#FFFFFF", alpha: 0.24, width: 6 }
    ];
    for (const o of offsets) {
      ctx.save();
      ctx.translate(W * 0.5 + o.dx, cy + o.dy);
      ctx.rotate(-0.14 + i * 0.07);
      ctx.filter = "blur(14px)";
      ctx.strokeStyle = o.color;
      ctx.globalAlpha = o.alpha;
      ctx.lineWidth = o.width;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawAnalogGrain(ctx, W, H) {
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 3800; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const s = rand() * 2 + 0.6;
    ctx.fillRect(x, y, s, s);
  }
  ctx.restore();
}

function drawFourPointSparkle(ctx, cx, cy, size, color = "#E0F2FE") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.shadowColor = "#38BDF8";
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.14, -size * 0.14, size, 0);
  ctx.quadraticCurveTo(size * 0.14, size * 0.14, 0, size);
  ctx.quadraticCurveTo(-size * 0.14, size * 0.14, -size, 0);
  ctx.quadraticCurveTo(-size * 0.14, -size * 0.14, 0, -size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Bottom Footer Bar:
 * Left:  Vinyl disc emblem + the chapter soundtrack ("Song Title — Artist")
 * Right: "YEAR-IN-REVIEW"
 */
function drawFooterWatermark(ctx, W, H, pal, track) {
  const y = H - 102;
  ctx.save();

  // Hairline divider above footer
  ctx.strokeStyle = pal.ink + "2E";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, y - 62);
  ctx.lineTo(W - 76, y - 62);
  ctx.stroke();

  // Left: mini vinyl disc mark
  const vx = 106;
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.arc(vx, y, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = pal.bg;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(vx, y, 17, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = pal.bg;
  ctx.beginPath();
  ctx.arc(vx, y, 6, 0, Math.PI * 2);
  ctx.fill();

  // Left: Soundtrack label + Song Title — Artist
  const songTitle = track?.title || "Soundtrack";
  const songArtist = track?.artist || "";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  ctx.fillStyle = pal.muted;
  ctx.font = '700 18px "Space Mono", monospace';
  ctx.fillText("SOUNDTRACK", vx + 44, y - 16);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  const songLine = songArtist ? `${songTitle} — ${songArtist}` : songTitle;
  ctx.fillText(truncateText(ctx, songLine, 510), vx + 44, y + 16);

  // Right: YEAR-IN-REVIEW
  ctx.fillStyle = pal.ink;
  ctx.font = '700 30px "Space Mono", monospace';
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText("YEAR-IN-REVIEW", W - 76, y);

  ctx.restore();
}

function drawCircularVisual(ctx, cx, cy, radius, img, topLabel, bigGlyph, pal) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (img) {
    const scale = Math.max((radius * 2) / img.width, (radius * 2) / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    const g = ctx.createRadialGradient(cx, cy, 18, cx, cy, radius);
    g.addColorStop(0, pal.auraA + "44");
    g.addColorStop(0.55, "#191724");
    g.addColorStop(1, "#0B0A10");
    ctx.fillStyle = g;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // Subtle concentric vinyl rings
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    for (let r = radius * 0.48; r < radius * 0.94; r += 18) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (topLabel) {
      ctx.fillStyle = pal.ink;
      ctx.font = '700 22px "Space Mono", monospace';
      ctx.fillText(topLabel, cx, cy - 48);
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `400 ${Math.round(radius * 0.52)}px "Instrument Serif", Georgia, serif`;
    ctx.fillText(bigGlyph || "26", cx, cy + 16);
  }
  ctx.restore();

  // Metallic bezel ring
  ctx.save();
  const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  ringGrad.addColorStop(0, "#FFFFFF");
  ringGrad.addColorStop(0.5, "#94A3B8");
  ringGrad.addColorStop(1, "#F8FAFC");
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Aggregates real Year-in-Review stats & highlights across all chapters
 */
function gatherYearStats(config) {
  const sections = config?.sections || [];
  const goalsSec = sections.find((s) => s.type === "goals");
  const learningSec = sections.find((s) => s.type === "learning");
  const projectsSec = sections.find((s) => s.type === "projects");
  const impactSec = sections.find((s) => s.type === "impact");
  const funSec = sections.find((s) => s.type === "fun");
  const picturesSec = sections.find((s) => s.type === "pictures");
  const summarySec = sections.find((s) => s.type === "summary");

  const goals = goalsSec?.content?.goals || [];
  const goalsKept = goals.filter((g) => g.status === "crushed").length;
  const projects = projectsSec?.content?.projects || [];
  const learningTabs = learningSec?.content?.tabs || [];
  const learningCount = learningTabs.reduce((acc, t) => acc + (t.items?.length || 0), 0);
  const booksTab = learningTabs.find((t) => t.id === "books") || learningTabs[1] || learningTabs[0];
  const books = booksTab?.items || [];
  const impactMetrics = impactSec?.content?.metrics || [];
  const kindWords = impactSec?.content?.kindWords || [];
  const funNotes = funSec?.content?.notes || [];
  const photos = picturesSec?.content?.photos || [];
  const nextYearWord = summarySec?.content?.nextYearWord || "Intentional";
  const closingNote = summarySec?.content?.closingNote || "";

  const totalHighlights =
    goals.length + projects.length + learningCount + funNotes.length + photos.length;

  return {
    sections,
    goalsSec,
    learningSec,
    projectsSec,
    impactSec,
    funSec,
    picturesSec,
    summarySec,
    goals,
    goalsKept,
    projects,
    learningTabs,
    learningCount,
    books,
    impactMetrics,
    kindWords,
    funNotes,
    photos,
    nextYearWord,
    closingNote,
    totalHighlights
  };
}

export async function renderSnapshotPoster(canvas, {
  config,
  section,
  mode = "chapter",
  palette = "lime",
  activeProjectIndex = 0,
  activePictureIndex = 0,
  activeLearningTab = "skills",
  artworkMap = new Map()
}) {
  if (!canvas) return;
  await ensurePosterFontsLoaded();
  const ctx = canvas.getContext("2d");
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;

  const pal = getPalette(palette, section);
  const meta = config?.meta || {};
  const stats = gatherYearStats(config);

  // Pick soundtrack for footer (active chapter's track, or Summary's track on full recap)
  const footerTrack =
    mode === "recap" || mode === "year-stats"
      ? section?.track || stats.summarySec?.track || stats.sections[0]?.track
      : section?.track || stats.sections[0]?.track;

  // 1. Background + Chromatic Aura Waves
  drawAuraWaves(ctx, W, H, pal, mode === "foil-highlight" ? "foil" : "top");

  if (mode === "foil-highlight") {
    await drawChapterFoilPoster(ctx, W, H, pal, meta, section, stats, {
      activeProjectIndex,
      activePictureIndex,
      activeLearningTab
    });
  } else if (mode === "year-stats") {
    drawYearInNumbersPoster(ctx, W, H, pal, meta, stats);
  } else if (mode === "recap") {
    await drawFullYearRecapPoster(ctx, W, H, pal, meta, stats);
  } else {
    await drawChapterDetailPoster(ctx, W, H, pal, meta, section, stats, {
      activeProjectIndex,
      activePictureIndex,
      activeLearningTab,
      artworkMap
    });
  }

  // Subtle film grain & bottom soundtrack + YEAR-IN-REVIEW footer
  drawAnalogGrain(ctx, W, H);
  drawFooterWatermark(ctx, W, H, pal, footerTrack);
}

/* ==========================================================================
   MODE 1: CURRENT CHAPTER DETAIL CARD (TAILORED TO EACH CHAPTER OF THEIR YEAR)
   ========================================================================== */
async function drawChapterDetailPoster(ctx, W, H, pal, meta, section, stats, ui) {
  const sec = section || stats.sections[0] || {};
  const year = meta?.year || "2026";
  const owner = meta?.ownerName || "My";

  ctx.save();
  ctx.textAlign = "center";

  // Top chapter eyebrow
  ctx.fillStyle = pal.inkSoft;
  ctx.font = '700 26px "Space Mono", monospace';
  ctx.fillText(`${owner.toUpperCase()} • ${year} • CHAPTER ${sec.number || "01"}`, W / 2, 238);

  // Big editorial chapter title
  ctx.fillStyle = pal.ink;
  ctx.font = '400 112px "Instrument Serif", Georgia, serif';
  const titleLines = wrapTextLines(ctx, sec.title || "Year in Review", W - 140, 2);
  titleLines.forEach((ln, i) => ctx.fillText(ln, W / 2, 368 + i * 108));

  const afterTitleY = 368 + titleLines.length * 108 + 18;

  // Subtitle
  ctx.fillStyle = pal.muted;
  ctx.font = '400 32px "Plus Jakarta Sans", sans-serif';
  const subLines = wrapTextLines(ctx, sec.subtitle || "", W - 180, 2);
  subLines.forEach((ln, i) => ctx.fillText(ln, W / 2, afterTitleY + i * 44));

  const bodyStartY = afterTitleY + subLines.length * 44 + 54;

  // --- SPECIAL VISUAL TREATMENT FOR YEAR IN PICTURES ---
  if (sec.type === "pictures" && sec.content?.photos?.length) {
    const photo = sec.content.photos[ui.activePictureIndex] || sec.content.photos[0];
    const img = await loadCrossOriginImage(photo.imageUrl);

    const frameX = 110;
    const frameY = bodyStartY;
    const frameW = W - 220;
    const frameH = 980;

    // Physical instant print card
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 24;
    drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 24);
    ctx.fillStyle = "#FAF6EF";
    ctx.fill();
    ctx.restore();

    const imgX = frameX + 36;
    const imgY = frameY + 36;
    const imgW = frameW - 72;
    const imgH = 680;
    ctx.save();
    drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 14);
    ctx.clip();
    if (img) {
      const sc = Math.max(imgW / img.width, imgH / img.height);
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.drawImage(img, imgX + (imgW - dw) / 2, imgY + (imgH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = "#1E1B24";
      ctx.fillRect(imgX, imgY, imgW, imgH);
    }
    ctx.restore();

    // Instant print date burn & caption
    ctx.textAlign = "left";
    ctx.fillStyle = "#16131A";
    ctx.font = '400 56px "Instrument Serif", Georgia, serif';
    ctx.fillText(truncateText(ctx, photo.title || "Snapshot", imgW - 180), imgX, imgY + imgH + 78);

    ctx.textAlign = "right";
    ctx.fillStyle = "#6B6258";
    ctx.font = '700 24px "Space Mono", monospace';
    ctx.fillText(`${photo.date || ""}`, imgX + imgW, imgY + imgH + 72);

    ctx.textAlign = "left";
    ctx.fillStyle = "#4A433D";
    ctx.font = '400 29px "Plus Jakarta Sans", sans-serif';
    wrapTextLines(ctx, photo.caption || "", imgW, 2).forEach((ln, i) => {
      ctx.fillText(ln, imgX, imgY + imgH + 142 + i * 40);
    });
    ctx.restore();
    return;
  }

  // --- HERO STAT STRIP + TAILORED HIGHLIGHT ROWS FOR ALL OTHER CHAPTERS ---
  let heroStatNum = "";
  let heroStatLabel = "";
  let cards = []; // [{ badge, title, detail }]

  if (sec.type === "goals") {
    const goals = sec.content?.goals || [];
    const kept = goals.filter((g) => g.status === "crushed").length;
    heroStatNum = `${kept} / ${goals.length}`;
    heroStatLabel = "GOALS KEPT THIS YEAR";
    cards = goals.slice(0, 4).map((g) => ({
      badge: `${g.statusLabel || "KEPT"} • ${g.month || ""}`,
      title: g.title,
      detail: g.note
    }));
  } else if (sec.type === "learning") {
    const tabs = sec.content?.tabs || [];
    const activeTab = tabs.find((t) => t.id === ui.activeLearningTab) || tabs[0];
    const totalLearned = tabs.reduce((sum, t) => sum + (t.items?.length || 0), 0);
    heroStatNum = `${totalLearned}`;
    heroStatLabel = `${(activeTab?.label || "LEARNING HIGHLIGHTS").toUpperCase()}`;
    cards = (activeTab?.items || []).slice(0, 4).map((it) => ({
      badge: it.badge || "NOTE",
      title: it.title,
      detail: it.note || it.takeaway || ""
    }));
  } else if (sec.type === "projects") {
    const projects = sec.content?.projects || [];
    heroStatNum = `${projects.length}`;
    heroStatLabel = "PROJECTS BUILT & SHIPPED";
    cards = projects.slice(0, 4).map((p) => ({
      badge: `${p.number} • ${p.status || p.role}`,
      title: p.title,
      detail: (p.metrics || []).join(" · ") || p.description
    }));
  } else if (sec.type === "impact") {
    const metrics = sec.content?.metrics || [];
    const kw = sec.content?.kindWords?.[0];
    heroStatNum = metrics[0]?.number || "2026";
    heroStatLabel = `${(metrics[0]?.unit || "IMPACT").toUpperCase()} — ${metrics[0]?.label || ""}`.toUpperCase();
    cards = metrics.slice(0, 3).map((m) => ({
      badge: m.unit || "IMPACT",
      title: `${m.number} ${m.unit}`,
      detail: m.label
    }));
    if (kw) {
      cards.push({
        badge: `KIND WORDS • ${kw.author}`,
        title: `“${kw.quote}”`,
        detail: kw.context || ""
      });
    }
  } else if (sec.type === "fun") {
    const notes = sec.content?.notes || [];
    heroStatNum = `${notes.length}`;
    heroStatLabel = "UNSCRIPTED MEMORIES SAVED";
    cards = notes.slice(0, 4).map((n) => ({
      badge: `${n.tag || "MEMORY"} • ${n.date || ""}`,
      title: n.note,
      detail: ""
    }));
  } else if (sec.type === "summary") {
    heroStatNum = `“${sec.content?.nextYearWord || "Intentional"}”`;
    heroStatLabel = "ONE WORD FOR NEXT YEAR";
    cards = [
      {
        badge: "CLOSING REFLECTION",
        title: sec.content?.headline || `That's a Wrap on ${year}.`,
        detail: sec.content?.closingNote || ""
      },
      {
        badge: "YEAR AT A GLANCE",
        title: `${stats.goalsKept} Goals Kept • ${stats.projects.length} Projects Shipped`,
        detail: `${stats.learningCount} learnings logged · ${stats.funNotes.length} candid memories · ${stats.photos.length} frames developed`
      }
    ];
  } else if (sec.type === "music") {
    const mStats = sec.content?.stats || [];
    heroStatNum = mStats[0]?.value || "68,420 min";
    heroStatLabel = (mStats[0]?.label || "SOUNDTRACKED HOURS").toUpperCase();
    cards = (sec.content?.topTracks || []).slice(0, 4).map((t, i) => ({
      badge: `#0${i + 1} • ${t.plays || ""}`,
      title: `${t.title} — ${t.artist}`,
      detail: t.storyNote || t.vibe || ""
    }));
  } else if (sec.type === "intro") {
    heroStatNum = `${stats.sections.length}`;
    heroStatLabel = `CHAPTERS OF ${year} PRESSED TO VINYL`;
    cards = [
      {
        badge: "OPENING NOTE",
        title: `${sec.content?.headlineItalic || "A Year in"} ${sec.content?.headlineBold || "Full Volume."}`,
        detail: sec.content?.bioParagraph || ""
      },
      {
        badge: "MILESTONES",
        title: `${stats.goalsKept} of ${stats.goals.length} Goals Kept`,
        detail: stats.goals[0]?.title || ""
      },
      {
        badge: "CRAFT & LEARNING",
        title: `${stats.projects.length} Projects Shipped · ${stats.learningCount} Learnings`,
        detail: `${stats.funNotes.length} unscripted memories & ${stats.photos.length} favorite snapshots`
      }
    ];
  } else {
    // Custom section
    const items = sec.content?.items || [];
    heroStatNum = `${items.length}`;
    heroStatLabel = "CHAPTER HIGHLIGHTS";
    cards = items.slice(0, 4).map((it, i) => ({
      badge: `0${i + 1}`,
      title: it.title || it.note,
      detail: it.title ? it.note : ""
    }));
  }

  // Hero stat callout block
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = pal.ink;
  ctx.shadowColor = pal.auraA + "66";
  ctx.shadowBlur = 32;
  ctx.font =
    heroStatNum.length > 8
      ? '400 104px "Instrument Serif", Georgia, serif'
      : '800 142px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(heroStatNum, W / 2, bodyStartY + 116);
  ctx.shadowBlur = 0;

  ctx.fillStyle = pal.muted;
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.fillText(truncateText(ctx, heroStatLabel, W - 160), W / 2, bodyStartY + 168);
  ctx.restore();

  // Render stacked editorial highlight cards (cleanly filling middle-to-lower canvas)
  const listTopY = bodyStartY + 225;
  const maxListH = H - 220 - listTopY;
  const count = Math.min(cards.length, 4);
  const gap = 24;
  const cardH = Math.min(235, Math.floor((maxListH - gap * (count - 1)) / Math.max(1, count)));
  const cardX = 88;
  const cardW = W - 176;

  cards.slice(0, count).forEach((item, idx) => {
    const cy = listTopY + idx * (cardH + gap);
    ctx.save();
    drawRoundedRectPath(ctx, cardX, cy, cardW, cardH, 24);
    ctx.fillStyle = "rgba(255,255,255,0.065)";
    ctx.fill();
    ctx.strokeStyle = pal.ink + "3B";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent left strip
    drawRoundedRectPath(ctx, cardX, cy + 22, 7, cardH - 44, 4);
    ctx.fillStyle = pal.ink;
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = pal.ink;
    ctx.font = '700 22px "Space Mono", monospace';
    ctx.fillText(truncateText(ctx, String(item.badge || "").toUpperCase(), cardW - 76), cardX + 38, cy + 48);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    const maxTitleLines = item.detail ? 2 : 3;
    const tLines = wrapTextLines(ctx, item.title || "", cardW - 76, maxTitleLines);
    tLines.forEach((ln, li) => {
      ctx.fillText(ln, cardX + 38, cy + 96 + li * 40);
    });

    if (item.detail && cardH >= 165) {
      ctx.fillStyle = pal.muted;
      ctx.font = '400 25px "Plus Jakarta Sans", sans-serif';
      const detailY = cy + 96 + tLines.length * 40 + 6;
      const dLines = wrapTextLines(ctx, item.detail, cardW - 76, cardH >= 210 ? 2 : 1);
      dLines.forEach((ln, li) => {
        ctx.fillText(ln, cardX + 38, detailY + li * 34);
      });
    }
    ctx.restore();
  });

  ctx.restore();
}

/* ==========================================================================
   MODE 2: FULL YEAR RECAP POSTER (PHOTOS + MILESTONES + BUILT & LEARNED)
   ========================================================================== */
async function drawFullYearRecapPoster(ctx, W, H, pal, meta, stats) {
  const year = meta?.year || "2026";
  const owner = meta?.ownerName || "My";

  // Top Header
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = pal.inkSoft;
  ctx.font = '700 28px "Space Mono", monospace';
  ctx.fillText(`${owner.toUpperCase()} • ${year}`, W / 2, 132);
  ctx.restore();

  // Top 3-Photo Memory Collage (pulled from Year in Pictures!)
  const photoUrls = stats.photos.slice(0, 3).map((p) => p.imageUrl);
  const imgs = await Promise.all(photoUrls.map(loadCrossOriginImage));

  const squares = [
    { x: 108, y: 190, size: 350, img: imgs[0], label: stats.goals[0]?.month || "JAN" },
    { x: 612, y: 165, size: 345, img: imgs[1], label: stats.projects[0]?.number || "01" },
    { x: 355, y: 405, size: 370, img: imgs[2] || imgs[0], label: year }
  ];

  squares.forEach((sq, idx) => {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 18;
    drawRoundedRectPath(ctx, sq.x, sq.y, sq.size, sq.size, 14);
    ctx.fillStyle = "#181822";
    ctx.fill();
    ctx.clip();

    if (sq.img) {
      const scale = Math.max(sq.size / sq.img.width, sq.size / sq.img.height);
      const dw = sq.img.width * scale;
      const dh = sq.img.height * scale;
      ctx.drawImage(sq.img, sq.x + (sq.size - dw) / 2, sq.y + (sq.size - dh) / 2, dw, dh);
    } else {
      const g = ctx.createLinearGradient(sq.x, sq.y, sq.x + sq.size, sq.y + sq.size);
      g.addColorStop(0, idx === 0 ? pal.auraA : idx === 1 ? pal.auraC : pal.auraB);
      g.addColorStop(1, "#14121C");
      ctx.fillStyle = g;
      ctx.fillRect(sq.x, sq.y, sq.size, sq.size);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = '400 84px "Instrument Serif", Georgia, serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(sq.label), sq.x + sq.size / 2, sq.y + sq.size / 2);
    }
    ctx.restore();
  });

  // Two-column Year-in-Review Highlights: Goals Kept vs Projects & Books
  const startY = 910;
  const col1 = 84;
  const col2 = 556;
  const colMaxW = 435;

  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = pal.muted;
  ctx.font = '700 24px "Space Mono", monospace';
  ctx.fillText("GOALS & MILESTONES", col1, startY);
  ctx.fillText("BUILT & LEARNED", col2, startY);

  const leftItems = stats.goals.slice(0, 5).map((g) => g.title);
  const rightItems = [
    ...stats.projects.slice(0, 3).map((p) => p.title.split("—")[0].trim()),
    ...stats.books.slice(0, 2).map((b) => b.title.split(":")[0].trim())
  ].slice(0, 5);

  ctx.font = '700 31px "Plus Jakarta Sans", sans-serif';
  for (let i = 0; i < 5; i++) {
    const ry = startY + 66 + i * 68;
    if (leftItems[i]) {
      ctx.fillStyle = pal.inkSoft;
      ctx.fillText(`${i + 1}`, col1, ry);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(truncateText(ctx, leftItems[i], colMaxW - 42), col1 + 38, ry);
    }
    if (rightItems[i]) {
      ctx.fillStyle = pal.inkSoft;
      ctx.fillText(`${i + 1}`, col2, ry);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(truncateText(ctx, rightItems[i], colMaxW - 42), col2 + 38, ry);
    }
  }

  // Bottom Big Year Stats Grid (3 stats + Word for Next Year)
  const statY = 1380;
  ctx.strokeStyle = pal.ink + "35";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(col1, statY - 42);
  ctx.lineTo(W - col1, statY - 42);
  ctx.stroke();

  const statCols = [
    { label: "GOALS KEPT", val: `${stats.goalsKept}/${stats.goals.length}` },
    { label: "PROJECTS", val: `${stats.projects.length}` },
    { label: "MEMORIES", val: `${stats.funNotes.length + stats.photos.length}` }
  ];

  statCols.forEach((sc, idx) => {
    const sx = col1 + idx * 318;
    ctx.fillStyle = pal.muted;
    ctx.font = '700 22px "Space Mono", monospace';
    ctx.fillText(sc.label, sx, statY);

    ctx.fillStyle = pal.ink;
    ctx.font = '800 76px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sc.val, sx, statY + 86);
  });

  // One Word for Next Year highlight
  const wordY = 1585;
  ctx.fillStyle = pal.muted;
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.fillText("WORD FOR NEXT YEAR", col1, wordY);

  ctx.fillStyle = pal.ink;
  ctx.font = 'italic 400 84px "Instrument Serif", Georgia, serif';
  ctx.fillText(`“${stats.nextYearWord}”`, col1, wordY + 88);

  ctx.restore();
}

/* ==========================================================================
   MODE 3: CHAPTER COLLECTIBLE FOIL CARD (HOLOGRAPHIC YEAR MILESTONE CARD)
   ========================================================================== */
async function drawChapterFoilPoster(ctx, W, H, pal, meta, section, stats, ui) {
  const sec = section || stats.sections[0] || {};
  const year = meta?.year || "2026";
  const owner = meta?.ownerName || "My";

  // Derive chapter spotlight headline, metric pair, and visual medallion from their actual year!
  let topHeader = `${owner}’s ${year} Spotlight`;
  let spineTag = `CHAPTER ${sec.number || "01"}`;
  let cardTitle = sec.title || "Year in Review";
  let stat1Label = "CHAPTERS";
  let stat1Val = `0${stats.sections.length}`;
  let stat2Label = "GOALS KEPT";
  let stat2Val = `${stats.goalsKept}/${stats.goals.length}`;
  let medallionImg = null;
  let medallionTop = year;
  let medallionGlyph = sec.number || "26";
  const isObsidian = Number(sec.number || 1) % 2 === 0;

  if (sec.type === "goals") {
    const g = sec.content?.goals?.find((x) => x.status === "crushed") || sec.content?.goals?.[0];
    topHeader = "Milestone Spotlight";
    spineTag = "YEAR IN GOALS";
    cardTitle = g?.title || "Goals Kept";
    stat1Label = "STATUS";
    stat1Val = g?.statusLabel || "KEPT";
    stat2Label = "TOTAL KEPT";
    stat2Val = `${stats.goalsKept} of ${stats.goals.length}`;
    medallionTop = g?.month || year;
    medallionGlyph = `${stats.goalsKept}/${stats.goals.length}`;
  } else if (sec.type === "projects") {
    const p = sec.content?.projects?.[ui.activeProjectIndex] || sec.content?.projects?.[0];
    topHeader = "Project Spotlight";
    spineTag = "SHIPPED WORK";
    cardTitle = p?.title || "Projects";
    stat1Label = "ROLE";
    stat1Val = (p?.role || "Creator").split("&")[0].trim();
    stat2Label = "STATUS";
    stat2Val = p?.status || "Shipped";
    medallionTop = `CAT. ${p?.number || "01"}`;
    medallionGlyph = p?.number || "01";
  } else if (sec.type === "pictures" && sec.content?.photos?.length) {
    const pic = sec.content.photos[ui.activePictureIndex] || sec.content.photos[0];
    topHeader = "Favorite Frame";
    spineTag = "YEAR IN PICTURES";
    cardTitle = pic.title || "Snapshot";
    stat1Label = "DATE";
    stat1Val = pic.date || year;
    stat2Label = "PLACE";
    stat2Val = pic.location || "On Roll";
    medallionImg = await loadCrossOriginImage(pic.imageUrl);
  } else if (sec.type === "impact") {
    const m = sec.content?.metrics?.[0];
    topHeader = "Impact Highlight";
    spineTag = "YEAR IN IMPACT";
    cardTitle = m ? `${m.number} ${m.unit}` : "Year in Impact";
    stat1Label = "FOCUS";
    stat1Val = m?.unit || "Community";
    stat2Label = "KIND NOTES";
    stat2Val = `${stats.kindWords.length} Saved`;
    medallionTop = "IMPACT";
    medallionGlyph = m?.number || "26";
  } else if (sec.type === "learning") {
    const tabs = sec.content?.tabs || [];
    const tab = tabs.find((t) => t.id === ui.activeLearningTab) || tabs[0];
    const item = tab?.items?.[0];
    topHeader = "What Stayed With Me";
    spineTag = "YEAR IN LEARNING";
    cardTitle = item?.title || "Year in Learning";
    stat1Label = "DECK";
    stat1Val = (item?.badge || "Craft").slice(0, 12);
    stat2Label = "LOGGED";
    stat2Val = `${stats.learningCount} Notes`;
    medallionTop = "LEARNED";
    medallionGlyph = `${stats.learningCount}`;
  } else if (sec.type === "fun") {
    const note = sec.content?.notes?.[0];
    topHeader = "Unscripted Side Quest";
    spineTag = "FUN & MEMORIES";
    cardTitle = note?.tag || "Side Quests";
    stat1Label = "MOMENT";
    stat1Val = (note?.date || year).split("•")[0].trim();
    stat2Label = "SAVED";
    stat2Val = `${stats.funNotes.length} Notes`;
    medallionTop = "SIDE QUEST";
    medallionGlyph = `${stats.funNotes.length}`;
  } else if (sec.type === "summary") {
    topHeader = `${owner}’s ${year} Edition`;
    spineTag = "CLOSING CHAPTER";
    cardTitle = `“${stats.nextYearWord}”`;
    stat1Label = "GOALS KEPT";
    stat1Val = `${stats.goalsKept}/${stats.goals.length}`;
    stat2Label = "HIGHLIGHTS";
    stat2Val = `${stats.totalHighlights} Logged`;
    medallionImg = stats.photos[0] ? await loadCrossOriginImage(stats.photos[0].imageUrl) : null;
    medallionTop = "NEXT WORD";
    medallionGlyph = year.slice(-2);
  } else {
    medallionImg = stats.photos[0] ? await loadCrossOriginImage(stats.photos[0].imageUrl) : null;
  }

  // Header
  ctx.save();
  ctx.fillStyle = pal.ink;
  ctx.font = '800 48px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(topHeader, W / 2, 168);
  ctx.restore();

  // Collectible Card Geometry (tilted -2.2deg)
  ctx.save();
  ctx.translate(W / 2, H * 0.49);
  ctx.rotate(-0.036);

  const cw = 820;
  const ch = 1170;
  const x = -cw / 2;
  const y = -ch / 2;
  const spineW = 114;

  // Drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 70;
  ctx.shadowOffsetY = 34;
  drawRoundedRectPath(ctx, x, y, cw, ch, [280, 34, 34, 34]);
  ctx.fillStyle = "#111";
  ctx.fill();
  ctx.restore();

  // Card body clip
  ctx.save();
  drawRoundedRectPath(ctx, x, y, cw, ch, [280, 34, 34, 34]);
  ctx.clip();

  if (isObsidian) {
    ctx.fillStyle = "#101015";
    ctx.fillRect(x, y, cw, ch);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + cw, y + ch);
    grad.addColorStop(0, pal.foilStart);
    grad.addColorStop(0.32, pal.foilMid);
    grad.addColorStop(0.76, pal.foilEnd);
    grad.addColorStop(1, "#8AD8A8");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, cw, ch);
  }

  // Starfield dust
  ctx.fillStyle = "rgba(255,255,255,0.42)";
  for (let i = 0; i < 150; i++) {
    const sx = x + ((i * 97) % (cw - spineW));
    const sy = y + ((i * 193) % ch);
    const sr = (i % 3) + 1;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right vertical spine
  const spineX = x + cw - spineW;
  const spineGrad = ctx.createLinearGradient(spineX, y, spineX, y + ch);
  if (isObsidian) {
    spineGrad.addColorStop(0, "#8B87F8");
    spineGrad.addColorStop(0.5, "#9FD1FA");
    spineGrad.addColorStop(1, "#F6D37B");
  } else {
    spineGrad.addColorStop(0, "rgba(255,255,255,0.5)");
    spineGrad.addColorStop(0.5, "rgba(255,255,255,0.18)");
    spineGrad.addColorStop(1, "rgba(200,240,106,0.42)");
  }
  ctx.fillStyle = spineGrad;
  ctx.fillRect(spineX, y, spineW, ch);

  // Spine vertical typography ("2026 REVIEW", chapter tag, chapter number)
  ctx.save();
  ctx.translate(spineX + spineW / 2, y + 290);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#0F1014";
  ctx.font = '800 50px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${year} REVIEW`, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(spineX + spineW / 2, y + 715);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#17171F";
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(spineTag, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(spineX + spineW / 2, y + ch - 108);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#17171F";
  ctx.font = '700 26px "Space Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`#${sec.number || "01"}`, 0, 0);
  ctx.restore();

  // Circular medallion
  drawCircularVisual(
    ctx,
    x + (cw - spineW) / 2 + 12,
    y + 315,
    245,
    medallionImg,
    medallionTop,
    medallionGlyph,
    pal
  );

  // Spotlight Title
  ctx.fillStyle = "#FFFFFF";
  const isLongTitle = cardTitle.length > 18;
  ctx.font = isLongTitle
    ? '400 72px "Instrument Serif", Georgia, serif'
    : '400 96px "Instrument Serif", Georgia, serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const titleLines = wrapTextLines(ctx, cardTitle, cw - spineW - 96, 2);
  let ny = y + 705;
  for (const ln of titleLines) {
    ctx.fillText(ln, x + 52, ny);
    ny += isLongTitle ? 78 : 96;
  }

  // Hairline divider + Stats Footer
  const divY = y + ch - 210;
  ctx.strokeStyle = "rgba(255,255,255,0.48)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 52, divY);
  ctx.lineTo(spineX - 42, divY);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = '700 22px "Space Mono", monospace';
  ctx.fillText(stat1Label, x + 52, divY + 50);
  ctx.fillText(stat2Label, x + 310, divY + 50);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 50px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, stat1Val, 240), x + 52, divY + 118);
  ctx.fillText(truncateText(ctx, stat2Val, 290), x + 310, divY + 118);

  ctx.restore(); // end card clip

  // 4-point metallic sparkles
  drawFourPointSparkle(ctx, x + cw - 110, y + 40, 52);
  drawFourPointSparkle(ctx, x + 26, y + 460, 44);
  drawFourPointSparkle(ctx, x + cw - 180, y + ch - 26, 48);
  ctx.restore();
}

/* ==========================================================================
   MODE 4: YEAR IN NUMBERS (BIG HERO STAT + IDENTITY GRID + TOP 5 YEAR MOMENTS)
   ========================================================================== */
function drawYearInNumbersPoster(ctx, W, H, pal, meta, stats) {
  const year = meta?.year || "2026";
  const owner = meta?.ownerName || "My";

  ctx.save();
  ctx.textAlign = "center";

  // Eyebrow
  ctx.fillStyle = pal.inkSoft;
  ctx.font = '700 28px "Space Mono", monospace';
  ctx.fillText(`${owner.toUpperCase()} • ${year} BY THE NUMBERS`, W / 2, 220);

  // Oversized Dramatic Numeral (Total Highlights Logged across their year)
  ctx.fillStyle = pal.ink;
  ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Memories, goals & milestones recorded", W / 2, 326);

  ctx.save();
  ctx.shadowColor = pal.auraA + "88";
  ctx.shadowBlur = 46;
  ctx.fillStyle = pal.ink;
  ctx.font = '800 270px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(String(stats.totalHighlights || 36), W / 2, 595);
  ctx.restore();

  ctx.fillStyle = pal.muted;
  ctx.font = '500 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${stats.goalsKept} goals kept · ${stats.projects.length} projects shipped · ${stats.funNotes.length + stats.photos.length} memories & frames`,
    W / 2,
    668
  );

  // Identity Grid: Word for Next Year + Primary Impact Metric
  ctx.textAlign = "left";
  const leftX = 92;
  const rightX = 568;
  const gridY = 815;

  ctx.strokeStyle = pal.ink + "38";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, gridY - 46);
  ctx.lineTo(W - leftX, gridY - 46);
  ctx.stroke();

  const topImpact = stats.impactMetrics[0] || { number: `${stats.sections.length}`, unit: "Chapters", label: "Recorded this year" };

  ctx.fillStyle = pal.muted;
  ctx.font = '700 24px "Space Mono", monospace';
  ctx.fillText("WORD FOR NEXT YEAR", leftX, gridY);
  ctx.fillText((topImpact.unit || "IMPACT").toUpperCase(), rightX, gridY);

  ctx.fillStyle = pal.ink;
  ctx.font = 'italic 400 72px "Instrument Serif", Georgia, serif';
  ctx.fillText(`“${stats.nextYearWord}”`, leftX, gridY + 76);

  ctx.font = '800 64px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, topImpact.number, 420), rightX, gridY + 74);

  ctx.fillStyle = pal.muted;
  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateText(ctx, topImpact.label || "", 420), rightX, gridY + 122);

  // Ranked Top 5 Defining Moments of the Year (horizontal editorial rules)
  const listY = 1090;
  ctx.fillStyle = pal.muted;
  ctx.font = '700 24px "Space Mono", monospace';
  ctx.fillText("FIVE DEFINING CHAPTERS", leftX, listY);

  const defining = [
    stats.goals[0] ? `Kept: ${stats.goals[0].title}` : null,
    stats.projects[0] ? `Shipped: ${stats.projects[0].title.split("—")[0].trim()}` : null,
    stats.books[0] ? `Read: ${stats.books[0].title.split(":")[0].trim()}` : null,
    stats.impactMetrics[0] ? `Impact: ${stats.impactMetrics[0].number} ${stats.impactMetrics[0].unit}` : null,
    stats.funNotes[0] ? `Memory: ${stats.funNotes[0].tag} — ${stats.funNotes[0].date}` : null
  ].filter(Boolean);

  defining.slice(0, 5).forEach((line, idx) => {
    const ry = listY + 78 + idx * 102;
    ctx.strokeStyle = pal.ink + "35";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(leftX, ry - 52);
    ctx.lineTo(W - leftX, ry - 52);
    ctx.stroke();

    ctx.fillStyle = pal.muted;
    ctx.font = '700 28px "Space Mono", monospace';
    ctx.fillText(`0${idx + 1}`, leftX, ry);

    ctx.fillStyle = pal.ink;
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateText(ctx, line, W - 260), leftX + 74, ry);
  });

  ctx.restore();
}

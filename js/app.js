/**
 * MUSIKA ’26 — Main Interactive Stage Controller, Section Renderer & Vinyl Disc Coordinator
 */

import { DEFAULT_MUSIKA_CONFIG } from "./config.js";
import { MusikaAudioEngine } from "./audio-engine.js";
import { renderSnapshotPoster } from "./snapshot-card.js?v=2";

const STORAGE_KEY = "musika_custom_config_v16";
const AUTH_TOKEN_KEY = "musika_auth_token_v1";

const PALETTE_PRESETS = {
  sunset: {
    bg: "#FFF6EC",
    bgGradient: "radial-gradient(circle at 18% 20%, #FFE2C8 0%, #FFF6EC 48%, #E8F0FF 100%)",
    text: "#16131A",
    muted: "#5A5260",
    accent: "#FF5A26",
    accentSecondary: "#2952FF",
    cardBg: "rgba(255, 255, 255, 0.78)",
    borderColor: "rgba(22, 19, 26, 0.12)",
    vinylColor: "#FF5A26"
  },
  neon: {
    bg: "#0D0B14",
    bgGradient: "radial-gradient(circle at 22% 22%, #2B124C 0%, #0D0B14 58%, #07060A 100%)",
    text: "#FAF8FF",
    muted: "#B5A8CC",
    accent: "#CCFF00",
    accentSecondary: "#FF2A85",
    cardBg: "rgba(255, 255, 255, 0.07)",
    borderColor: "rgba(204, 255, 0, 0.22)",
    vinylColor: "#CCFF00"
  },
  pastel: {
    bg: "#FFF5D6",
    bgGradient: "radial-gradient(circle at 20% 20%, #FFE3EE 0%, #FFF5D6 52%, #E2F6FF 100%)",
    text: "#1D1924",
    muted: "#5E5668",
    accent: "#FF3E8E",
    accentSecondary: "#00A8E8",
    cardBg: "#FFFFFF",
    borderColor: "rgba(29, 25, 36, 0.12)",
    vinylColor: "#FF3E8E"
  },
  emerald: {
    bg: "#102820",
    bgGradient: "radial-gradient(circle at 80% 18%, #224B3B 0%, #102820 55%, #091712 100%)",
    text: "#F3FAF6",
    muted: "#A6C4B5",
    accent: "#F4A261",
    accentSecondary: "#52B788",
    cardBg: "rgba(255, 255, 255, 0.08)",
    borderColor: "rgba(243, 250, 246, 0.15)",
    vinylColor: "#F4A261"
  },
  cosmic: {
    bg: "#17153B",
    bgGradient: "radial-gradient(circle at 75% 22%, #2E236C 0%, #17153B 55%, #0D0C22 100%)",
    text: "#F8FAFC",
    muted: "#B4BEE0",
    accent: "#5EEAD4",
    accentSecondary: "#C084FC",
    cardBg: "rgba(255, 255, 255, 0.08)",
    borderColor: "rgba(94, 234, 212, 0.2)",
    vinylColor: "#5EEAD4"
  }
};

class MusikaApp {
  constructor() {
    this.authToken = localStorage.getItem(AUTH_TOKEN_KEY) || "";
    this.currentUser = null; // { id, username, email, displayName }
    this.viewingUsername = this._getUrlUsername(); // null on default homepage portfolio, or 'maya' on /?u=maya
    this.isOwnerEditing = false; // True ONLY when logged in AND viewing your own /?u=username review

    this.config = structuredClone(DEFAULT_MUSIKA_CONFIG);
    this.audio = new MusikaAudioEngine();
    this.currentIndex = 0;
    this.isTransitioning = false;
    this.wheelAccumulator = 0;
    this.touchStartY = null;
    this.touchStartX = null;

    // Interactive sub-states
    this.activeGoalFilter = "all";
    this.activeGoalPage = 0;
    this.activeLearningTab = "skills";
    this.activeLearningPage = 0;
    this.activeSummaryMobileTab = "letter"; // 'letter' | 'tracklist' (used on mobile <= 860px)
    this.customSectionPages = {}; // { [sectionId]: pageIndex }
    this.activeMusicView = "rotation"; // 'rotation' | 'artists' | 'dna'
    this.activeArtistCardIndex = 0;
    this.isArtistCardFlipped = false;
    this.activeProjectIndex = 0;
    this.activePictureIndex = 0;
    this.funStreamPaused = false;
    this.isDiscPopoverOpen = false;
    this.toastTimer = null;

    // Year-in-Review Snapshot Poster Studio state
    this.snapshotMode = "chapter"; // 'chapter' | 'recap' | 'foil-highlight' | 'year-stats'
    this.snapshotPalette = "lime"; // 'lime' | 'periwinkle' | 'coral' | 'chapter'
    this.artworkUrlCache = new Map();

    this._cacheDOM();
    this._buildEqualizerBars();
    this._renderAll();
    this._bindGlobalEvents();
    this._bindAudioEvents();
    this._startVisualizerLoop();

    // Activate saved or URL-specified section immediately, then hydrate multi-tenant account & review from API
    const initialSec = this._getInitialSectionIndex();
    this.goToSection(initialSec, { initial: true, skipUrlSync: true });
    this._initMultiTenantSession();
  }

  _getUrlUsername() {
    const params = new URLSearchParams(window.location.search);
    const u = params.get("u") || params.get("user") || "";
    return u.trim().toLowerCase().replace(/^@+/, "") || null;
  }

  _getInitialSectionIndex() {
    const params = new URLSearchParams(window.location.search);
    if (params.has("sec")) {
      const s = parseInt(params.get("sec"), 10);
      if (!Number.isNaN(s) && s >= 0) return s;
    }
    const saved = parseInt(sessionStorage.getItem("musika_active_sec") || "0", 10);
    return !Number.isNaN(saved) && saved >= 0 ? saved : 0;
  }

  _syncViewUrlState() {
    const params = new URLSearchParams(window.location.search);
    if (this.viewingUsername) {
      params.set("u", this.viewingUsername);
    } else {
      params.delete("u");
    }
    if (this.currentIndex > 0) {
      params.set("sec", String(this.currentIndex));
    } else {
      params.delete("sec");
    }
    sessionStorage.setItem("musika_active_sec", String(this.currentIndex));

    if (this.isStudioOpen && this.isOwnerEditing) {
      params.set("studio", String(this.studioSelectedTarget));
      params.set("tab", String(this.studioActiveSubTab || "content"));
      sessionStorage.setItem("musika_studio_open", "1");
      sessionStorage.setItem("musika_studio_target", String(this.studioSelectedTarget));
      sessionStorage.setItem("musika_studio_tab", String(this.studioActiveSubTab || "content"));
    } else {
      params.delete("studio");
      params.delete("tab");
      sessionStorage.removeItem("musika_studio_open");
    }

    const qs = params.toString();
    const newUrl = qs ? `/?${qs}` : "/";
    if (window.location.pathname + window.location.search !== newUrl) {
      window.history.replaceState({}, "", newUrl);
    }
  }

  _restoreStudioStateAfterLoad() {
    if (!this.isOwnerEditing) return;
    const params = new URLSearchParams(window.location.search);
    const urlStudio = params.get("studio");
    const sessionOpen = sessionStorage.getItem("musika_studio_open") === "1";

    if (urlStudio !== null || sessionOpen) {
      const rawTarget = urlStudio !== null ? urlStudio : sessionStorage.getItem("musika_studio_target") || "0";
      const savedTab = params.get("tab") || sessionStorage.getItem("musika_studio_tab") || "content";
      this.studioActiveSubTab = ["content", "music", "design"].includes(savedTab) ? savedTab : "content";
      const parsedIdx = parseInt(rawTarget, 10);
      const target =
        rawTarget === "identity"
          ? "identity"
          : !Number.isNaN(parsedIdx) && this.config.sections[parsedIdx]
          ? parsedIdx
          : this.currentIndex;
      this._openPersonalStudioModal(target);
    }
  }

  _authHeaders(extra = {}) {
    const headers = { ...extra };
    // Legacy transition fallback if an older Bearer token still sits in localStorage
    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`;
    }
    return headers;
  }

  async _initMultiTenantSession() {
    // 1. Always validate HttpOnly cookie session (or legacy Bearer fallback)
    try {
      const res = await fetch("/api/auth/me", {
        credentials: "same-origin",
        headers: this._authHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          this.currentUser = data.user;
          this.mySavedReview = data.review || null;
        } else {
          this._clearAuth();
        }
      }
    } catch (e) {}

    // 2. If URL has ?u=<username>, load that user's review from Cloudflare D1 / API
    if (this.viewingUsername) {
      await this._loadUserReviewByHandle(this.viewingUsername);
    } else {
      // Root '/' always displays the canonical default portfolio in Read-Only mode
      this.isOwnerEditing = false;
      this.config = structuredClone(DEFAULT_MUSIKA_CONFIG);
      this._syncTopbarAuthUI();
      this._renderAll();
      this.goToSection(this.currentIndex, { initial: true });
    }
  }

  async _loadUserReviewByHandle(username) {
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(username)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.review && Array.isArray(data.review.sections)) {
          this.config = data.review;
          this.viewingUsername = data.username;
          this.isOwnerEditing = Boolean(
            this.currentUser && this.currentUser.username === data.username
          );
          this._syncTopbarAuthUI();
          this._renderAll();
          const savedIdx = Math.min(this._getInitialSectionIndex(), Math.max(0, this.config.sections.length - 1));
          this.goToSection(savedIdx, { initial: true, skipUrlSync: true });
          this._restoreStudioStateAfterLoad();
          this._syncViewUrlState();
          return;
        }
      }
    } catch (e) {}

    // If user handle not found, fall back gracefully to default portfolio
    this.viewingUsername = null;
    this.isOwnerEditing = false;
    window.history.replaceState({}, "", "/");
    this.config = structuredClone(DEFAULT_MUSIKA_CONFIG);
    this._syncTopbarAuthUI();
    this._renderAll();
    this.goToSection(0, { initial: true });
  }

  _clearAuth() {
    this.authToken = "";
    this.currentUser = null;
    this.isOwnerEditing = false;
    localStorage.removeItem(AUTH_TOKEN_KEY);
  }

  async _saveConfig() {
    if (!this.isOwnerEditing || !this.currentUser) return;
    try {
      localStorage.setItem(`${STORAGE_KEY}_${this.currentUser.username}`, JSON.stringify(this.config));
      await fetch("/api/reviews", {
        method: "PUT",
        credentials: "same-origin",
        headers: this._authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ review: this.config })
      });
    } catch (e) {}
  }

  _syncTopbarAuthUI() {
    if (this.topbarTitleEl && this.config?.meta?.title) {
      this.topbarTitleEl.textContent = this.config.meta.title;
    }

    if (this.isOwnerEditing && this.currentUser) {
      // Logged-in user viewing & editing their own review
      this.ownerModePill.hidden = false;
      this.ownerModePill.textContent = `● @${this.currentUser.username} • Studio`;
      if (this.openLoginBtn) this.openLoginBtn.hidden = true;
      this.openAuthBtn.hidden = true;
      this.openStudioBtn.hidden = false;
      this.openBuilderBtn.hidden = false;
      this.shareReviewBtn.hidden = false;
      this.shareReviewBtnLabel.textContent = `Share @${this.currentUser.username} ↗`;
      this.logoutBtn.hidden = false;
    } else if (this.currentUser && !this.viewingUsername) {
      // Logged-in user viewing the default homepage portfolio
      this.ownerModePill.hidden = false;
      this.ownerModePill.textContent = `Featured Pressing`;
      if (this.openLoginBtn) this.openLoginBtn.hidden = true;
      this.openAuthBtn.hidden = false;
      this.openAuthBtnLabel.textContent = `My Review (@${this.currentUser.username}) →`;
      this.openStudioBtn.hidden = true;
      this.openBuilderBtn.hidden = true;
      this.shareReviewBtn.hidden = true;
      this.logoutBtn.hidden = false;
    } else if (this.viewingUsername) {
      // Visitor viewing someone else's shared /?u=username review
      this.ownerModePill.hidden = false;
      this.ownerModePill.textContent = `@${this.viewingUsername}’s Edition`;
      if (this.openLoginBtn) this.openLoginBtn.hidden = Boolean(this.currentUser);
      this.openAuthBtn.hidden = false;
      this.openAuthBtnLabel.textContent = this.currentUser
        ? `My Review (@${this.currentUser.username}) →`
        : `Create Your Own ↗`;
      this.openStudioBtn.hidden = true;
      this.openBuilderBtn.hidden = true;
      this.shareReviewBtn.hidden = false;
      this.shareReviewBtnLabel.textContent = `Copy Link ↗`;
      this.logoutBtn.hidden = !this.currentUser;
    } else {
      // Visitor on the root default portfolio
      this.ownerModePill.hidden = true;
      if (this.openLoginBtn) this.openLoginBtn.hidden = false;
      this.openAuthBtn.hidden = false;
      this.openAuthBtnLabel.textContent = `Create Your Own ↗`;
      this.openStudioBtn.hidden = true;
      this.openBuilderBtn.hidden = true;
      this.shareReviewBtn.hidden = true;
      this.logoutBtn.hidden = true;
    }
  }

  _cacheDOM() {
    this.stageEl = document.getElementById("musika-stage");
    this.chromaticAuraEl = document.getElementById("chromatic-aura-backdrop");
    this.topbarTitleEl = document.getElementById("topbar-title");
    this.tracklistNavEl = document.getElementById("tracklist-nav");
    this.chapterPillEl = document.getElementById("topbar-chapter-pill");
    this.prevBtn = document.getElementById("prev-section-btn");
    this.nextBtn = document.getElementById("next-section-btn");
    this.nextTeaserEl = document.getElementById("next-track-teaser");
    this.openSnapshotBtn = document.getElementById("open-snapshot-btn");

    // Wrapped Snapshot Poster Modal DOM
    this.snapshotModal = document.getElementById("snapshot-modal");
    this.snapshotCanvas = document.getElementById("snapshot-poster-canvas");
    this.closeSnapshotModalBtn = document.getElementById("close-snapshot-modal-btn");
    this.snapshotDownloadBtn = document.getElementById("snapshot-download-btn");
    this.snapshotCopyLinkBtn = document.getElementById("snapshot-copy-link-btn");

    // Mobile Chapters & Account Sheet DOM
    this.mobileMenuBtn = document.getElementById("mobile-menu-btn");
    this.mobileMenuSheet = document.getElementById("mobile-menu-sheet");
    this.closeMobileSheetBtn = document.getElementById("close-mobile-sheet-btn");
    this.mobileSheetActionsEl = document.getElementById("mobile-sheet-actions");
    this.mobileSheetChaptersEl = document.getElementById("mobile-sheet-chapters");

    // Multi-User Auth & Owner Controls in Topbar
    this.ownerModePill = document.getElementById("owner-mode-pill");
    this.openLoginBtn = document.getElementById("open-login-btn");
    this.openAuthBtn = document.getElementById("open-auth-btn");
    this.openAuthBtnLabel = document.getElementById("open-auth-btn-label");
    this.openStudioBtn = document.getElementById("open-studio-btn");
    this.shareReviewBtn = document.getElementById("share-review-btn");
    this.shareReviewBtnLabel = document.getElementById("share-review-btn-label");
    this.logoutBtn = document.getElementById("logout-btn");

    this.authModal = document.getElementById("auth-modal");
    this.authModalTitle = document.getElementById("auth-modal-title");
    this.closeAuthModalBtn = document.getElementById("close-auth-modal-btn");
    this.authErrorBanner = document.getElementById("auth-error-banner");
    this.signupForm = document.getElementById("signup-form");
    this.loginForm = document.getElementById("login-form");
    this.backToTemplateBtn = document.getElementById("back-to-template-btn");

    // Full-Page Musika Studio Editor Workspace DOM
    this.personalStudioModal = document.getElementById("musika-studio-page");
    this.closeStudioPageBtn = document.getElementById("close-studio-page-btn");
    this.studioHandleLabel = document.getElementById("studio-handle-label");
    this.studioSaveIndicator = document.getElementById("studio-save-indicator");
    this.studioSelectIdentityBtn = document.getElementById("studio-select-identity-btn");
    this.studioAddChapterBtn = document.getElementById("studio-add-chapter-btn");
    this.studioChapterListEl = document.getElementById("studio-chapter-list");
    this.studioMainCanvasEl = document.getElementById("studio-main-canvas");
    this.studioSaveAllBtn = document.getElementById("studio-save-all-btn");
    this.studioExportJsonBtn = document.getElementById("studio-export-json-btn");
    this.studioTopbarResetBtn = document.getElementById("studio-topbar-reset-btn");
    this.viewDefaultPortfolioBtn = document.getElementById("view-default-portfolio-btn");

    // Reset Confirmation Modal DOM
    this.resetConfirmModal = document.getElementById("reset-confirm-modal");
    this.closeResetConfirmBtn = document.getElementById("close-reset-confirm-btn");
    this.cancelResetConfirmBtn = document.getElementById("cancel-reset-confirm-btn");
    this.confirmResetDefaultBtn = document.getElementById("confirm-reset-default-btn");
    this.studioSelectedTarget = "identity"; // 'identity' or integer section index
    this.studioActiveSubTab = "content"; // 'content' | 'music' | 'design'
    this.studioActiveLearningTabIdx = 0;
    this.isStudioOpen = false;

    // Floating Vinyl Disc & Popover DOM
    this.vinylBtn = document.getElementById("floating-vinyl-btn");
    this.popoverCard = document.getElementById("disc-popover-card");
    this.closePopoverBtn = document.getElementById("close-popover-btn");
    this.progressRing = document.getElementById("vinyl-progress-ring");
    this.vinylCenterImg = document.getElementById("vinyl-center-img");
    this.toastEl = document.getElementById("disc-track-toast");
    this.toastSongEl = document.getElementById("toast-song-title");

    this.popoverChip = document.getElementById("popover-section-chip");
    this.popoverEngineBadge = document.getElementById("popover-engine-badge");
    this.popoverCoverImg = document.getElementById("popover-cover-img");
    this.sleeveFallbackIcon = document.getElementById("sleeve-fallback-icon");
    this.popoverSongTitle = document.getElementById("popover-song-title");
    this.popoverSongArtist = document.getElementById("popover-song-artist");
    this.popoverSongAlbum = document.getElementById("popover-song-album");
    this.popoverLyric = document.getElementById("popover-lyric");
    this.popoverStory = document.getElementById("popover-story");
    this.popoverEqualizer = document.getElementById("popover-equalizer");

    this.scrubSlider = document.getElementById("audio-scrub-slider");
    this.timeCurrentEl = document.getElementById("audio-time-current");
    this.timeTotalEl = document.getElementById("audio-time-total");
    this.popoverPlayBtn = document.getElementById("popover-play-btn");
    this.popoverPlayIcon = document.getElementById("popover-play-icon");
    this.popoverPlayText = document.getElementById("popover-play-text");
    this.popoverMuteBtn = document.getElementById("popover-mute-btn");
    this.quickMuteBtn = document.getElementById("quick-mute-btn");
    this.quickMuteIcon = document.getElementById("quick-mute-icon");
    this.volumeSlider = document.getElementById("audio-volume-slider");
    this.localFileInput = document.getElementById("local-audio-file-input");

    // Modals
    this.builderModal = document.getElementById("builder-modal");
    this.openBuilderBtn = document.getElementById("open-builder-btn");
    this.closeBuilderBtn = document.getElementById("close-builder-btn");
    this.addSectionForm = document.getElementById("add-section-form");
    this.resetDefaultsBtn = document.getElementById("reset-default-sections-btn");
    this.exportConfigBtn = document.getElementById("export-config-btn");

    this.funNoteModal = document.getElementById("fun-note-modal");
    this.closeFunNoteBtn = document.getElementById("close-fun-note-btn");
    this.addFunNoteForm = document.getElementById("add-fun-note-form");

    this.picturesModal = document.getElementById("pictures-modal");
    this.closePicturesModalBtn = document.getElementById("close-pictures-modal-btn");
    this.addPictureForm = document.getElementById("add-picture-form");
  }

  _buildEqualizerBars() {
    this.popoverEqualizer.innerHTML = "";
    this.eqBars = [];
    for (let i = 0; i < 16; i++) {
      const bar = document.createElement("div");
      bar.className = "eq-bar";
      this.popoverEqualizer.appendChild(bar);
      this.eqBars.push(bar);
    }
  }

  /* ==========================================================================
     RENDER TRACKLIST RAIL & ALL FULL-VIEWPORT SECTIONS
     ========================================================================== */
  _renderAll() {
    this._renderTracklistNav();
    this.stageEl.innerHTML = "";

    this.config.sections.forEach((sec, index) => {
      const sectionEl = document.createElement("section");
      sectionEl.className = "musika-section";
      sectionEl.id = `section-${sec.id}`;
      sectionEl.dataset.index = index;

      const propsHtml = this._renderFloatingProps(sec.floatingProps || []);
      const bodyHtml = this._renderSectionBody(sec, index);

      sectionEl.innerHTML = `
        <div class="floating-props-layer">${propsHtml}</div>
        <div class="section-inner">
          ${sec.type !== "intro" ? this._renderStandardHeader(sec) : ""}
          ${bodyHtml}
        </div>
      `;

      this.stageEl.appendChild(sectionEl);
    });

    this._bindSectionInteractions();
    this._updateSlidePositions();
  }

  _renderTracklistNav() {
    this.tracklistNavEl.innerHTML = this.config.sections
      .map(
        (sec, idx) => `
        <button
          class="track-dot-btn ${idx === this.currentIndex ? "active" : ""}"
          data-goto="${idx}"
          type="button"
          title="${this._esc(sec.number)}. ${this._esc(sec.title)} (${this._esc(sec.track?.title)} — ${this._esc(sec.track?.artist)})"
        >
          <span>${this._esc(sec.number)}</span>
          <span class="dot-title">${this._esc(sec.title)}</span>
        </button>
      `
      )
      .join("");
  }

  _renderFloatingProps(props) {
    const allowedKinds = new Set(["stamp", "ticket", "doodle-star", "doodle-wave", "tape-counter"]);
    return props
      .map((p, i) => {
        const kind = allowedKinds.has(p.kind) ? p.kind : "stamp";
        const x = this._safeNum(p.x, 0, 96, 8);
        const y = this._safeNum(p.y, 0, 94, 18);
        const rot = this._safeNum(p.rot, -45, 45, 0);
        let svgGraphic = "";
        if (kind === "doodle-star") {
          svgGraphic = `<svg class="prop-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"/></svg>`;
        } else if (kind === "doodle-wave") {
          svgGraphic = `<svg class="prop-svg" width="18" height="12" viewBox="0 0 28 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 7C5 2 8 12 11 7C14 2 17 12 20 7C23 2 25 9 26 7"/></svg>`;
        } else if (kind === "ticket") {
          svgGraphic = `<svg class="prop-svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z"/><line x1="9" y1="3" x2="9" y2="15" stroke-dasharray="2 2"/></svg>`;
        } else if (kind === "tape-counter") {
          svgGraphic = `<span class="prop-counter-dot"></span>`;
        } else {
          svgGraphic = `<span class="prop-stamp-mark">●</span>`;
        }

        return `
        <div
          class="floating-prop floating-prop--${kind}"
          style="left:${x}%; top:${y}%; transform:rotate(${rot}deg); animation-delay:${i * 0.7}s;"
          title="Click to spin"
        >
          ${svgGraphic}
          <span class="prop-label">${this._esc(p.label || "")}</span>
        </div>
      `;
      })
      .join("");
  }

  _renderStandardHeader(sec) {
    return `
      <div class="section-header-bar">
        <div>
          <div class="section-eyebrow">
            <span>${this._esc(sec.category || `Track ${sec.number}`)}</span>
          </div>
          <h1 class="section-title">${this._esc(sec.title)}</h1>
          <p class="section-subtitle">${this._esc(sec.subtitle)}</p>
        </div>
        <button class="section-soundtrack-pill js-open-disc-popover" type="button" title="Click to inspect section soundtrack">
          <span class="micro-eq-bars" aria-hidden="true">
            <span></span><span></span><span></span><span></span>
          </span>
          <span>${this._esc(sec.track?.title)} — <strong>${this._esc(sec.track?.artist)}</strong></span>
        </button>
      </div>
    `;
  }

  _renderSectionBody(sec) {
    switch (sec.type) {
      case "intro":
        return this._renderIntroSection(sec);
      case "goals":
        return this._renderGoalsSection(sec);
      case "music":
        return this._renderMusicSection(sec);
      case "learning":
        return this._renderLearningSection(sec);
      case "projects":
        return this._renderProjectsSection(sec);
      case "impact":
        return this._renderImpactSection(sec);
      case "fun":
        return this._renderFunSection(sec);
      case "pictures":
        return this._renderPicturesSection(sec);
      case "summary":
        return this._renderSummarySection(sec);
      default:
        return this._renderCustomSection(sec);
    }
  }

  /* --------------------------------------------------------------------------
     01. INTRODUCTION SECTION (VINYL SLEEVE JACKET & EDITORIAL LINER NOTES)
     -------------------------------------------------------------------------- */
  _renderIntroSection(sec) {
    const c = sec.content || {};
    const headlineItalic = c.headlineItalic || c.heroHeading || "A Year in";
    const headlineBold = c.headlineBold || c.heroHeadingAccent || "Full Volume.";
    const linerItems = c.linerIndex || [
      `${this.config.sections.length} Chapters`,
      `${this.config.sections.length} Soundtracks`,
      "33⅓ RPM LP"
    ];
    return `
      <div class="intro-grid">
        <div class="intro-hero-copy">
          <div class="intro-catalog-line">
            <span class="intro-catalog-tag">${this._esc(c.badge || c.greetingPill || "ANNUAL PRESSING • CAT. NO. MSK-26")}</span>
          </div>
          <h1 class="intro-display-title">
            <em>${this._esc(headlineItalic)}</em><br />
            ${this._esc(headlineBold)}
          </h1>
          <p class="intro-lead">${this._esc(c.bioParagraph || "")}</p>

          <div class="intro-cta-row">
            <button class="btn-drop-needle" id="hero-drop-needle-btn" type="button">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>
              <span>Drop the Needle</span>
              <small style="opacity:0.85;font-weight:500;">(“${this._esc(sec.track?.title)}”)</small>
            </button>
            <button class="btn-explore-chapters" id="hero-start-journey-btn" type="button">
              <span>Turn to Track 02</span>
              <span>↓</span>
            </button>
          </div>

          <div class="intro-liner-strip">
            ${linerItems.map((item) => `<span class="liner-strip-item">${this._esc(item)}</span>`).join('<span class="liner-strip-sep">•</span>')}
          </div>
        </div>

        <div class="intro-jacket-showcase">
          <div class="lp-jacket-assembly js-open-disc-popover" title="Click to open turntable sleeve">
            <div class="lp-cardboard-sleeve">
              <div class="lp-sleeve-spine"></div>
              <div class="lp-sleeve-top-meta">
                <span>SIDE A • TRACK 01</span>
                <span>STEREO</span>
              </div>
              <div class="lp-sleeve-art-frame">
                <img class="lp-sleeve-cover-img" id="hero-sleeve-cover" src="" alt="" hidden />
                <div class="lp-sleeve-art-placeholder">
                  <span>${this._esc(this.config.meta?.year || "2026")}</span>
                </div>
              </div>
              <div class="lp-sleeve-title-block">
                <h2 class="callout-song">“${this._esc(sec.track?.title)}”</h2>
                <div class="callout-artist">${this._esc(sec.track?.artist)}</div>
              </div>
            </div>

            <div class="lp-sliding-vinyl-disc">
              <div class="lp-vinyl-grooves"></div>
              <div class="lp-vinyl-center">
                <img class="hero-vinyl-cover" id="hero-intro-cover" src="" alt="" hidden />
                <div class="lp-vinyl-hole"></div>
              </div>
            </div>
          </div>

          <div class="lp-liner-caption">
            <p>“${this._esc(sec.track?.story)}”</p>
            <div class="lp-liner-meta-row">
              ${(c.vibeStickers || [])
                .map((s) => `<span class="lp-meta-tag">${this._esc(s)}</span>`)
                .join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     02. YEAR IN GOALS SECTION (EDITORIAL FIELD LEDGER WITH AUTO PAGINATION)
     -------------------------------------------------------------------------- */
  _renderLedgerPagination(kind, page, totalPages, startIdx, endIdx, totalItems, sectionId = "") {
    if (totalPages <= 1) return "";
    const pagesHtml = Array.from({ length: totalPages }, (_, idx) => {
      return `<button class="ledger-page-num ${idx === page ? "active" : ""}" data-ledger-kind="${kind}" data-ledger-sec="${this._escapeAttr(sectionId)}" data-ledger-page="${idx}" type="button">${String(idx + 1).padStart(2, "0")}</button>`;
    }).join("");

    return `
      <div class="ledger-pagination-bar" role="navigation" aria-label="Ledger pages">
        <span class="ledger-page-meta">
          SHOWING ${String(startIdx + 1).padStart(2, "0")}–${String(endIdx).padStart(2, "0")} OF ${String(totalItems).padStart(2, "0")}
        </span>
        <div class="ledger-page-controls">
          <button class="ledger-page-btn" data-ledger-kind="${kind}" data-ledger-sec="${this._escapeAttr(sectionId)}" data-ledger-page="${page - 1}" type="button" ${page <= 0 ? "disabled" : ""}>← Prev</button>
          <div class="ledger-page-dots">${pagesHtml}</div>
          <button class="ledger-page-btn" data-ledger-kind="${kind}" data-ledger-sec="${this._escapeAttr(sectionId)}" data-ledger-page="${page + 1}" type="button" ${page >= totalPages - 1 ? "disabled" : ""}>Next →</button>
        </div>
      </div>
    `;
  }

  _renderGoalsSection(sec) {
    const goals = sec.content.goals || [];
    const filtered =
      this.activeGoalFilter === "all"
        ? goals
        : goals.filter((g) => g.status === this.activeGoalFilter);

    const perPage = 6;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    if (this.activeGoalPage >= totalPages) this.activeGoalPage = totalPages - 1;
    if (this.activeGoalPage < 0) this.activeGoalPage = 0;

    const startIdx = this.activeGoalPage * perPage;
    const pageItems = filtered.slice(startIdx, startIdx + perPage);
    const endIdx = startIdx + pageItems.length;

    return `
      <div class="goals-toolbar">
        <p class="goals-pull-quote">
          “${this._esc(sec.content.pullQuote || "Promises kept, habits built, and detours worth taking.")}”
        </p>

        <div class="goals-filter-pills">
          <button class="filter-pill-btn ${this.activeGoalFilter === "all" ? "active" : ""}" data-goal-filter="all" type="button">
            All (${goals.length})
          </button>
          <button class="filter-pill-btn ${this.activeGoalFilter === "crushed" ? "active" : ""}" data-goal-filter="crushed" type="button">
            Kept
          </button>
          <button class="filter-pill-btn ${this.activeGoalFilter === "progress" ? "active" : ""}" data-goal-filter="progress" type="button">
            In Motion
          </button>
          <button class="filter-pill-btn ${this.activeGoalFilter === "pivot" ? "active" : ""}" data-goal-filter="pivot" type="button">
            Plot Twists
          </button>
        </div>
      </div>

      <div class="goals-ledger-grid">
        ${pageItems
          .map((g, i) => {
            const safeStatus = ["crushed", "progress", "pivot"].includes(g.status) ? g.status : "crushed";
            return `
          <article class="goal-ledger-card">
            <div class="goal-ledger-top">
              <div class="goal-ledger-index-group">
                <span class="goal-ledger-num">${this._esc(g.index || String(startIdx + i + 1).padStart(2, "0"))}</span>
                <span class="goal-ledger-cat">${this._esc(g.category)} • ${this._esc(g.month)}</span>
              </div>
              <span class="goal-ink-stamp stamp-${safeStatus}">${this._esc(g.statusLabel)}</span>
            </div>
            <h3 class="goal-ledger-title">${this._esc(g.title)}</h3>
            <p class="goal-ledger-note">${this._esc(g.note)}</p>
          </article>
        `;
          })
          .join("")}
      </div>

      ${this._renderLedgerPagination("goals", this.activeGoalPage, totalPages, startIdx, endIdx, filtered.length)}
    `;
  }

  /* --------------------------------------------------------------------------
     03. YEAR IN MUSIC SECTION (WRAPPED STUDIO: HEAVY ROTATION + FOIL DECK + SOUND DNA)
     -------------------------------------------------------------------------- */
  _getMusicEnrichedContent(sec) {
    const c = sec.content || {};
    const defaultMusic = DEFAULT_MUSIKA_CONFIG.sections.find((s) => s.type === "music")?.content || {};
    const topTracks = c.topTracks || defaultMusic.topTracks || [];

    // Backward-compatible Artist Foil Cards: derive from topArtists if older user config lacks topArtistCards
    let artistCards = c.topArtistCards;
    if (!Array.isArray(artistCards) || !artistCards.length) {
      const names = (c.topArtists && c.topArtists.length ? c.topArtists : defaultMusic.topArtists || []).slice(0, 5);
      const ordinals = ["1ST TOP ARTIST", "2ND TOP ARTIST", "3RD TOP ARTIST", "4TH TOP ARTIST", "5TH TOP ARTIST"];
      const pcts = ["0.1%", "0.5%", "0.5%", "0.8%", "1%"];
      const serials = ["802", "724", "786", "783", "718"];
      const mins = ["4,820 min", "3,410 min", "2,980 min", "2,190 min", "1,640 min"];
      artistCards = names.map((name, i) => {
        const matchedTrack = topTracks.find((t) =>
          String(t.artist || "").toLowerCase().includes(String(name).toLowerCase())
        );
        return {
          rank: i + 1,
          rankLabel: ordinals[i] || `#${i + 1} ARTIST`,
          name,
          topFanPct: pcts[i] || "1%",
          minutes: mins[i] || "1,200 min",
          serial: serials[i] || String(700 + i * 17),
          finish: i % 2 === 1 ? "obsidian" : "iridescent",
          topSong: matchedTrack?.title || sec.track?.title || "",
          searchQuery: matchedTrack?.searchQuery || `${name} ${matchedTrack?.title || ""}`.trim(),
          youtubeId: matchedTrack?.youtubeId || "",
          startSec: matchedTrack?.startSec || 45,
          note: `One of the defining voices in your ${this.config.meta?.year || "2026"} rotation.`
        };
      });
    }

    const soundDna = {
      ...(defaultMusic.soundDna || {}),
      ...(c.soundDna || {})
    };
    if (!Array.isArray(soundDna.topGenres) || !soundDna.topGenres.length) {
      soundDna.topGenres = defaultMusic.soundDna?.topGenres || ["Folk Pop", "Alt-Pop", "UK Rap", "Indie Folk"];
    }

    return {
      stats: c.stats || defaultMusic.stats || [],
      topTracks,
      topArtists: c.topArtists || artistCards.map((a) => a.name),
      artistCards,
      soundDna
    };
  }

  _hydrateMusicArtwork(sec) {
    if (!sec || sec.type !== "music") return;
    const { topTracks, artistCards } = this._getMusicEnrichedContent(sec);
    const queries = new Map();
    topTracks.forEach((t) => {
      if (t.searchQuery) queries.set(t.searchQuery, { title: t.title, artist: t.artist, searchQuery: t.searchQuery });
    });
    artistCards.forEach((a) => {
      if (a.searchQuery) queries.set(a.searchQuery, { title: a.topSong || a.name, artist: a.name, searchQuery: a.searchQuery });
    });

    queries.forEach(async (trackObj, key) => {
      if (this.artworkUrlCache.has(key)) return;
      this.artworkUrlCache.set(key, ""); // mark in-flight
      try {
        const meta = await this.audio.resolveItunesTrack(trackObj);
        if (meta && meta.artworkUrl) {
          this.artworkUrlCache.set(key, meta.artworkUrl);
          // Patch any rendered image tags waiting for this artwork without disrupting animations
          document.querySelectorAll(`[data-art-query="${CSS.escape(key)}"]`).forEach((imgEl) => {
            imgEl.src = meta.artworkUrl;
            imgEl.hidden = false;
            const fallback = imgEl.parentElement?.querySelector(".art-fallback-glyph");
            if (fallback) fallback.hidden = true;
          });
        }
      } catch (e) {}
    });
  }

  _renderMusicSection(sec) {
    const { stats, topTracks, topArtists, artistCards, soundDna } = this._getMusicEnrichedContent(sec);
    const year = this.config.meta?.year || "2026";

    if (this.activeArtistCardIndex >= artistCards.length) {
      this.activeArtistCardIndex = 0;
    }

    // Trigger non-blocking iTunes artwork enrichment
    setTimeout(() => this._hydrateMusicArtwork(sec), 60);

    const tabsHtml = `
      <div class="music-wrapped-bar">
        <div class="music-mode-tabs" role="tablist" aria-label="Year in Music views">
          <button class="music-mode-tab ${this.activeMusicView === "rotation" ? "active" : ""}" data-music-view="rotation" type="button">
            <span>01</span> Heavy Rotation
          </button>
          <button class="music-mode-tab ${this.activeMusicView === "artists" ? "active" : ""}" data-music-view="artists" type="button">
            <span>02</span> Artist Foil Deck
          </button>
          <button class="music-mode-tab ${this.activeMusicView === "dna" ? "active" : ""}" data-music-view="dna" type="button">
            <span>03</span> Sound DNA
          </button>
        </div>
        <button class="music-share-mini-btn js-open-snapshot" data-snap-preset="chapter" type="button" title="Export a Year-in-Review story card for this chapter">
          ✦ Share Card
        </button>
      </div>
    `;

    // VIEW 2: COLLECTIBLE HOLOGRAPHIC ARTIST FOIL DECK (WRAPPED 2026 SIGNATURE)
    if (this.activeMusicView === "artists") {
      const card = artistCards[this.activeArtistCardIndex] || artistCards[0];
      const cachedArt = this.artworkUrlCache.get(card.searchQuery) || "";
      const isObsidian = card.finish === "obsidian";

      return `
        ${tabsHtml}
        <div class="foil-deck-stage-grid">
          <div class="foil-deck-interactive-col">
            <div class="foil-deck-stack" data-active-rank="${card.rank}">
              <div class="foil-stack-ghost foil-stack-ghost-2" aria-hidden="true"></div>
              <div class="foil-stack-ghost foil-stack-ghost-1" aria-hidden="true"></div>

              ${
                card.rank === 1
                  ? `<span class="foil-sparkle foil-sparkle-tl" aria-hidden="true">✦</span>
                     <span class="foil-sparkle foil-sparkle-tr" aria-hidden="true">✦</span>
                     <span class="foil-sparkle foil-sparkle-br" aria-hidden="true">✦</span>`
                  : ""
              }

              <div class="foil-card-perspective" id="active-foil-card-wrap">
                <div class="foil-card-3d ${isObsidian ? "foil-obsidian" : "foil-iridescent"} ${this.isArtistCardFlipped ? "is-flipped" : ""}" id="active-foil-card" role="button" tabindex="0" aria-label="Tap to flip ${card.name} collectible card">
                  <!-- FRONT FACE -->
                  <div class="foil-card-face foil-card-front">
                    <div class="foil-glitter-layer" aria-hidden="true"></div>
                    <div class="foil-sheen-layer" aria-hidden="true"></div>

                    <div class="foil-card-main">
                      <div class="foil-medallion-ring">
                        <img
                          class="foil-medallion-img"
                          data-art-query="${this._escapeAttr(card.searchQuery || "")}"
                          src="${this._escapeAttr(cachedArt)}"
                          alt="${this._escapeAttr(card.name)}"
                          ${cachedArt ? "" : "hidden"}
                        />
                        <div class="art-fallback-glyph foil-medallion-fallback" ${cachedArt ? "hidden" : ""}>
                          <span>#${card.rank}</span>
                          <small>${this._escapeAttr((card.name || "M").slice(0, 2).toUpperCase())}</small>
                        </div>
                      </div>

                      <div class="foil-artist-name">${this._esc(card.name)}</div>

                      <div class="foil-divider"></div>
                      <div class="foil-stats-footer">
                        <div class="foil-stat-cell">
                          <span class="foil-stat-k">TOP FAN %</span>
                          <strong class="foil-stat-v">${this._esc(card.topFanPct || "0.5%")}</strong>
                        </div>
                        <div class="foil-stat-cell">
                          <span class="foil-stat-k">TIME LISTENED</span>
                          <strong class="foil-stat-v">${this._esc(card.minutes || "2,400 min")}</strong>
                        </div>
                      </div>
                    </div>

                    <div class="foil-card-spine">
                      <div class="foil-spine-brand">
                        <span class="foil-spine-dot"></span>
                        <span>${this._esc(year)} MUSIKA</span>
                      </div>
                      <span class="foil-spine-rank">${this._esc(card.rankLabel || `#${card.rank} ARTIST`)}</span>
                      <span class="foil-spine-serial">${this._esc(card.serial || "802")}</span>
                    </div>
                  </div>

                  <!-- BACK FACE (LINER NOTES & AUDIO CUE) -->
                  <div class="foil-card-face foil-card-back">
                    <div class="foil-back-top">
                      <span class="foil-back-eyebrow">${this._esc(card.rankLabel || `TOP ARTIST #${card.rank}`)}</span>
                      <span class="foil-back-serial">CAT. #${this._esc(card.serial || "802")}</span>
                    </div>
                    <h3 class="foil-back-artist">${this._esc(card.name)}</h3>
                    <p class="foil-back-note">“${this._esc(card.note || "Defined the soundtrack of this year.")}”</p>
                    <div class="foil-back-meta">
                      <div>
                        <span>SIGNATURE TRACK</span>
                        <strong>${this._esc(card.topSong || "Heavy Rotation")}</strong>
                      </div>
                      <div>
                        <span>LISTENING SHARE</span>
                        <strong>Top ${this._esc(card.topFanPct || "0.5%")} • ${this._esc(card.minutes || "2,400 min")}</strong>
                      </div>
                    </div>
                    <button
                      class="foil-back-spin-btn"
                      data-foil-spin="true"
                      data-preview-query="${this._esc(card.searchQuery || "")}"
                      data-preview-yt="${this._esc(card.youtubeId || "")}"
                      data-preview-start="${this._safeNum(card.startSec, 0, 600, 45)}"
                      data-preview-title="${this._esc(card.topSong || card.name)}"
                      data-preview-artist="${this._esc(card.name)}"
                      type="button"
                    >
                      ▶ Spin “${this._esc(card.topSong || card.name)}”
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div class="foil-gesture-hint">Click card to flip • Use deck switcher to deal next</div>
          </div>

          <div class="foil-deck-info-col">
            <div class="foil-rank-eyebrow">COLLECTIBLE FOIL DECK • #${this._esc(card.rank)} OF 0${artistCards.length}</div>
            <h2 class="foil-side-headline">${this._esc(card.name)}</h2>
            <p class="foil-side-copy">${this._esc(card.note || `Spent ${card.minutes} spinning ${card.name} this year.`)}</p>

            <div class="foil-deck-selector-list">
              ${artistCards
                .map(
                  (a, idx) => `
                <button class="foil-roster-row ${idx === this.activeArtistCardIndex ? "active" : ""}" data-artist-card-idx="${idx}" type="button">
                  <span class="foil-roster-num">#${this._esc(a.rank)}</span>
                  <span class="foil-roster-name">${this._esc(a.name)}</span>
                  <span class="foil-roster-pct">Top ${this._esc(a.topFanPct || "1%")}</span>
                </button>
              `
                )
                .join("")}
            </div>

            <div class="foil-deck-controls">
              <button class="btn-pill" id="prev-foil-card-btn" type="button">← Prev Card</button>
              <button class="btn-pill" id="flip-foil-card-btn" type="button">↻ ${this.isArtistCardFlipped ? "Show Front" : "Flip Card"}</button>
              <button class="btn-pill" id="next-foil-card-btn" type="button" style="background:var(--sec-accent);color:#111;border-color:var(--sec-accent);">Next Card →</button>
            </div>
          </div>
        </div>
      `;
    }

    // VIEW 3: SOUND DNA (LISTENING AGE + SOUND STATUS + LISTENING PLACE + FIRST SONG + TOP GENRES)
    if (this.activeMusicView === "dna") {
      return `
        ${tabsHtml}
        <div class="sound-dna-grid">
          <div class="dna-hero-age-card">
            <span class="dna-eyebrow">MY LISTENING AGE</span>
            <div class="dna-big-age">${this._esc(soundDna.listeningAge || "64")}</div>
            <p class="dna-sub-note">${this._esc(soundDna.listeningAgeNote || "")}</p>
            <div class="dna-first-song-strip">
              <span class="dna-eyebrow">FIRST SONG OF ${this._esc(year)}</span>
              <strong>${this._esc(soundDna.firstSongTitle || "Youth")} <em>— ${this._esc(soundDna.firstSongArtist || "Glass Animals")}</em></strong>
              <small>${this._esc(soundDna.firstSongTime || "On 1 January")}</small>
            </div>
          </div>

          <div class="dna-identity-col">
            <div class="dna-status-card">
              <div class="dna-status-emblem" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="4" y="11" width="16" height="10" rx="4"/>
                  <path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>
                  <circle cx="12" cy="16" r="1.4" fill="currentColor"/>
                </svg>
              </div>
              <div>
                <span class="dna-eyebrow">MY SOUND STATUS</span>
                <h3 class="dna-card-title">${this._esc(soundDna.soundStatus || "Open Relationship")}</h3>
                <p class="dna-sub-note">${this._esc(soundDna.soundStatusNote || "")}</p>
              </div>
            </div>

            <div class="dna-place-card">
              <span class="dna-eyebrow">MY LISTENING PLACE</span>
              <h3 class="dna-card-title">${this._esc(soundDna.listeningPlace || "A coastal train at dusk")}</h3>
              <p class="dna-sub-note">${this._esc(soundDna.listeningPlaceNote || "")}</p>
            </div>
          </div>

          <div class="dna-genres-card">
            <div class="dna-genres-head">
              <span class="dna-eyebrow">MY TOP GENRES</span>
              <span class="dna-genre-count">${(soundDna.topGenres || []).length} ROTATIONS</span>
            </div>
            <div class="dna-genres-list">
              ${(soundDna.topGenres || [])
                .slice(0, 5)
                .map(
                  (genre, idx) => `
                <div class="dna-genre-row">
                  <span class="dna-genre-rank">${idx + 1}</span>
                  <strong class="dna-genre-name">${this._esc(genre)}</strong>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        </div>
      `;
    }

    // VIEW 1 (DEFAULT): HEAVY ROTATION (ENHANCED J-CARD + ALBUM THUMBNAILS + MICRO-STORIES)
    return `
      ${tabsHtml}
      <div class="music-stage-layout">
        <div class="music-poster-column">
          <div class="music-poster-header">
            <span>LISTENING LOG • ${this._esc(year)}</span>
            <svg width="64" height="14" viewBox="0 0 64 14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 7h8l3-5 4 10 4-8 3 6 4-3h36"/></svg>
          </div>
          <div class="music-poster-stats">
            ${stats
              .map(
                (st) => `
              <div class="music-poster-row">
                <div class="music-stat-label">${this._esc(st.label)}</div>
                <div class="music-stat-value">${this._esc(st.value)}</div>
                <div class="music-stat-sub">${this._esc(st.sub)}</div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="music-crate-column">
          <div class="crate-header">
            <span>HEAVY ROTATION • TOP 5 SONGS</span>
            <span>CLICK TRACK TO CUE</span>
          </div>

          <div class="crate-track-list">
            ${topTracks
              .map((t, i) => {
                const cachedArt = this._safeUrl(this.artworkUrlCache.get(t.searchQuery) || "");
                const safeTint = this._safeCssColor(t.color, "var(--sec-accent)");
                return `
              <div class="crate-track-row" data-preview-query="${this._esc(t.searchQuery || "")}" data-preview-yt="${this._esc(t.youtubeId || "")}" data-preview-start="${this._safeNum(t.startSec, 0, 600, 45)}" data-preview-title="${this._esc(t.title)}" data-preview-artist="${this._esc(t.artist)}">
                <span class="crate-rank">${this._esc(t.rank || `0${i + 1}`)}</span>
                <div class="crate-thumb-box" style="--track-tint:${safeTint};">
                  <img
                    class="crate-thumb-img"
                    data-art-query="${this._esc(t.searchQuery || "")}"
                    src="${this._esc(cachedArt)}"
                    alt="${this._esc(t.title)}"
                    ${cachedArt ? "" : "hidden"}
                  />
                  <span class="art-fallback-glyph crate-thumb-glyph" ${cachedArt ? "hidden" : ""}>♪</span>
                </div>
                <div class="crate-song-info">
                  <strong>${this._esc(t.title)}</strong>
                  <span>${this._esc(t.artist)}${t.storyNote ? `<em> · ${this._esc(t.storyNote)}</em>` : ""}</span>
                </div>
                <span class="crate-plays-mono">${this._esc(t.plays)}</span>
                <span class="crate-play-pill">▶ Cue</span>
              </div>
            `;
              })
              .join("")}
          </div>

          <div class="top-artists-ribbon">
            <span class="artists-ribbon-label">TOP ARTISTS:</span>
            ${topArtists
              .map(
                (a, idx) =>
                  `<button class="artist-text-item artist-ribbon-btn" data-jump-artist="${idx}" type="button" title="Inspect ${this._esc(a)} Foil Card">${this._esc(a)}</button>`
              )
              .join('<span class="artist-sep">/</span>')}
          </div>
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     04. YEAR IN LEARNING SECTION (MARGIN NOTES & DOG-EARED PAGES + PAGINATION)
     -------------------------------------------------------------------------- */
  _renderLearningSection(sec) {
    const tabs = sec.content.tabs || [];
    const currentTab = tabs.find((t) => t.id === this.activeLearningTab) || tabs[0];
    const allItems = currentTab ? currentTab.items || [] : [];

    const perPage = 4;
    const totalPages = Math.max(1, Math.ceil(allItems.length / perPage));
    if (this.activeLearningPage >= totalPages) this.activeLearningPage = totalPages - 1;
    if (this.activeLearningPage < 0) this.activeLearningPage = 0;

    const startIdx = this.activeLearningPage * perPage;
    const pageItems = allItems.slice(startIdx, startIdx + perPage);
    const endIdx = startIdx + pageItems.length;

    return `
      <div class="learning-tabs-bar">
        ${tabs
          .map(
            (t) => `
          <button
            class="learning-tab-btn ${t.id === currentTab?.id ? "active" : ""}"
            data-learning-tab="${this._esc(t.id)}"
            type="button"
          >
            ${this._esc(t.label)}
          </button>
        `
          )
          .join("")}
      </div>

      <div class="learning-slips-grid">
        ${pageItems
          .map(
            (item, idx) => `
          <article class="learning-slip-card">
            <div class="slip-dog-ear" aria-hidden="true"></div>
            <div class="slip-meta-line">
              <span class="slip-num">No. ${String(startIdx + idx + 1).padStart(2, "0")}</span>
              <span class="slip-author-tag">${this._esc(item.badge)}</span>
            </div>
            <h3 class="slip-title">${this._esc(item.title)}</h3>
            <p class="slip-note">${this._esc(item.note || item.takeaway)}</p>
          </article>
        `
          )
          .join("")}
      </div>

      ${this._renderLedgerPagination("learning", this.activeLearningPage, totalPages, startIdx, endIdx, allItems.length)}
    `;
  }

  /* --------------------------------------------------------------------------
     05. PROJECTS SECTION (GATEFOLD CASE STUDY SPREAD)
     -------------------------------------------------------------------------- */
  _renderProjectsSection(sec) {
    const projects = sec.content.projects || [];
    const activeProj = projects[this.activeProjectIndex] || projects[0] || {};

    return `
      <div class="projects-showcase-stage">
        <div class="projects-index-column">
          <div class="projects-index-header">INDEX • SELECTED WORK</div>
          ${projects
            .map(
              (p, idx) => `
            <button
              class="project-index-row ${idx === this.activeProjectIndex ? "active" : ""}"
              data-project-idx="${idx}"
              type="button"
            >
              <span class="project-tab-num">${this._esc(p.number)}</span>
              <div class="project-tab-info">
                <strong>${this._esc(p.title)}</strong>
                <span>${this._esc(p.role)}</span>
              </div>
              <span class="project-row-arrow">→</span>
            </button>
          `
            )
            .join("")}
        </div>

        <div class="project-gatefold-panel">
          <div>
            <div class="gatefold-header-line">
              <span class="gatefold-catalog-num">CATALOG NO. ${this._esc(activeProj.number)}</span>
              <span class="gatefold-status-stamp">${this._esc(activeProj.status)} • ${this._esc(activeProj.impact)}</span>
            </div>

            <h2 class="spotlight-title">${this._esc(activeProj.title)}</h2>
            <p class="spotlight-desc">${this._esc(activeProj.description)}</p>

            <div class="gatefold-notes-ledger">
              ${(activeProj.metrics || [])
                .map(
                  (m, i) => `
                <div class="gatefold-note-col">
                  <span class="note-col-idx">0${i + 1}</span>
                  <strong>${this._esc(m)}</strong>
                </div>
              `
                )
                .join("")}
            </div>
          </div>

          <div class="spotlight-footer">
            <div class="spotlight-tags">
              ${(activeProj.tags || [])
                .map((tag) => `<span class="spotlight-tag">${this._esc(tag)}</span>`)
                .join("")}
            </div>
            <span class="gatefold-link-label">
              ${this._esc(activeProj.linkLabel)}
            </span>
          </div>
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     06. YEAR IN IMPACT SECTION (EDITORIAL STAT RIBBON & SAVED POSTCARDS)
     -------------------------------------------------------------------------- */
  _renderImpactSection(sec) {
    const c = sec.content || {};
    return `
      <div class="impact-editorial-ribbon">
        ${(c.metrics || [])
          .map(
            (m) => `
          <div class="impact-ribbon-col">
            <div class="impact-ribbon-top">
              <span class="impact-big-num">${this._esc(m.number)}</span>
              <span class="impact-unit">${this._esc(m.unit)}</span>
            </div>
            <p class="impact-label">${this._esc(m.label)}</p>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="impact-postcards-row">
        ${(c.kindWords || [])
          .map(
            (kw) => `
          <article class="impact-postcard">
            <div class="postcard-top-bar">
              <span class="postcard-quote-mark">“</span>
              <span class="postcard-postmark">${this._esc(kw.postmark || "2026")}</span>
            </div>
            <p class="impact-quote-text">${this._esc(String(kw.quote || "").replace(/^[“"]|[”"]$/g, ""))}</p>
            <div class="impact-quote-author">
              <strong>— ${this._esc(kw.author)}</strong>
              <span>${this._esc(kw.context)}</span>
            </div>
          </article>
        `
          )
          .join("")}
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     07. FUN SECTION (HANDWRITTEN STICKY SCRAPS FLOWING GALLERY)
     -------------------------------------------------------------------------- */
  _renderFunSection(sec) {
    const notes = sec.content.notes || [];
    const mid = Math.ceil(notes.length / 2);
    const lane1 = notes.slice(0, mid);
    const lane2 = notes.slice(mid);

    const renderNoteCard = (n) => {
      const safeBg = this._safeCssColor(n.color, "#FFF185");
      const safeRot = this._safeNum(n.rotation, -12, 12, -2);
      return `
      <article
        class="fun-note-card"
        style="--note-bg:${safeBg}; --note-rot:${safeRot}deg;"
      >
        <div class="fun-note-top">
          <span>${this._esc(n.date)}</span>
          <span class="fun-note-tag">${this._esc(n.tag)}</span>
        </div>
        <p class="fun-note-body">${this._esc(n.note)}</p>
      </article>
    `;
    };

    const lane1Html = [...lane1, ...lane1].map(renderNoteCard).join("");
    const lane2Html = [...lane2, ...lane2].map(renderNoteCard).join("");

    return `
      <div class="fun-controls-bar">
        <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--sec-muted);">
          Hover any note to pause the river • ${notes.length} notes saved
        </span>
        <div class="fun-action-group">
          <button class="btn-pill" id="toggle-fun-flow-btn" type="button">
            ${this.funStreamPaused ? "▶ Resume River" : "❚❚ Hold Notes"}
          </button>
          ${
            this.isOwnerEditing
              ? `<button class="btn-pill" id="open-fun-note-modal-btn" type="button" style="background:var(--sec-accent);color:#fff;border-color:var(--sec-accent);">
                  ＋ Pin a Note
                </button>`
              : ""
          }
        </div>
      </div>

      <div class="fun-flowing-wall ${this.funStreamPaused ? "is-paused" : ""}" id="fun-flowing-wall">
        <div class="fun-marquee-lane">
          ${lane1Html}
        </div>
        <div class="fun-marquee-lane lane-reverse">
          ${lane2Html}
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     08. YEAR IN PICTURES SECTION (PHYSICAL INSTANT PRINT & CONTACT SHEET)
     -------------------------------------------------------------------------- */
  _renderPicturesSection(sec) {
    const photos = (sec.content && sec.content.photos) || [];
    if (this.activePictureIndex >= photos.length) {
      this.activePictureIndex = 0;
    }
    const activePhoto = photos[this.activePictureIndex] || photos[0] || {};
    const activePhotoUrl = this._safeUrl(activePhoto.imageUrl);
    const activePhotoRot = this._safeNum(activePhoto.rotation, -10, 10, -1.2);
    const sprockets = new Array(12).fill("<span></span>").join("");

    return `
      <div class="pictures-toolbar">
        <span class="film-roll-badge">
          ${this._esc(sec.content.filmRollName || "Contact Sheet • 2026")}  —  Print 0${this.activePictureIndex + 1} of 0${photos.length}
        </span>
        <div class="fun-action-group">
          <button class="btn-pill" id="prev-pic-frame-btn" type="button" title="Previous Print">← Prev</button>
          <button class="btn-pill" id="next-pic-frame-btn" type="button" title="Next Print">Next →</button>
          ${
            this.isOwnerEditing
              ? `<button class="btn-pill" id="open-add-pic-modal-btn" type="button" style="background:var(--sec-accent);color:#111;border-color:var(--sec-accent);">
                  ＋ Add Print
                </button>`
              : ""
          }
        </div>
      </div>

      <div class="pictures-stage-layout">
        <div class="polaroid-spotlight-wrap">
          <article
            class="polaroid-frame-card is-flashing"
            style="--polaroid-rot:${activePhotoRot}deg;"
          >
            <div class="polaroid-photo-window">
              <img src="${this._esc(activePhotoUrl)}" alt="${this._esc(activePhoto.title)}" loading="lazy" />
              <span class="polaroid-date-burn">${this._esc(activePhoto.date)}</span>
            </div>

            <div class="polaroid-caption-area">
              <div class="polaroid-caption-header">
                <h2 class="polaroid-title">${this._esc(activePhoto.title)}</h2>
                <span class="polaroid-location">${this._esc(activePhoto.location)} — ${this._esc(activePhoto.date)}</span>
              </div>
              <p class="polaroid-story">${this._esc(activePhoto.caption)}</p>
            </div>
          </article>
        </div>

        <div class="filmstrip-contact-sheet">
          <div class="film-sprocket-bar" aria-hidden="true">${sprockets}</div>

          <div class="contact-sheet-grid">
            ${photos
              .map(
                (p, idx) => `
              <div
                class="contact-thumb-card ${idx === this.activePictureIndex ? "active" : ""}"
                data-pic-idx="${idx}"
                title="${this._esc(p.title)} (${this._esc(p.date)})"
              >
                <img src="${this._esc(this._safeUrl(p.imageUrl))}" alt="${this._esc(p.title)}" loading="lazy" />
                <span class="thumb-frame-num">${this._esc(p.frame || `0${idx + 1}`)}</span>
                <div class="thumb-title-overlay">${this._esc(p.title)}</div>
              </div>
            `
              )
              .join("")}
          </div>

          <div class="film-sprocket-bar" aria-hidden="true">${sprockets}</div>
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     09. YEAR IN SUMMARY SECTION (CLOSING LETTER & LP BACK-COVER SLEEVE)
     -------------------------------------------------------------------------- */
  _renderSummarySection(sec) {
    const c = sec.content || {};
    const mid = Math.ceil(this.config.sections.length / 2);
    const sideA = this.config.sections.slice(0, mid);
    const sideB = this.config.sections.slice(mid);

    const renderSleeveTrack = (s, idx, sidePrefix, sideIndex) => `
      <div class="sleeve-track-row" data-goto="${idx}" title="Jump to ${this._esc(s.title)}">
        <span class="sleeve-track-code">${sidePrefix}${sideIndex + 1}</span>
        <span class="sleeve-track-chapter">${this._esc(s.title)}</span>
        <span class="sleeve-track-dots"></span>
        <span class="sleeve-track-song">${this._esc(s.track?.title)} <em>(${this._esc(s.track?.artist)})</em></span>
        <span class="sleeve-track-time">1:00</span>
      </div>
    `;

    return `
      <div class="summary-mobile-tabs" role="tablist" aria-label="Summary view">
        <button class="summary-mobile-tab ${this.activeSummaryMobileTab === "letter" ? "active" : ""}" data-summary-tab="letter" type="button">
          Closing Note
        </button>
        <button class="summary-mobile-tab ${this.activeSummaryMobileTab === "tracklist" ? "active" : ""}" data-summary-tab="tracklist" type="button">
          Full Tracklist (${this.config.sections.length})
        </button>
      </div>

      <div class="summary-grid" data-mobile-tab="${this._esc(this.activeSummaryMobileTab)}">
        <div class="summary-closing-box">
          <div class="summary-letter-card">
            <span class="summary-letter-eyebrow">LINER NOTES • ${this._esc(this.config.meta?.ownerName || "2026")}</span>
            <h2 class="summary-letter-headline">${this._esc(c.headline || "That’s a Wrap on 2026.")}</h2>
            <p class="summary-letter-body">
              ${this._esc(c.closingNote)}
            </p>

            <div class="summary-word-block">
              <span class="word-block-label">ONE WORD FOR NEXT YEAR</span>
              <div class="word-block-serif">“${this._esc(c.nextYearWord)}”</div>
            </div>
          </div>

          <div class="summary-cta-row">
            ${
              this.isOwnerEditing
                ? `<button class="btn-drop-needle" id="summary-add-section-btn" type="button" style="background:var(--sec-accent);color:#111;">
                    <span>＋ Add Chapter</span>
                  </button>
                  <button class="btn-explore-chapters" id="summary-edit-details-btn" type="button">
                    <span>Edit Studio</span>
                  </button>`
                : `<button class="btn-drop-needle" id="summary-create-account-btn" type="button" style="background:var(--sec-accent);color:#111;">
                    <span>Create Your Own ↗</span>
                  </button>`
            }
            <button class="btn-explore-chapters js-open-snapshot summary-share-cta" data-snap-preset="recap" type="button">
              <span>✦ Share Poster</span>
            </button>
            <button class="btn-explore-chapters" id="summary-replay-btn" type="button">
              <span>↺ Replay</span>
            </button>
          </div>
        </div>

        <div class="summary-backcover-card">
          <div class="backcover-header">
            <div>
              <strong>${this._esc(this.config.meta?.title || "MUSIKA ’26")} — FULL TRACKLIST</strong>
              <span class="backcover-sub">33⅓ RPM LONG PLAY • STEREO</span>
            </div>
            <span class="backcover-cat">CAT. MSK-26</span>
          </div>

          <div class="receipt-tracklist">
            <div class="sleeve-side-divider">SIDE A</div>
            ${sideA.map((s, i) => renderSleeveTrack(s, i, "A", i)).join("")}

            <div class="sleeve-side-divider" style="margin-top:0.4rem;">SIDE B</div>
            ${sideB.map((s, i) => renderSleeveTrack(s, mid + i, "B", i)).join("")}
          </div>
        </div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     USER-ADDED CUSTOM SECTION RENDERER
     -------------------------------------------------------------------------- */
  _renderCustomSection(sec) {
    const layout = (sec.content && sec.content.layout) || "cards";
    const items = (sec.content && sec.content.items) || [];

    if (layout === "notes") {
      const doubled = [...items, ...items, ...items];
      return `
        <div class="fun-flowing-wall">
          <div class="fun-marquee-lane">
            ${doubled
              .map(
                (item, i) => `
              <article class="fun-note-card" style="--note-bg:${["#FFF07C", "#FFD6E8", "#C8F7DC", "#D4E9FF"][i % 4]}; --note-rot:${i % 2 === 0 ? -2 : 2}deg;">
                <div class="fun-note-top">
                  <span>${this._esc(item.title || `NOTE #${i + 1}`)}</span>
                  <span class="fun-note-tag">📌 Custom</span>
                </div>
                <p class="fun-note-body">“${this._esc(item.note)}”</p>
                <div class="fun-note-footer">
                  <span>${this._esc(String(sec.title || "").toUpperCase())}</span>
                  <span>✦</span>
                </div>
              </article>
            `
              )
              .join("")}
          </div>
        </div>
      `;
    }

    const perPage = 6;
    const totalPages = Math.max(1, Math.ceil(items.length / perPage));
    let curPage = this.customSectionPages[sec.id] || 0;
    if (curPage >= totalPages) curPage = totalPages - 1;
    if (curPage < 0) curPage = 0;
    this.customSectionPages[sec.id] = curPage;

    const startIdx = curPage * perPage;
    const pageItems = items.slice(startIdx, startIdx + perPage);
    const endIdx = startIdx + pageItems.length;

    return `
      <div class="goals-bento-grid">
        ${pageItems
          .map(
            (item, idx) => `
          <article class="goal-card">
            <div>
              <div class="goal-card-top">
                <span class="goal-icon-badge">✨</span>
                <span class="goal-status-chip">${String(startIdx + idx + 1).padStart(2, "0")}</span>
              </div>
              <h3 class="goal-card-title" style="margin-top:0.4rem;">${this._esc(item.title)}</h3>
              <p class="goal-card-note" style="margin-top:0.3rem;">${this._esc(item.note)}</p>
            </div>
            <div class="goal-progress-bar">
              <div class="goal-progress-fill" style="width:100%;"></div>
            </div>
          </article>
        `
          )
          .join("")}
      </div>

      ${this._renderLedgerPagination("custom", curPage, totalPages, startIdx, endIdx, items.length, sec.id)}
    `;
  }

  /* ==========================================================================
     FORCED-SCROLL NAVIGATION & SECTION TRANSITIONS
     ========================================================================== */
  goToSection(targetIndex, options = { initial: false }) {
    const total = this.config.sections.length;
    if (targetIndex < 0 || targetIndex >= total) return;
    if (!options.initial && this.isTransitioning) return;

    this.isTransitioning = true;
    setTimeout(() => {
      this.isTransitioning = false;
    }, 680);

    this.currentIndex = targetIndex;
    const section = this.config.sections[this.currentIndex];

    // 1. Apply Section Theme CSS Variables
    this._applyTheme(section.theme);

    // 2. Update Active Section Classes
    this._updateSlidePositions();

    // 3. Update Topbar & Bottom Controls
    this.chapterPillEl.textContent = `${section.number} / ${String(total).padStart(2, "0")}`;
    this._renderTracklistNav();

    this.prevBtn.disabled = this.currentIndex === 0;
    this.nextBtn.disabled = this.currentIndex === total - 1;

    const nextSec = this.config.sections[this.currentIndex + 1];
    if (nextSec) {
      this.nextTeaserEl.textContent = `Next: ${nextSec.title} (♪ ${nextSec.track.title})`;
    } else {
      this.nextTeaserEl.textContent = `End of Record • Add Your Section ＋`;
    }

    // 4. Load & Crossfade Section Soundtrack + Trigger Floating Disc Toast
    this.audio.loadSectionTrack(section.track, this.audio.isPlaying);
    this._updateDiscPopoverMeta(section);
    this._flashTrackToast(section);
    if (!options.skipUrlSync) {
      this._syncViewUrlState();
    }
  }

  nextSection() {
    if (this.currentIndex < this.config.sections.length - 1) {
      this.goToSection(this.currentIndex + 1);
    }
  }

  prevSection() {
    if (this.currentIndex > 0) {
      this.goToSection(this.currentIndex - 1);
    }
  }

  _updateSlidePositions() {
    const slides = this.stageEl.querySelectorAll(".musika-section");
    slides.forEach((el, idx) => {
      el.classList.remove("is-active", "is-above", "is-below");
      if (idx === this.currentIndex) {
        el.classList.add("is-active");
      } else if (idx < this.currentIndex) {
        el.classList.add("is-above");
      } else {
        el.classList.add("is-below");
      }
    });
  }

  _applyTheme(theme) {
    if (!theme) return;
    const root = document.documentElement;
    root.style.setProperty("--sec-bg", this._safeCssColor(theme.bg, "#12101B"));
    root.style.setProperty("--sec-bg-gradient", this._safeCssGradient(theme.bgGradient, this._safeCssColor(theme.bg, "#12101B")));
    root.style.setProperty("--sec-text", this._safeCssColor(theme.text, "#FAF8FF"));
    root.style.setProperty("--sec-muted", this._safeCssColor(theme.muted, "#B2A6C7"));
    root.style.setProperty("--sec-accent", this._safeCssColor(theme.accent, "#F5B014"));
    root.style.setProperty("--sec-accent-2", this._safeCssColor(theme.accentSecondary, "#38BDF8"));
    root.style.setProperty("--sec-card-bg", this._safeCssColor(theme.cardBg, "rgba(255, 255, 255, 0.06)"));
    root.style.setProperty("--sec-border", this._safeCssColor(theme.borderColor, "rgba(255, 255, 255, 0.14)"));
    root.style.setProperty("--sec-vinyl", this._safeCssColor(theme.vinylColor || theme.accent, "#F5B014"));

    // Detect dark vs light stage for Chromatic Aura intensity
    const hex = this._toHexColor(theme.bg, "#12101b").replace("#", "");
    const r = parseInt(hex.slice(0, 2), 16) || 0;
    const g = parseInt(hex.slice(2, 4), 16) || 0;
    const b = parseInt(hex.slice(4, 6), 16) || 0;
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    document.body.classList.toggle("is-dark-stage", luminance < 0.45);
  }

  _flashTrackToast(section) {
    if (!this.toastEl) return;
    this.toastSongEl.textContent = `${section.track.title} — ${section.track.artist}`;
    this.toastEl.classList.add("is-visible");
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.remove("is-visible");
    }, 3100);
  }

  /* ==========================================================================
     FLOATING VINYL DISC & POPOVER UPDATER
     ========================================================================== */
  _updateDiscPopoverMeta(section) {
    const track = this.audio.currentTrack || section.track;
    this.popoverChip.textContent = `${section.number} • ${section.title.toUpperCase()}`;
    this.popoverSongTitle.textContent = track.title;
    this.popoverSongArtist.textContent = track.artist;
    this.popoverSongAlbum.textContent = track.album || section.category;
    this.popoverLyric.textContent = track.lyricQuote || `“${track.title}”`;
    this.popoverStory.textContent = track.story || "";

    const modeLabels = {
      youtube: "▶ 1-Min Cut",
      "youtube-full": "🎵 Full Track",
      itunes: "⚡ 30s Stream"
    };
    this.popoverEngineBadge.textContent = modeLabels[this.audio.mode] || "▶ 1-Min Cut";

    if (track.artworkUrl) {
      this.popoverCoverImg.src = track.artworkUrl;
      this.popoverCoverImg.hidden = false;
      this.sleeveFallbackIcon.hidden = true;

      this.vinylCenterImg.src = track.artworkUrl;
      this.vinylCenterImg.hidden = false;

      const heroIntroCover = document.getElementById("hero-intro-cover");
      if (heroIntroCover && section.id === "intro") {
        heroIntroCover.src = track.artworkUrl;
        heroIntroCover.hidden = false;
      }
      const heroSleeveCover = document.getElementById("hero-sleeve-cover");
      if (heroSleeveCover && section.id === "intro") {
        heroSleeveCover.src = track.artworkUrl;
        heroSleeveCover.hidden = false;
      }
    } else {
      this.popoverCoverImg.hidden = true;
      this.sleeveFallbackIcon.hidden = false;
      this.vinylCenterImg.hidden = true;
    }
  }

  toggleDiscPopover(forceState) {
    this.isDiscPopoverOpen =
      typeof forceState === "boolean" ? forceState : !this.isDiscPopoverOpen;
    this.popoverCard.classList.toggle("is-open", this.isDiscPopoverOpen);
    this.popoverCard.setAttribute("aria-hidden", String(!this.isDiscPopoverOpen));
    this.vinylBtn.setAttribute("aria-expanded", String(this.isDiscPopoverOpen));
  }

  /* ==========================================================================
     EVENT BINDINGS (SMART BOUNDARY-AWARE WHEEL, SWIPE, KEYBOARD & INTERACTIONS)
     ========================================================================== */
  /**
   * Checks if an element or any of its ancestors inside the active section can scroll
   * vertically in the given direction (deltaY > 0 means scrolling down, deltaY < 0 means scrolling up).
   * Prevents forced-scroll from hijacking the gesture while the user is scrolling inside overflow content!
   */
  _canAncestorScrollVertically(target, deltaY) {
    let el = target instanceof Element ? target : null;
    while (el && el !== document.body && el !== this.stageEl) {
      const style = window.getComputedStyle(el);
      const overflowY = style.overflowY;
      const isScrollable =
        (overflowY === "auto" || overflowY === "scroll") &&
        el.scrollHeight > el.clientHeight + 3;

      if (isScrollable) {
        if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 3) {
          return true; // Still has room to scroll down inside this container
        }
        if (deltaY < 0 && el.scrollTop > 3) {
          return true; // Still has room to scroll up inside this container
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  _bindGlobalEvents() {
    // 1. Forced-Scroll Wheel / Trackpad Gesture Handler (Boundary-Aware)
    window.addEventListener(
      "wheel",
      (e) => {
        if (
          this.isStudioOpen ||
          this.builderModal.classList.contains("is-open") ||
          this.funNoteModal.classList.contains("is-open") ||
          this.picturesModal?.classList.contains("is-open") ||
          this.authModal?.classList.contains("is-open") ||
          this.resetConfirmModal?.classList.contains("is-open") ||
          this.snapshotModal?.classList.contains("is-open") ||
          this.mobileMenuSheet?.classList.contains("is-open") ||
          e.target.closest(".disc-popover-card")
        ) {
          return;
        }

        // If user is scrolling inside a section container that has more vertical content, let it scroll naturally
        if (this._canAncestorScrollVertically(e.target, e.deltaY)) {
          this.wheelAccumulator = 0;
          return;
        }

        if (this.isTransitioning) return;

        this.wheelAccumulator += e.deltaY;
        if (Math.abs(this.wheelAccumulator) > 55) {
          if (this.wheelAccumulator > 0) {
            this.nextSection();
          } else {
            this.prevSection();
          }
          this.wheelAccumulator = 0;
        }
      },
      { passive: true }
    );

    // 2. Touch Swipe Vertical Navigation (Boundary-Aware for Mobile & High-Content Sections)
    window.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return;
        this.touchStartY = e.touches[0].clientY;
        this.touchStartX = e.touches[0].clientX;
        this.touchStartTarget = e.target;
      },
      { passive: true }
    );

    window.addEventListener(
      "touchend",
      (e) => {
        if (this.touchStartY === null || !e.changedTouches.length) return;
        if (
          this.isStudioOpen ||
          this.builderModal.classList.contains("is-open") ||
          this.funNoteModal.classList.contains("is-open") ||
          this.picturesModal?.classList.contains("is-open") ||
          this.authModal?.classList.contains("is-open") ||
          this.resetConfirmModal?.classList.contains("is-open") ||
          this.snapshotModal?.classList.contains("is-open") ||
          this.mobileMenuSheet?.classList.contains("is-open") ||
          this.touchStartTarget?.closest?.(".disc-popover-card")
        ) {
          this.touchStartY = null;
          this.touchStartX = null;
          this.touchStartTarget = null;
          return;
        }

        const dy = this.touchStartY - e.changedTouches[0].clientY;
        const dx = this.touchStartX - e.changedTouches[0].clientX;
        const startTarget = this.touchStartTarget;
        this.touchStartY = null;
        this.touchStartX = null;
        this.touchStartTarget = null;

        // Ignore horizontal swipes (e.g. swiping postcards, filmstrip reel, project tabs, or Fun notes)
        if (Math.abs(dy) <= 52 || Math.abs(dy) <= Math.abs(dx) * 1.3) {
          return;
        }

        // If the touch started inside a vertically scrollable container that hasn't hit its boundary yet, let it scroll
        if (startTarget && this._canAncestorScrollVertically(startTarget, dy)) {
          return;
        }

        if (dy > 0) {
          this.nextSection();
        } else {
          this.prevSection();
        }
      },
      { passive: true }
    );

    // 3. Keyboard Navigation
    window.addEventListener("keydown", (e) => {
      if (!e.key) return;
      if (this.isStudioOpen) return;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
        return;
      }
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        this.nextSection();
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        this.prevSection();
      } else if (e.key === " ") {
        e.preventDefault();
        this.audio.togglePlay();
      } else if (e.key.toLowerCase() === "m") {
        this.audio.toggleMute();
      } else if (e.key.toLowerCase() === "d") {
        this.toggleDiscPopover();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const activeSec = this.config.sections[this.currentIndex];
        const delta = e.key === "ArrowRight" ? 1 : -1;
        if (activeSec?.type === "music" && this.activeMusicView === "artists") {
          const { artistCards } = this._getMusicEnrichedContent(activeSec);
          const len = artistCards.length || 1;
          this.activeArtistCardIndex = (this.activeArtistCardIndex + delta + len) % len;
          this.isArtistCardFlipped = false;
          this._rerenderActiveSection();
        } else if (activeSec?.type === "goals") {
          const goals = activeSec.content?.goals || [];
          const filtered =
            this.activeGoalFilter === "all"
              ? goals
              : goals.filter((g) => g.status === this.activeGoalFilter);
          const totalPages = Math.ceil(filtered.length / 6);
          if (totalPages > 1) {
            this.activeGoalPage = Math.max(0, Math.min(totalPages - 1, this.activeGoalPage + delta));
            this._rerenderActiveSection();
          }
        } else if (activeSec?.type === "learning") {
          const tabs = activeSec.content?.tabs || [];
          const curTab = tabs.find((t) => t.id === this.activeLearningTab) || tabs[0];
          const totalPages = Math.ceil((curTab?.items?.length || 0) / 4);
          if (totalPages > 1) {
            this.activeLearningPage = Math.max(0, Math.min(totalPages - 1, this.activeLearningPage + delta));
            this._rerenderActiveSection();
          }
        }
      } else if (e.key.toLowerCase() === "s") {
        this._openSnapshotModal();
      } else if (e.key === "Escape") {
        this.toggleDiscPopover(false);
        this.builderModal.classList.remove("is-open");
        this.funNoteModal.classList.remove("is-open");
        this._closeSnapshotModal();
        this._closeMobileSheet();
      }
    });

    // 4. Prev / Next Stage Buttons & Brand Home Button
    this.prevBtn.addEventListener("click", () => this.prevSection());
    this.nextBtn.addEventListener("click", () => this.nextSection());
    document.getElementById("brand-home-btn").addEventListener("click", () => this.goToSection(0));

    // 5. Tracklist Rail Delegation
    this.tracklistNavEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-goto]");
      if (btn) {
        this.goToSection(Number(btn.dataset.goto));
      }
    });

    // 5B. Wrapped Snapshot Poster Modal Controls
    this.openSnapshotBtn?.addEventListener("click", () => this._openSnapshotModal());
    this.closeSnapshotModalBtn?.addEventListener("click", () => this._closeSnapshotModal());
    this.snapshotModal?.addEventListener("click", (e) => {
      if (e.target === this.snapshotModal) {
        this._closeSnapshotModal();
      }
    });

    document.querySelectorAll("[data-snap-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.snapshotMode = btn.dataset.snapMode;
        document.querySelectorAll("[data-snap-mode]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        this._renderSnapshotPreview();
      });
    });

    document.querySelectorAll("[data-snap-palette]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.snapshotPalette = btn.dataset.snapPalette;
        document.querySelectorAll("[data-snap-palette]").forEach((b) =>
          b.classList.toggle("active", b === btn)
        );
        this._renderSnapshotPreview();
      });
    });

    this.snapshotDownloadBtn?.addEventListener("click", () => {
      if (!this.snapshotCanvas) return;
      const year = this.config.meta?.year || "2026";
      const slug = (this.config.sections[this.currentIndex]?.id || "wrapped").replace(/[^a-z0-9-]/gi, "");
      const link = document.createElement("a");
      link.download = `year-in-review-${year}-${this.snapshotMode}-${slug}.png`;
      link.href = this.snapshotCanvas.toDataURL("image/png");
      link.click();
    });

    this.snapshotCopyLinkBtn?.addEventListener("click", async () => {
      const shareUrl = window.location.href;
      try {
        await navigator.clipboard.writeText(shareUrl);
        this.snapshotCopyLinkBtn.textContent = "✓ Link Copied!";
        setTimeout(() => {
          this.snapshotCopyLinkBtn.textContent = "↗ Copy Shareable Review Link";
        }, 2000);
      } catch (e) {
        prompt("Copy your Musika review link:", shareUrl);
      }
    });

    // 5C. Mobile Chapters & Account Sheet Controls
    this.mobileMenuBtn?.addEventListener("click", () => this._openMobileSheet());
    this.closeMobileSheetBtn?.addEventListener("click", () => this._closeMobileSheet());
    this.mobileMenuSheet?.addEventListener("click", (e) => {
      if (e.target === this.mobileMenuSheet) {
        this._closeMobileSheet();
      }
    });

    this.mobileSheetChaptersEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mobile-goto]");
      if (btn) {
        this._closeMobileSheet();
        this.goToSection(Number(btn.dataset.mobileGoto));
      }
    });

    this.mobileSheetActionsEl?.addEventListener("click", (e) => {
      const act = e.target.closest("[data-mobile-act]")?.dataset.mobileAct;
      if (!act) return;
      this._closeMobileSheet();
      if (act === "login") this.openLoginBtn?.click();
      else if (act === "signup") this.openAuthBtn?.click();
      else if (act === "studio") this.openStudioBtn?.click();
      else if (act === "add-chapter") this.openBuilderBtn?.click();
      else if (act === "share-link") this.shareReviewBtn?.click();
      else if (act === "logout") this.logoutBtn?.click();
    });

    // 6. Floating Vinyl Disc & Popover Controls
    this.vinylBtn.addEventListener("click", () => {
      this.toggleDiscPopover();
      if (!this.audio.isPlaying) {
        this.audio.playCurrentTrack(false);
      }
    });

    this.closePopoverBtn.addEventListener("click", () => this.toggleDiscPopover(false));

    this.popoverPlayBtn.addEventListener("click", () => this.audio.togglePlay());
    this.popoverMuteBtn.addEventListener("click", () => this.audio.toggleMute());
    this.quickMuteBtn.addEventListener("click", () => this.audio.toggleMute());

    this.volumeSlider.addEventListener("input", (e) => {
      this.audio.setVolume(e.target.value);
    });

    this.scrubSlider.addEventListener("input", (e) => {
      this.audio.seekToFraction(Number(e.target.value) / 100);
    });

    // Dual Engine Mode Tabs
    document.querySelectorAll(".engine-tab[data-engine]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".engine-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        this.audio.setMode(tab.dataset.engine);
        this._updateDiscPopoverMeta(this.config.sections[this.currentIndex]);
      });
    });

    // 7. Custom Section Builder Modal
    this.openBuilderBtn.addEventListener("click", () => {
      this.builderModal.classList.add("is-open");
      this.builderModal.setAttribute("aria-hidden", "false");
    });

    this.closeBuilderBtn.addEventListener("click", () => {
      this.builderModal.classList.remove("is-open");
      this.builderModal.setAttribute("aria-hidden", "true");
    });

    this.addSectionForm.addEventListener("submit", (e) => {
      e.preventDefault();
      this._handleAddCustomSection();
    });

    this.resetDefaultsBtn.addEventListener("click", () => {
      this._promptResetToTotalDefault();
    });

    this.exportConfigBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(this.config, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "musika-year-in-review.json";
      a.click();
      URL.revokeObjectURL(url);
    });

    // 8. Pin a Note to the Fun Wall Modal
    this.closeFunNoteBtn.addEventListener("click", () => {
      this.funNoteModal.classList.remove("is-open");
    });

    this.addFunNoteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      this._handleAddFunNote();
    });

    // 9. Develop a New Snapshot Modal ("Year in Pictures")
    if (this.closePicturesModalBtn) {
      this.closePicturesModalBtn.addEventListener("click", () => {
        this.picturesModal.classList.remove("is-open");
      });
    }
    if (this.addPictureForm) {
      this.addPictureForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this._handleAddPicture();
      });
    }

    // 10. Multi-User Account Auth & Personal Studio Events
    this._bindAuthAndStudioEvents();
  }

  _bindSectionInteractions() {
    // Delegate all interactive clicks inside the Stage
    this.stageEl.onclick = async (e) => {
      // A. Floating Prop playful pop
      const prop = e.target.closest(".floating-prop");
      if (prop) {
        prop.classList.remove("is-popped");
        void prop.offsetWidth;
        prop.classList.add("is-popped");
        return;
      }

      // B. Open Floating Disc Popover from section soundtrack pill or hero vinyl
      if (e.target.closest(".js-open-disc-popover")) {
        this.toggleDiscPopover(true);
        if (!this.audio.isPlaying) {
          this.audio.playCurrentTrack(false);
        }
        return;
      }

      // C. Intro Section CTAs
      if (e.target.closest("#hero-drop-needle-btn")) {
        await this.audio.playCurrentTrack(false);
        this.toggleDiscPopover(true);
        return;
      }

      if (e.target.closest("#hero-start-journey-btn")) {
        if (!this.audio.isPlaying) {
          this.audio.playCurrentTrack(false);
        }
        this.goToSection(1);
        return;
      }

      // D. Goals Filter Pills & Ledger Pagination
      const goalFilterBtn = e.target.closest("[data-goal-filter]");
      if (goalFilterBtn) {
        this.activeGoalFilter = goalFilterBtn.dataset.goalFilter;
        this.activeGoalPage = 0;
        this._rerenderActiveSection();
        return;
      }

      const ledgerPageBtn = e.target.closest("[data-ledger-page]");
      if (ledgerPageBtn && !ledgerPageBtn.disabled) {
        const kind = ledgerPageBtn.dataset.ledgerKind;
        const targetPage = Number(ledgerPageBtn.dataset.ledgerPage) || 0;
        if (kind === "goals") {
          this.activeGoalPage = targetPage;
        } else if (kind === "learning") {
          this.activeLearningPage = targetPage;
        } else if (kind === "custom" && ledgerPageBtn.dataset.ledgerSec) {
          this.customSectionPages[ledgerPageBtn.dataset.ledgerSec] = targetPage;
        }
        this._rerenderActiveSection();
        return;
      }

      // E. Music Wrapped Tabs, Collectible Artist Foil Deck & Crate Track Spin Preview
      const snapTrigger = e.target.closest(".js-open-snapshot");
      if (snapTrigger) {
        this._openSnapshotModal(snapTrigger.dataset.snapPreset || null);
        return;
      }

      const musicViewBtn = e.target.closest("[data-music-view]");
      if (musicViewBtn) {
        this.activeMusicView = musicViewBtn.dataset.musicView;
        this.isArtistCardFlipped = false;
        this._rerenderActiveSection();
        return;
      }

      const jumpArtistBtn = e.target.closest("[data-jump-artist]");
      if (jumpArtistBtn) {
        this.activeMusicView = "artists";
        this.activeArtistCardIndex = Number(jumpArtistBtn.dataset.jumpArtist) || 0;
        this.isArtistCardFlipped = false;
        this._rerenderActiveSection();
        return;
      }

      const foilSpinBtn = e.target.closest("[data-foil-spin]");
      if (foilSpinBtn) {
        e.stopPropagation();
        const customTrack = {
          title: foilSpinBtn.dataset.previewTitle,
          artist: foilSpinBtn.dataset.previewArtist,
          searchQuery: foilSpinBtn.dataset.previewQuery,
          youtubeId: foilSpinBtn.dataset.previewYt || "",
          startSec: Number(foilSpinBtn.dataset.previewStart) || 45,
          story: `Signature track from ${foilSpinBtn.dataset.previewArtist}'s collectible artist foil card.`,
          lyricQuote: ""
        };
        await this.audio.loadSectionTrack(customTrack, true);
        this._updateDiscPopoverMeta(this.config.sections[this.currentIndex]);
        this._flashTrackToast({ track: customTrack });
        return;
      }

      const artistIdxBtn = e.target.closest("[data-artist-card-idx]");
      if (artistIdxBtn) {
        this.activeArtistCardIndex = Number(artistIdxBtn.dataset.artistCardIdx) || 0;
        this.isArtistCardFlipped = false;
        this._rerenderActiveSection();
        return;
      }

      if (e.target.closest("#prev-foil-card-btn")) {
        const musicSec = this.config.sections[this.currentIndex];
        const { artistCards } = this._getMusicEnrichedContent(musicSec);
        const len = artistCards.length || 1;
        this.activeArtistCardIndex = (this.activeArtistCardIndex - 1 + len) % len;
        this.isArtistCardFlipped = false;
        this._rerenderActiveSection();
        return;
      }

      if (e.target.closest("#next-foil-card-btn")) {
        const musicSec = this.config.sections[this.currentIndex];
        const { artistCards } = this._getMusicEnrichedContent(musicSec);
        const len = artistCards.length || 1;
        this.activeArtistCardIndex = (this.activeArtistCardIndex + 1) % len;
        this.isArtistCardFlipped = false;
        this._rerenderActiveSection();
        return;
      }

      if (e.target.closest("#flip-foil-card-btn") || e.target.closest("#active-foil-card")) {
        this.isArtistCardFlipped = !this.isArtistCardFlipped;
        const cardEl = document.getElementById("active-foil-card");
        const flipBtn = document.getElementById("flip-foil-card-btn");
        if (cardEl) {
          cardEl.classList.toggle("is-flipped", this.isArtistCardFlipped);
        }
        if (flipBtn) {
          flipBtn.textContent = this.isArtistCardFlipped ? "↻ Show Front" : "↻ Flip Card";
        }
        return;
      }

      const crateRow = e.target.closest(".crate-track-row");
      if (crateRow) {
        document.querySelectorAll(".crate-track-row").forEach((r) => r.classList.remove("is-spinning"));
        crateRow.classList.add("is-spinning");
        const customTrack = {
          title: crateRow.dataset.previewTitle,
          artist: crateRow.dataset.previewArtist,
          searchQuery: crateRow.dataset.previewQuery,
          youtubeId: crateRow.dataset.previewYt || "",
          startSec: Number(crateRow.dataset.previewStart) || 45,
          story: `Cued from your Heavy Rotation tracklist in Year in Music.`,
          lyricQuote: ""
        };
        await this.audio.loadSectionTrack(customTrack, true);
        this._updateDiscPopoverMeta(this.config.sections[this.currentIndex]);
        this._flashTrackToast({ track: customTrack });
        return;
      }

      // F. Learning Tabs
      const learnTabBtn = e.target.closest("[data-learning-tab]");
      if (learnTabBtn) {
        this.activeLearningTab = learnTabBtn.dataset.learningTab;
        this.activeLearningPage = 0;
        this._rerenderActiveSection();
        return;
      }

      // G. Projects Spotlight Selector
      const projBtn = e.target.closest("[data-project-idx]");
      if (projBtn) {
        this.activeProjectIndex = Number(projBtn.dataset.projectIdx);
        this._rerenderActiveSection();
        return;
      }

      // H. Fun Section Pause / Resume & Add Note
      if (e.target.closest("#toggle-fun-flow-btn")) {
        this.funStreamPaused = !this.funStreamPaused;
        this._rerenderActiveSection();
        return;
      }

      if (e.target.closest("#open-fun-note-modal-btn")) {
        this.funNoteModal.classList.add("is-open");
        return;
      }

      // H2. Year in Pictures Contact Sheet & Frame Controls
      const picThumb = e.target.closest("[data-pic-idx]");
      if (picThumb) {
        this.activePictureIndex = Number(picThumb.dataset.picIdx);
        this._rerenderActiveSection();
        return;
      }

      if (e.target.closest("#prev-pic-frame-btn")) {
        const picSec = this.config.sections[this.currentIndex];
        const totalPics = picSec?.content?.photos?.length || 1;
        this.activePictureIndex = (this.activePictureIndex - 1 + totalPics) % totalPics;
        this._rerenderActiveSection();
        return;
      }

      if (e.target.closest("#next-pic-frame-btn")) {
        const picSec = this.config.sections[this.currentIndex];
        const totalPics = picSec?.content?.photos?.length || 1;
        this.activePictureIndex = (this.activePictureIndex + 1) % totalPics;
        this._rerenderActiveSection();
        return;
      }

      if (e.target.closest("#open-add-pic-modal-btn")) {
        this.picturesModal.classList.add("is-open");
        return;
      }

      // I. Summary Mobile Tabs, Back-Cover Tracklist Jump or Replay
      const summaryTabBtn = e.target.closest("[data-summary-tab]");
      if (summaryTabBtn) {
        this.activeSummaryMobileTab = summaryTabBtn.dataset.summaryTab;
        this._rerenderActiveSection();
        return;
      }

      const gotoRow = e.target.closest("[data-goto]");
      if (gotoRow && gotoRow.classList.contains("sleeve-track-row")) {
        this.goToSection(Number(gotoRow.dataset.goto));
        return;
      }

      if (e.target.closest("#summary-replay-btn")) {
        this.goToSection(0);
        return;
      }

      if (e.target.closest("#summary-add-section-btn")) {
        if (this.isOwnerEditing) {
          this.builderModal.classList.add("is-open");
        } else {
          this._openAuthOrNavigateToOwnStudio();
        }
        return;
      }

      if (e.target.closest("#summary-edit-details-btn")) {
        this._openPersonalStudioModal();
        return;
      }

      if (e.target.closest("#summary-create-account-btn")) {
        this._openAuthOrNavigateToOwnStudio();
        return;
      }
    };

    // Interactive 3D holographic tilt & light sheen on the Collectible Artist Foil Card
    this.stageEl.onmousemove = (e) => {
      const wrap = e.target.closest?.("#active-foil-card-wrap");
      if (!wrap) return;
      const rect = wrap.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotY = (px - 0.5) * 16;
      const rotX = (0.5 - py) * 14;
      wrap.style.setProperty("--foil-tilt-x", `${rotX.toFixed(2)}deg`);
      wrap.style.setProperty("--foil-tilt-y", `${rotY.toFixed(2)}deg`);
      wrap.style.setProperty("--foil-sheen-x", `${(px * 100).toFixed(1)}%`);
      wrap.style.setProperty("--foil-sheen-y", `${(py * 100).toFixed(1)}%`);
    };

    this.stageEl.onmouseleave = () => {
      const wrap = document.getElementById("active-foil-card-wrap");
      if (wrap) {
        wrap.style.setProperty("--foil-tilt-x", "0deg");
        wrap.style.setProperty("--foil-tilt-y", "0deg");
      }
    };
  }

  _openSnapshotModal(presetMode = null) {
    if (!this.snapshotModal) return;
    const activeSec = this.config.sections[this.currentIndex];
    if (presetMode) {
      this.snapshotMode = presetMode;
    } else if (activeSec?.type === "summary") {
      this.snapshotMode = "recap";
    } else {
      this.snapshotMode = "chapter";
    }

    document.querySelectorAll("[data-snap-mode]").forEach((b) =>
      b.classList.toggle("active", b.dataset.snapMode === this.snapshotMode)
    );
    document.querySelectorAll("[data-snap-palette]").forEach((b) =>
      b.classList.toggle("active", b.dataset.snapPalette === this.snapshotPalette)
    );

    this.snapshotModal.classList.add("is-open");
    this.snapshotModal.setAttribute("aria-hidden", "false");
    this._renderSnapshotPreview();
  }

  _closeSnapshotModal() {
    if (!this.snapshotModal || !this.snapshotModal.classList.contains("is-open")) return;
    if (this.snapshotModal.contains(document.activeElement)) {
      document.activeElement.blur();
      this.openSnapshotBtn?.focus?.();
    }
    this.snapshotModal.classList.remove("is-open");
    this.snapshotModal.setAttribute("aria-hidden", "true");
  }

  _openMobileSheet() {
    if (!this.mobileMenuSheet) return;
    if (this.mobileSheetActionsEl) {
      if (this.isOwnerEditing) {
        this.mobileSheetActionsEl.innerHTML = `
          <button class="mobile-sheet-btn mobile-sheet-btn-primary" data-mobile-act="studio" type="button">Edit Review Studio</button>
          <button class="mobile-sheet-btn" data-mobile-act="add-chapter" type="button">＋ Add Chapter</button>
          <button class="mobile-sheet-btn" data-mobile-act="share-link" type="button">Share Link ↗</button>
          <button class="mobile-sheet-btn" data-mobile-act="logout" type="button">Sign Out</button>
        `;
      } else if (this.currentUser) {
        this.mobileSheetActionsEl.innerHTML = `
          <button class="mobile-sheet-btn mobile-sheet-btn-primary" data-mobile-act="signup" type="button">${this.openAuthBtnLabel?.textContent || "My Musika ↗"}</button>
          <button class="mobile-sheet-btn" data-mobile-act="logout" type="button">Sign Out</button>
        `;
      } else {
        this.mobileSheetActionsEl.innerHTML = `
          <button class="mobile-sheet-btn" data-mobile-act="login" type="button">Sign In</button>
          <button class="mobile-sheet-btn mobile-sheet-btn-primary" data-mobile-act="signup" type="button">Create Your Own ↗</button>
        `;
      }
    }

    if (this.mobileSheetChaptersEl) {
      this.mobileSheetChaptersEl.innerHTML = this.config.sections
        .map(
          (sec, idx) => `
          <button class="mobile-chapter-row ${idx === this.currentIndex ? "active" : ""}" data-mobile-goto="${idx}" type="button">
            <span class="mobile-chapter-num">${this._esc(sec.number)}</span>
            <span class="mobile-chapter-meta">
              <strong>${this._esc(sec.title)}</strong>
              <small>♪ ${this._esc(sec.track?.title || "")} — ${this._esc(sec.track?.artist || "")}</small>
            </span>
          </button>
        `
        )
        .join("");
    }

    this.mobileMenuSheet.classList.add("is-open");
    this.mobileMenuSheet.setAttribute("aria-hidden", "false");
    this.mobileMenuBtn?.setAttribute("aria-expanded", "true");
  }

  _closeMobileSheet() {
    if (!this.mobileMenuSheet || !this.mobileMenuSheet.classList.contains("is-open")) return;
    if (this.mobileMenuSheet.contains(document.activeElement)) {
      document.activeElement.blur();
      this.mobileMenuBtn?.focus?.();
    }
    this.mobileMenuSheet.classList.remove("is-open");
    this.mobileMenuSheet.setAttribute("aria-hidden", "true");
    this.mobileMenuBtn?.setAttribute("aria-expanded", "false");
  }

  async _renderSnapshotPreview() {
    if (!this.snapshotCanvas) return;
    const activeSec = this.config.sections[this.currentIndex];
    const musicSec = this.config.sections.find((s) => s.type === "music");
    if (musicSec) {
      this._hydrateMusicArtwork(musicSec);
    }
    // Wait briefly for Google Fonts so canvas renders Instrument Serif & Plus Jakarta Sans sharply
    try {
      await document.fonts?.ready;
    } catch (e) {}

    await renderSnapshotPoster(this.snapshotCanvas, {
      config: this.config,
      section: activeSec,
      mode: this.snapshotMode,
      palette: this.snapshotPalette,
      activeProjectIndex: this.activeProjectIndex,
      activePictureIndex: this.activePictureIndex,
      activeLearningTab: this.activeLearningTab,
      artworkMap: this.artworkUrlCache
    });
  }

  _rerenderActiveSection() {
    const sec = this.config.sections[this.currentIndex];
    const sectionEl = this.stageEl.querySelector(`#section-${sec.id}`);
    if (!sectionEl) return;

    const inner = sectionEl.querySelector(".section-inner");
    inner.innerHTML = `
      ${sec.type !== "intro" ? this._renderStandardHeader(sec) : ""}
      ${this._renderSectionBody(sec)}
    `;
  }

  /* ==========================================================================
     AUDIO ENGINE STATE SYNCHRONIZATION & REAL-TIME VISUALIZER LOOP
     ========================================================================== */
  _bindAudioEvents() {
    this.audio.onChange((state) => {
      document.body.classList.toggle("is-audio-playing", state.isPlaying);

      this.popoverPlayIcon.textContent = state.isPlaying ? "⏸" : "▶";
      this.popoverPlayText.textContent = state.isPlaying ? "Pause Vinyl" : "Spin Track";

      const speakerOnSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
      const speakerOffSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
      this.popoverMuteBtn.innerHTML = state.isMuted ? speakerOffSvg : speakerOnSvg;
      this.quickMuteIcon.innerHTML = state.isMuted ? speakerOffSvg : speakerOnSvg;

      if (state.event === "track-ready") {
        this._updateDiscPopoverMeta(this.config.sections[this.currentIndex]);
      }

      // Update Progress Ring & Scrub Bar
      const dur = state.duration || 60;
      const cur = Math.min(dur, state.currentTime || 0);
      const pct = dur > 0 ? cur / dur : 0;

      const circumference = 257.6;
      this.progressRing.style.strokeDashoffset = String(circumference * (1 - pct));
      this.scrubSlider.value = String(Math.round(pct * 100));
      this.timeCurrentEl.textContent = this._formatTime(cur);
      this.timeTotalEl.textContent = this._formatTime(dur);
    });
  }

  _formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const rem = String(s % 60).padStart(2, "0");
    return `${m}:${rem}`;
  }

  _startVisualizerLoop() {
    const tick = () => {
      const bars = this.audio.getVisualizerBars(16);
      for (let i = 0; i < this.eqBars.length; i++) {
        this.eqBars[i].style.height = `${Math.round(bars[i] * 100)}%`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ==========================================================================
     HANDLERS FOR ADDING CUSTOM SECTIONS & PINNING FUN NOTES
     ========================================================================== */
  _handleAddCustomSection() {
    const title = document.getElementById("custom-sec-title").value.trim();
    const category = document.getElementById("custom-sec-category").value.trim();
    const subtitle = document.getElementById("custom-sec-subtitle").value.trim();
    const songTitle = document.getElementById("custom-song-title").value.trim();
    const songArtist = document.getElementById("custom-song-artist").value.trim();
    const songYt = document.getElementById("custom-song-yt").value.trim();
    const songStory = document.getElementById("custom-song-story").value.trim();
    const layout = document.getElementById("custom-sec-layout").value;
    const paletteKey = document.getElementById("custom-sec-palette").value;
    const rawItems = document.getElementById("custom-sec-items").value.trim();

    if (!title || !songTitle || !songArtist) return;

    const lines = rawItems
      ? rawItems.split("\n").map((l) => l.trim()).filter(Boolean)
      : [
          "Highlight 01 | An unforgettable chapter added to the record.",
          "Highlight 02 | Built and pressed directly in Musika Studio.",
          "Highlight 03 | Every memory has its own soundtrack."
        ];

    const items = lines.map((line, idx) => {
      if (line.includes("|")) {
        const [t, ...rest] = line.split("|");
        return { title: t.trim(), note: rest.join("|").trim() };
      }
      return { title: `Memory #0${idx + 1}`, note: line };
    });

    const newNumber = String(this.config.sections.length + 1).padStart(2, "0");
    const newSection = {
      id: `custom-${Date.now()}`,
      number: newNumber,
      category: category || `Track ${newNumber} • Bonus Chapter`,
      title,
      subtitle,
      type: "custom",
      theme: PALETTE_PRESETS[paletteKey] || PALETTE_PRESETS.sunset,
      track: {
        title: songTitle,
        artist: songArtist,
        album: "Custom Pressing",
        searchQuery: `${songTitle} ${songArtist}`,
        youtubeId: songYt || "",
        localSrc: "",
        story: songStory || `Selected as the official soundtrack for ${title}.`,
        lyricQuote: `“${songTitle} — ${songArtist}”`,
        bpm: 112
      },
      floatingProps: [
        { emoji: "💿", label: "BONUS LP", x: 9, y: 18, size: "lg", rot: -12 },
        { emoji: "✨", label: title.toUpperCase().slice(0, 10), x: 86, y: 20, size: "md", rot: 12 },
        { emoji: "🎶", label: "CUSTOM", x: 12, y: 76, size: "md", rot: 8 }
      ],
      content: {
        layout,
        items
      }
    };

    // Insert before "Year in Summary" or at the end
    const summaryIdx = this.config.sections.findIndex((s) => s.id === "summary");
    let targetIdx = this.config.sections.length;
    if (summaryIdx !== -1) {
      this.config.sections.splice(summaryIdx, 0, newSection);
      targetIdx = summaryIdx;
    } else {
      this.config.sections.push(newSection);
    }

    // Renumber all sections cleanly
    this.config.sections.forEach((s, i) => {
      s.number = String(i + 1).padStart(2, "0");
    });

    this._saveConfig();
    this._renderAll();
    this.builderModal.classList.remove("is-open");
    this.addSectionForm.reset();
    this.goToSection(targetIdx);
  }

  _handleAddFunNote() {
    const date = document.getElementById("fun-note-date").value.trim();
    const tag = document.getElementById("fun-note-tag").value.trim();
    const note = document.getElementById("fun-note-text").value.trim();
    if (!note) return;

    const funSec = this.config.sections.find((s) => s.id === "fun");
    if (funSec && funSec.content && Array.isArray(funSec.content.notes)) {
      const colors = ["#FFF07C", "#FFD6E8", "#C8F7DC", "#D4E9FF", "#FFE5B4", "#E9D5FF"];
      funSec.content.notes.unshift({
        id: `n-${Date.now()}`,
        date: date.toUpperCase() || "JUST NOW",
        tag: tag || "Memory",
        color: colors[funSec.content.notes.length % colors.length],
        rotation: (Math.random() * 4 - 2).toFixed(1),
        pin: "📌",
        note
      });
      this._saveConfig();
      this._rerenderActiveSection();
    }

    this.funNoteModal.classList.remove("is-open");
    this.addFunNoteForm.reset();
  }

  _handleAddPicture() {
    const title = document.getElementById("pic-title-input").value.trim();
    const location = document.getElementById("pic-location-input").value.trim();
    const date = document.getElementById("pic-date-input").value.trim();
    const urlInput = document.getElementById("pic-url-input").value.trim();
    const caption = document.getElementById("pic-caption-input").value.trim();
    const fileInput = document.getElementById("pic-file-input");
    const file = fileInput?.files?.[0];

    if (!title || !caption) return;

    const finalizePicture = (resolvedImgUrl) => {
      const picSec = this.config.sections.find((s) => s.id === "pictures");
      if (picSec && picSec.content && Array.isArray(picSec.content.photos)) {
        const nextFrameNum = String(picSec.content.photos.length + 1).padStart(2, "0") + "A";
        picSec.content.photos.unshift({
          id: `pic-${Date.now()}`,
          frame: nextFrameNum,
          title,
          date: date.toUpperCase() || "2026",
          location: location || "Captured Live",
          tag: "35mm",
          rotation: Number((Math.random() * 3 - 1.5).toFixed(1)),
          imageUrl:
            resolvedImgUrl ||
            "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
          caption
        });
        this.activePictureIndex = 0;
        this._saveConfig();
        this._rerenderActiveSection();
      }
      this.picturesModal.classList.remove("is-open");
      this.addPictureForm.reset();
    };

    if (file) {
      const reader = new FileReader();
      reader.onload = () => finalizePicture(reader.result);
      reader.readAsDataURL(file);
    } else {
      finalizePicture(urlInput);
    }
  }

  /* ==========================================================================
     MULTI-TENANT ACCOUNT AUTHENTICATION & PERSONAL STUDIO EDITOR
     ========================================================================== */
  _setAuthModalTab(mode = "signup") {
    document.querySelectorAll("[data-auth-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.authTab === mode);
    });
    if (this.authModalTitle) {
      this.authModalTitle.textContent =
        mode === "login" ? "Sign In to Your Musika Studio" : "Press Your Own Year to Vinyl";
    }
    this.authErrorBanner.hidden = true;
    this.signupForm.hidden = mode !== "signup";
    this.loginForm.hidden = mode !== "login";
  }

  _openAuthOrNavigateToOwnStudio(initialTab = "signup") {
    if (this.currentUser) {
      // Already signed in: switch directly to their own editable review
      window.history.pushState({}, "", `/?u=${encodeURIComponent(this.currentUser.username)}`);
      this.viewingUsername = this.currentUser.username;
      if (this.mySavedReview) {
        this.config = structuredClone(this.mySavedReview);
        this.isOwnerEditing = true;
        this._syncTopbarAuthUI();
        this._renderAll();
        this.goToSection(0, { initial: true });
      } else {
        this._loadUserReviewByHandle(this.currentUser.username);
      }
      return;
    }
    this._setAuthModalTab(initialTab);
    this.authModal.classList.add("is-open");
    this.authModal.setAttribute("aria-hidden", "false");
  }

  _bindAuthAndStudioEvents() {
    if (this.openAuthBtn) {
      this.openAuthBtn.addEventListener("click", () => this._openAuthOrNavigateToOwnStudio("signup"));
    }

    if (this.openLoginBtn) {
      this.openLoginBtn.addEventListener("click", () => this._openAuthOrNavigateToOwnStudio("login"));
    }

    if (this.closeAuthModalBtn) {
      this.closeAuthModalBtn.addEventListener("click", () => {
        this.authModal.classList.remove("is-open");
      });
    }

    // Auth Modal Tabs (Sign Up vs Sign In)
    document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this._setAuthModalTab(btn.dataset.authTab);
      });
    });

    if (this.backToTemplateBtn) {
      this.backToTemplateBtn.addEventListener("click", () => {
        this.authModal.classList.remove("is-open");
        window.history.pushState({}, "", "/");
        this.viewingUsername = null;
        this.isOwnerEditing = false;
        this.config = structuredClone(DEFAULT_MUSIKA_CONFIG);
        this._syncTopbarAuthUI();
        this._renderAll();
        this.goToSection(0, { initial: true });
      });
    }

    // Sign Up Submission
    if (this.signupForm) {
      this.signupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        this.authErrorBanner.hidden = true;
        const displayName = document.getElementById("signup-display-name").value.trim();
        const username = document.getElementById("signup-username").value.trim();
        const email = document.getElementById("signup-email").value.trim();
        const password = document.getElementById("signup-password").value;
        const year = document.getElementById("signup-year").value.trim() || "2026";
        const bio = document.getElementById("signup-bio").value.trim();

        try {
          const res = await fetch("/api/auth/signup", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ displayName, username, email, password, year, bio })
          });
          const data = await res.json();
          if (!res.ok) {
            this.authErrorBanner.textContent = data.error || "Could not create account.";
            this.authErrorBanner.hidden = false;
            return;
          }
          this._onAuthSuccess(data);
        } catch (err) {
          this.authErrorBanner.textContent = "Network error while creating account.";
          this.authErrorBanner.hidden = false;
        }
      });
    }

    // Sign In Submission
    if (this.loginForm) {
      this.loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        this.authErrorBanner.hidden = true;
        const identifier = document.getElementById("login-identifier").value.trim();
        const password = document.getElementById("login-password").value;

        try {
          const res = await fetch("/api/auth/login", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ identifier, password })
          });
          const data = await res.json();
          if (!res.ok) {
            this.authErrorBanner.textContent = data.error || "Invalid credentials.";
            this.authErrorBanner.hidden = false;
            return;
          }
          this._onAuthSuccess(data);
        } catch (err) {
          this.authErrorBanner.textContent = "Network error while signing in.";
          this.authErrorBanner.hidden = false;
        }
      });
    }

    // Logout
    if (this.logoutBtn) {
      this.logoutBtn.addEventListener("click", async () => {
        fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          headers: this._authHeaders()
        }).catch(() => {});
        this._clearAuth();
        window.history.pushState({}, "", "/");
        this.viewingUsername = null;
        this.config = structuredClone(DEFAULT_MUSIKA_CONFIG);
        this._syncTopbarAuthUI();
        this._renderAll();
        this.goToSection(0, { initial: true });
      });
    }

    // Share Public Review Link
    if (this.shareReviewBtn) {
      this.shareReviewBtn.addEventListener("click", async () => {
        const handle = this.viewingUsername || this.currentUser?.username;
        const shareUrl = handle
          ? `${window.location.origin}/?u=${encodeURIComponent(handle)}`
          : window.location.origin;
        try {
          await navigator.clipboard.writeText(shareUrl);
          const prevText = this.shareReviewBtnLabel.textContent;
          this.shareReviewBtnLabel.textContent = "✓ Link Copied!";
          setTimeout(() => {
            this.shareReviewBtnLabel.textContent = prevText;
          }, 2200);
        } catch (e) {
          window.prompt("Copy your public Musika Year-in-Review link:", shareUrl);
        }
      });
    }

    // Open Full-Page Musika Studio Editor Workspace
    if (this.openStudioBtn) {
      this.openStudioBtn.addEventListener("click", () => this._openPersonalStudioModal(this.currentIndex));
    }

    if (this.closeStudioPageBtn) {
      this.closeStudioPageBtn.addEventListener("click", () => this._closePersonalStudioPage());
    }

    if (this.studioSelectIdentityBtn) {
      this.studioSelectIdentityBtn.addEventListener("click", () => {
        this.studioSelectedTarget = "identity";
        this._renderStudioSidebar();
        this._renderStudioMainCanvas();
        this._syncViewUrlState();
      });
    }

    if (this.studioAddChapterBtn) {
      this.studioAddChapterBtn.addEventListener("click", () => {
        this._studioAddNewChapter();
      });
    }

    if (this.studioSaveAllBtn) {
      this.studioSaveAllBtn.addEventListener("click", async () => {
        await this._studioFlushAndSaveToCloud();
      });
    }

    if (this.studioExportJsonBtn) {
      this.studioExportJsonBtn.addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(this.config, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `musika-${this.currentUser?.username || "review"}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    if (this.studioTopbarResetBtn) {
      this.studioTopbarResetBtn.addEventListener("click", () => {
        this._promptResetToTotalDefault();
      });
    }

    if (this.closeResetConfirmBtn) {
      this.closeResetConfirmBtn.addEventListener("click", () => this._closeResetConfirmModal());
    }
    if (this.cancelResetConfirmBtn) {
      this.cancelResetConfirmBtn.addEventListener("click", () => this._closeResetConfirmModal());
    }
    if (this.confirmResetDefaultBtn) {
      this.confirmResetDefaultBtn.addEventListener("click", async () => {
        await this._executeResetToTotalDefault();
      });
    }

    if (this.viewDefaultPortfolioBtn) {
      this.viewDefaultPortfolioBtn.addEventListener("click", () => {
        this._closePersonalStudioPage();
        window.history.pushState({}, "", "/");
        this.viewingUsername = null;
        this.isOwnerEditing = false;
        this.config = structuredClone(DEFAULT_MUSIKA_CONFIG);
        this._syncTopbarAuthUI();
        this._renderAll();
        this.goToSection(0, { initial: true });
      });
    }
  }

  _onAuthSuccess(data) {
    // Session lives securely in HttpOnly cookie; purge any legacy localStorage token
    this.authToken = "";
    localStorage.removeItem(AUTH_TOKEN_KEY);
    this.currentUser = data.user;
    this.mySavedReview = data.review;

    this.config = structuredClone(data.review);
    this.viewingUsername = data.user.username;
    this.isOwnerEditing = true;

    window.history.pushState({}, "", `/?u=${encodeURIComponent(data.user.username)}`);
    this.authModal.classList.remove("is-open");
    this.signupForm.reset();
    this.loginForm.reset();

    this._syncTopbarAuthUI();
    this._renderAll();
    this.goToSection(0, { initial: true });
  }

  /* ==========================================================================
     FULL-PAGE MUSIKA STUDIO WORKSPACE (EDIT ALL SECTIONS, MUSIC & ARRANGEMENTS)
     ========================================================================== */
  _openPersonalStudioModal(initialTarget = this.currentIndex) {
    if (!this.isOwnerEditing) return;
    this.isStudioOpen = true;
    this.studioSelectedTarget =
      typeof initialTarget === "number" && this.config.sections[initialTarget]
        ? initialTarget
        : "identity";

    if (this.studioHandleLabel) {
      this.studioHandleLabel.textContent = `@${this.currentUser?.username || "owner"}`;
    }
    this.personalStudioModal.hidden = false;
    this.personalStudioModal.setAttribute("aria-hidden", "false");
    this._renderStudioSidebar();
    this._renderStudioMainCanvas();
    this._syncViewUrlState();
  }

  _closePersonalStudioPage() {
    this.isStudioOpen = false;
    this.personalStudioModal.hidden = true;
    this.personalStudioModal.setAttribute("aria-hidden", "true");
    this._syncTopbarAuthUI();
    this._renderAll();
    const targetIdx =
      typeof this.studioSelectedTarget === "number"
        ? Math.min(this.studioSelectedTarget, this.config.sections.length - 1)
        : this.currentIndex;
    this.goToSection(Math.max(0, targetIdx), { initial: true });
    this._syncViewUrlState();
  }

  _markStudioDirty(msg = "Unsaved changes — Click Save & Publish") {
    if (!this.studioSaveIndicator) return;
    this.studioSaveIndicator.textContent = msg;
    this.studioSaveIndicator.classList.add("is-saving");
  }

  async _studioFlushAndSaveToCloud() {
    if (this.studioSaveIndicator) {
      this.studioSaveIndicator.textContent = "Saving to Cloudflare D1...";
      this.studioSaveIndicator.classList.add("is-saving");
    }
    this.config.sections.forEach((s, i) => {
      s.number = String(i + 1).padStart(2, "0");
    });
    await this._saveConfig();
    this.mySavedReview = structuredClone(this.config);
    this._renderStudioSidebar();
    if (this.studioSaveIndicator) {
      this.studioSaveIndicator.textContent = "✓ Saved & Published to Cloud";
      this.studioSaveIndicator.classList.remove("is-saving");
    }
  }

  _extractYoutubeId(rawInput) {
    const val = String(rawInput || "").trim();
    if (!val) return "";
    const match = val.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
    if (/^[a-zA-Z0-9_-]{11}$/.test(val)) return val;
    return val;
  }

  _ensureContentStructureForType(sec, newType) {
    sec.type = newType;
    sec.content = sec.content || {};
    const c = sec.content;

    if (newType === "intro") {
      c.badge = c.badge || `ANNUAL PRESSING • ${this.config.meta?.year || "2026"}`;
      c.headlineItalic = c.headlineItalic || "A Year in";
      c.headlineBold = c.headlineBold || "Full Volume.";
      c.bioParagraph = c.bioParagraph || sec.subtitle || "Three hundred and sixty-five days pressed to vinyl.";
      c.linerIndex = c.linerIndex || ["09 Chapters", "09 Soundtracks", "33⅓ RPM LP"];
      c.vibeStickers = c.vibeStickers || ["Side A: Growth & Craft", "Side B: People & Memories"];
    } else if (newType === "goals") {
      c.pullQuote = c.pullQuote || "Promises kept, habits built, and detours that turned out better than the plan.";
      if (!Array.isArray(c.goals) || !c.goals.length) {
        c.goals = [
          {
            id: `g-${Date.now()}-1`,
            index: "01",
            title: "First Major Milestone of the Year",
            category: "Craft",
            status: "crushed",
            statusLabel: "KEPT",
            month: "MAY",
            note: "What happened and why this milestone mattered."
          },
          {
            id: `g-${Date.now()}-2`,
            index: "02",
            title: "Habit or Skill Built Consistently",
            category: "Habit",
            status: "progress",
            statusLabel: "IN MOTION",
            month: "ONGOING",
            note: "Progress made across the year."
          }
        ];
      }
    } else if (newType === "music") {
      if (!Array.isArray(c.stats) || !c.stats.length) {
        c.stats = [
          { label: "Time With Headphones On", value: "48,000 min", sub: "Soundtrack to the year" },
          { label: "Most Played Genre", value: "Indie & Soul", sub: "Heavy rotation" },
          { label: "Peak Listening Hour", value: "11:00 PM", sub: "Late-night sessions" }
        ];
      }
      if (!Array.isArray(c.topTracks) || !c.topTracks.length) {
        c.topTracks = [
          {
            rank: "A1",
            title: sec.track?.title || "Favorite Song",
            artist: sec.track?.artist || "Artist",
            plays: "200 plays",
            searchQuery: `${sec.track?.title || ""} ${sec.track?.artist || ""}`.trim(),
            youtubeId: sec.track?.youtubeId || "",
            startSec: sec.track?.startSec || 45
          }
        ];
      }
      if (!Array.isArray(c.topArtists)) {
        c.topArtists = [sec.track?.artist || "Top Artist"];
      }
    } else if (newType === "learning") {
      if (!Array.isArray(c.tabs) || !c.tabs.length) {
        c.tabs = [
          {
            id: "skills",
            label: "What I Practiced",
            items: [{ title: "Key Craft or Skill", badge: "Craft", note: "What I learned practicing this." }]
          },
          {
            id: "books",
            label: "Books That Stayed With Me",
            items: [{ title: "Favorite Book of the Year", badge: "Author", note: "Key takeaway or quote." }]
          },
          {
            id: "lessons",
            label: "Notes to Self",
            items: [{ title: "Lesson I Want to Remember", badge: "Note 01", note: "Why this changed my perspective." }]
          }
        ];
      }
    } else if (newType === "projects") {
      if (!Array.isArray(c.projects) || !c.projects.length) {
        c.projects = [
          {
            id: `p-${Date.now()}`,
            number: "01",
            title: "Featured Project Title",
            role: "Creator",
            status: "Shipped",
            impact: "2026 Release",
            description: "What I built, why I built it, and how it turned out.",
            metrics: ["Key Highlight 01", "Key Highlight 02", "Key Highlight 03"],
            tags: ["Design", "Engineering"],
            linkLabel: "View Project ↗"
          }
        ];
      }
    } else if (newType === "impact") {
      if (!Array.isArray(c.metrics) || !c.metrics.length) {
        c.metrics = [
          { number: "25+", unit: "Hours", label: "Mentoring & helping others" },
          { number: "10", unit: "Essays", label: "Notes & guides shared" },
          { number: "5", unit: "Events", label: "Gatherings & collaborations" },
          { number: "100%", unit: "Gratitude", label: "For the community" }
        ];
      }
      if (!Array.isArray(c.kindWords) || !c.kindWords.length) {
        c.kindWords = [
          {
            quote: "A kind note or message from someone you worked with or helped this year.",
            author: "Friend / Collaborator",
            context: "Note",
            postmark: "2026"
          }
        ];
      }
    } else if (newType === "fun") {
      if (!Array.isArray(c.notes) || !c.notes.length) {
        c.notes = [
          {
            id: `n-${Date.now()}-1`,
            date: "SUMMER • LATE NIGHT",
            tag: "Side Quest",
            color: "#FFF185",
            rotation: -2,
            note: "A funny, unscripted memory from the year that deserves its own sticky note."
          },
          {
            id: `n-${Date.now()}-2`,
            date: "AUTUMN • WEEKEND",
            tag: "Good Times",
            color: "#FFD9E8",
            rotation: 1.8,
            note: "Another candid moment worth keeping on the wall."
          }
        ];
      }
    } else if (newType === "pictures") {
      c.filmRollName = c.filmRollName || "Contact Sheet • 2026";
      if (!Array.isArray(c.photos) || !c.photos.length) {
        c.photos = [
          {
            id: `pic-${Date.now()}`,
            frame: "01",
            title: "Favorite Snapshot",
            date: "2026",
            location: "Memorable Place",
            rotation: -1.4,
            imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
            caption: "The story behind this photograph."
          }
        ];
      }
    } else if (newType === "summary") {
      c.headline = c.headline || `That’s a Wrap on ${this.config.meta?.year || "2026"}.`;
      c.closingNote =
        c.closingNote ||
        "Grateful for the lessons, the people at the table, and the songs that carried me through.";
      c.nextYearWord = c.nextYearWord || "Intentional";
    }
  }

  _renderStudioSidebar() {
    if (!this.studioChapterListEl) return;
    this.studioSelectIdentityBtn.classList.toggle("active", this.studioSelectedTarget === "identity");

    const layoutLabels = {
      intro: "Vinyl Jacket Intro",
      goals: "Field Ledger Cards",
      music: "J-Card & Tracklist",
      learning: "Tabbed Margin Slips",
      projects: "Gatefold Case Study",
      impact: "Stat Ribbon & Postcards",
      fun: "Flowing Sticky Notes",
      pictures: "Instant Print & Filmstrip",
      summary: "Closing Letter & LP Back",
      custom: "Custom Cards / Notes"
    };

    this.studioChapterListEl.innerHTML = this.config.sections
      .map(
        (sec, idx) => `
        <div
          class="studio-nav-item ${this.studioSelectedTarget === idx ? "active" : ""}"
          data-studio-select-sec="${idx}"
          role="button"
          tabindex="0"
        >
          <span class="studio-nav-num" style="--nav-dot:${this._escapeAttr(sec.theme?.accent || "#E84E1B")};">${String(idx + 1).padStart(2, "0")}</span>
          <div class="studio-nav-meta">
            <strong>${this._escapeAttr(sec.title)}</strong>
            <span>${layoutLabels[sec.type] || sec.type} • ♪ ${this._escapeAttr(sec.track?.title || "Untitled")}</span>
          </div>
          <div class="studio-order-btns">
            <button
              class="studio-order-btn"
              data-studio-move-up="${idx}"
              type="button"
              title="Move chapter earlier"
              ${idx === 0 ? "disabled" : ""}
            >↑</button>
            <button
              class="studio-order-btn"
              data-studio-move-down="${idx}"
              type="button"
              title="Move chapter later"
              ${idx === this.config.sections.length - 1 ? "disabled" : ""}
            >↓</button>
          </div>
        </div>
      `
      )
      .join("");

    // Bind sidebar click events
    this.studioChapterListEl.querySelectorAll("[data-studio-select-sec]").forEach((row) => {
      row.addEventListener("click", (e) => {
        const upBtn = e.target.closest("[data-studio-move-up]");
        const downBtn = e.target.closest("[data-studio-move-down]");
        if (upBtn) {
          e.stopPropagation();
          this._studioMoveChapter(Number(upBtn.dataset.studioMoveUp), -1);
          return;
        }
        if (downBtn) {
          e.stopPropagation();
          this._studioMoveChapter(Number(downBtn.dataset.studioMoveDown), 1);
          return;
        }
        this.studioSelectedTarget = Number(row.dataset.studioSelectSec);
        this.currentIndex = this.studioSelectedTarget;
        this._renderStudioSidebar();
        this._renderStudioMainCanvas();
        this._syncViewUrlState();
      });
    });
  }

  _studioMoveChapter(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= this.config.sections.length) return;
    const temp = this.config.sections[index];
    this.config.sections[index] = this.config.sections[target];
    this.config.sections[target] = temp;
    this.config.sections.forEach((s, i) => {
      s.number = String(i + 1).padStart(2, "0");
    });
    if (this.studioSelectedTarget === index) {
      this.studioSelectedTarget = target;
    } else if (this.studioSelectedTarget === target) {
      this.studioSelectedTarget = index;
    }
    this._markStudioDirty();
    this._renderStudioSidebar();
    this._renderStudioMainCanvas();
  }

  _studioAddNewChapter() {
    const newNumber = String(this.config.sections.length + 1).padStart(2, "0");
    const newSec = {
      id: `chapter-${Date.now()}`,
      number: newNumber,
      category: `Side B • Track ${newNumber}`,
      title: "New Chapter",
      subtitle: "A new chapter in my year-in-review.",
      type: "goals",
      theme: structuredClone(PALETTE_PRESETS.sunset),
      track: {
        title: "Midnight City",
        artist: "M83",
        album: "Hurry Up, We're Dreaming",
        searchQuery: "Midnight City M83",
        youtubeId: "dX3k_QDnzHE",
        youtubeIds: ["dX3k_QDnzHE"],
        startSec: 45,
        story: "The soundtrack for this chapter of the year.",
        lyricQuote: "“Waiting in a car… waiting for a ride in the dark.”",
        bpm: 105
      },
      floatingProps: [
        { kind: "stamp", label: `TRACK ${newNumber}`, x: 8, y: 18, rot: -8 },
        { kind: "doodle-star", label: "2026", x: 86, y: 20, rot: 10 }
      ],
      content: {}
    };
    this._ensureContentStructureForType(newSec, "goals");

    // Insert right before summary if summary exists at end
    const sumIdx = this.config.sections.findIndex((s) => s.type === "summary");
    let insertAt = this.config.sections.length;
    if (sumIdx !== -1) {
      this.config.sections.splice(sumIdx, 0, newSec);
      insertAt = sumIdx;
    } else {
      this.config.sections.push(newSec);
    }
    this.config.sections.forEach((s, i) => {
      s.number = String(i + 1).padStart(2, "0");
    });

    this.studioSelectedTarget = insertAt;
    this._markStudioDirty();
    this._renderStudioSidebar();
    this._renderStudioMainCanvas();
  }

  /* ==========================================================================
     MAIN STUDIO EDITOR CANVAS RENDERER
     ========================================================================== */
  _renderStudioMainCanvas() {
    if (!this.studioMainCanvasEl) return;

    if (this.studioSelectedTarget === "identity") {
      this._renderStudioIdentityEditor();
      return;
    }

    const secIdx = Number(this.studioSelectedTarget);
    const sec = this.config.sections[secIdx];
    if (!sec) {
      this.studioSelectedTarget = "identity";
      this._renderStudioIdentityEditor();
      return;
    }

    const activeTab = this.studioActiveSubTab || "content";
    const accentColor = sec.theme?.accent || "#E84E1B";
    const bgColor = sec.theme?.bg || "#16141f";
    const textColor = sec.theme?.text || "#FAF8FF";

    const layoutOptions = [
      { id: "intro", num: "01", name: "Vinyl Jacket Intro", desc: "LP Sleeve + Hero Headline + Bio" },
      { id: "goals", num: "02", name: "Field Ledger Cards", desc: "Filterable Stamped Milestone Grid" },
      { id: "music", num: "03", name: "J-Card & Tracklist", desc: "3 Listening Stats + Interactive Crate" },
      { id: "learning", num: "04", name: "Tabbed Margin Slips", desc: "3 Switchable Decks of Dog-Eared Notes" },
      { id: "projects", num: "05", name: "Gatefold Case Study", desc: "Project Index + Spotlight Spread" },
      { id: "impact", num: "06", name: "Stat Ribbon & Postcards", desc: "4 Counter Columns + Saved Postcards" },
      { id: "fun", num: "07", name: "Sticky Note River", desc: "Dual-Lane Flowing Handwritten Scraps" },
      { id: "pictures", num: "08", name: "Polaroid & 35mm Sheet", desc: "Instant Print Frame + Contact Sheet" },
      { id: "summary", num: "09", name: "Closing Letter & LP Back", desc: "Final Reflection + Full Record Tracklist" }
    ];

    const paletteSwatches = [
      { id: "sunset", name: "Cream & Tangerine", bg: "#FBF5EC", accent: "#E84E1B", text: "#16131A" },
      { id: "emerald", name: "Alpine Emerald", bg: "#10241D", accent: "#EFA055", text: "#F3FAF6" },
      { id: "neon", name: "Obsidian & Lime", bg: "#0D0B14", accent: "#C8F526", text: "#FAF8FF" },
      { id: "cosmic", name: "Deep Indigo & Mint", bg: "#161436", accent: "#5EEAD4", text: "#F8FAFC" },
      { id: "pastel", name: "Warm Paper & Rose", bg: "#FBF2D5", accent: "#E8357E", text: "#1D1924" }
    ];

    this.studioMainCanvasEl.innerHTML = `
      <!-- LIVE CHAPTER BANNER & WORKSPACE MODE TABS -->
      <div class="studio-hero-banner" style="--st-accent:${this._escapeAttr(accentColor)}; --st-bg:${this._escapeAttr(bgColor)}; --st-text:${this._escapeAttr(textColor)};">
        <div class="studio-hero-top">
          <div class="studio-hero-identity">
            <div class="studio-hero-eyebrow-row">
              <span class="studio-track-badge">TRACK ${sec.number}</span>
              <input
                type="text"
                id="st-sec-category"
                class="studio-inline-eyebrow-input"
                value="${this._escapeAttr(sec.category || `Side A • Track ${sec.number}`)}"
                placeholder="Side A • Track ${sec.number}"
                title="Click to edit eyebrow label"
              />
            </div>
            <input
              type="text"
              id="st-sec-title"
              class="studio-inline-title-input"
              value="${this._escapeAttr(sec.title)}"
              placeholder="Chapter Title..."
              title="Click to edit chapter title"
            />
            <input
              type="text"
              id="st-sec-subtitle"
              class="studio-inline-subtitle-input"
              value="${this._escapeAttr(sec.subtitle || "")}"
              placeholder="Write a one-line subtitle or reflection for this chapter..."
              title="Click to edit chapter subtitle"
            />
          </div>

          <div class="studio-hero-actions">
            <button class="studio-chip-btn" id="studio-preview-this-sec-btn" type="button" title="Jump to this chapter on the live stage">
              Open Track ${sec.number} ↗
            </button>
            <button class="studio-chip-btn" id="studio-sec-dup-btn" type="button" title="Duplicate this chapter">
              Duplicate
            </button>
            <button class="studio-chip-btn is-danger" id="studio-sec-del-btn" type="button" title="Delete this chapter">
              Delete
            </button>
          </div>
        </div>

        <!-- 3-STEP FOCUSED WORKSPACE TABS -->
        <div class="studio-subtab-bar" role="tablist">
          <button
            class="studio-subtab-btn ${activeTab === "content" ? "active" : ""}"
            data-studio-subtab="content"
            type="button"
          >
            <span class="subtab-step">01</span>
            <div class="subtab-copy">
              <strong>Story & Cards</strong>
              <span>Headlines, cards, notes & photos</span>
            </div>
          </button>

          <button
            class="studio-subtab-btn ${activeTab === "music" ? "active" : ""}"
            data-studio-subtab="music"
            type="button"
          >
            <span class="subtab-step">02</span>
            <div class="subtab-copy">
              <strong>Soundtrack & Lyrics</strong>
              <span>${this._escapeAttr(sec.track?.title || "Pick a song")} — ${this._escapeAttr(sec.track?.artist || "Artist")}</span>
            </div>
          </button>

          <button
            class="studio-subtab-btn ${activeTab === "design" ? "active" : ""}"
            data-studio-subtab="design"
            type="button"
          >
            <span class="subtab-step">03</span>
            <div class="subtab-copy">
              <strong>Layout, Colors & Stamps</strong>
              <span>Arrangement style, palette & stamps</span>
            </div>
          </button>
        </div>
      </div>

      <!-- TAB 1: STORY & CARDS (CLEAN VISUAL ITEM EDITOR) -->
      <div class="studio-tab-pane" ${activeTab === "content" ? "" : "hidden"}>
        <div class="studio-panel-card" id="studio-items-panel">
          ${this._renderStudioSectionItemsHTML(sec, secIdx)}
        </div>
      </div>

      <!-- TAB 2: SOUNDTRACK & LYRICS (TURNTABLE DECK EDITOR) -->
      <div class="studio-tab-pane" ${activeTab === "music" ? "" : "hidden"}>
        <div class="studio-panel-card">
          <div class="studio-song-magic-box">
            <div class="magic-box-label">
              <strong>Song & Lyric Lookup</strong>
              <span>Search by song title and artist to pull the audio stream, cover artwork, and lyrics.</span>
            </div>
            <div class="studio-song-search-bar">
              <input
                type="text"
                id="st-song-auto-query"
                placeholder="e.g. Youth Glass Animals, Location Dave, My Way Frank Sinatra..."
              />
              <button class="btn-primary" id="st-song-auto-btn" type="button">Find Song & Lyrics</button>
            </div>
          </div>

          <div class="studio-turntable-card">
            <div class="studio-turntable-disc-preview" style="--tt-accent:${this._escapeAttr(accentColor)};">
              <div class="studio-mini-vinyl">
                ${
                  sec.track?.artworkUrl
                    ? `<img src="${this._escapeAttr(sec.track.artworkUrl)}" alt="" />`
                    : `<span>♪</span>`
                }
              </div>
              <button class="btn-primary studio-audition-btn" id="st-audition-song-btn" type="button">
                ▶ Test 1-Min Hook
              </button>
            </div>

            <div class="studio-turntable-fields">
              <div class="form-grid-3">
                <label class="form-field">
                  <span>Song Title *</span>
                  <input type="text" id="st-song-title" value="${this._escapeAttr(sec.track?.title || "")}" />
                </label>
                <label class="form-field">
                  <span>Artist *</span>
                  <input type="text" id="st-song-artist" value="${this._escapeAttr(sec.track?.artist || "")}" />
                </label>
                <label class="form-field">
                  <span>Album Name</span>
                  <input type="text" id="st-song-album" value="${this._escapeAttr(sec.track?.album || "")}" />
                </label>
              </div>

              <div class="form-grid-2">
                <label class="form-field">
                  <span>1-Minute Hook Start Time (Seconds into song)</span>
                  <div class="studio-time-input-row">
                    <input type="number" id="st-song-start" min="0" max="900" value="${Number(sec.track?.startSec ?? 45)}" />
                    <span class="studio-time-hint">Plays from <strong>${Math.floor(Number(sec.track?.startSec ?? 45) / 60)}:${String(Number(sec.track?.startSec ?? 45) % 60).padStart(2, "0")}</strong> for 60s</span>
                  </div>
                </label>
                <label class="form-field">
                  <span>YouTube Link or Video ID (Auto-filled)</span>
                  <input type="text" id="st-song-yt" value="${this._escapeAttr(sec.track?.youtubeId || "")}" placeholder="e.g. krQ0JhNX9Iw or paste YouTube URL" />
                </label>
              </div>

              <label class="form-field">
                <span>Highlighted Song Lyric Quote (Shown on the vinyl sleeve)</span>
                <input type="text" id="st-song-lyric" value="${this._escapeAttr(sec.track?.lyricQuote || "")}" placeholder="“Highlighted line from the song lyrics…”" />
              </label>

              <label class="form-field">
                <span>Why This Song Fits This Chapter (Your Personal Liner Note)</span>
                <textarea id="st-song-story" rows="2" placeholder="Why does this song remind you of this chapter of your year?">${this._escapeAttr(sec.track?.story || "")}</textarea>
              </label>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 3: LAYOUT, COLORS & FLOATING STAMPS -->
      <div class="studio-tab-pane" ${activeTab === "design" ? "" : "hidden"}>
        <div class="studio-panel-card">
          <div class="studio-panel-header">
            <div>
              <span class="studio-panel-eyebrow">1. SECTION DISPLAY ARRANGEMENT</span>
              <h2 class="studio-panel-title">Choose How This Chapter Looks</h2>
            </div>
          </div>

          <div class="studio-layout-picker-grid">
            ${layoutOptions
              .map(
                (opt) => `
              <button
                type="button"
                class="studio-layout-card ${sec.type === opt.id ? "active" : ""}"
                data-pick-layout="${opt.id}"
              >
                <span class="layout-card-num">${opt.num}</span>
                <strong>${opt.name}</strong>
                <span>${opt.desc}</span>
              </button>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="studio-panel-card">
          <div class="studio-panel-header">
            <div>
              <span class="studio-panel-eyebrow">2. CHAPTER COLOR PALETTE</span>
              <h2 class="studio-panel-title">One-Click Theme Swatches & Custom Colors</h2>
            </div>
          </div>

          <div class="studio-swatch-row">
            ${paletteSwatches
              .map(
                (sw) => `
              <button
                type="button"
                class="studio-swatch-pill"
                data-pick-palette="${sw.id}"
              >
                <span class="swatch-dots">
                  <i style="background:${sw.bg};"></i>
                  <i style="background:${sw.accent};"></i>
                  <i style="background:${sw.text};"></i>
                </span>
                <span>${sw.name}</span>
              </button>
            `
              )
              .join("")}
          </div>

          <div class="form-grid-3">
            <label class="form-field">
              <span>Background Color</span>
              <div class="studio-color-row">
                <input type="color" id="st-theme-bg-picker" value="${this._toHexColor(sec.theme?.bg, "#16141f")}" />
                <input type="text" id="st-theme-bg-text" value="${this._escapeAttr(sec.theme?.bg || "#16141f")}" />
              </div>
            </label>
            <label class="form-field">
              <span>Primary Accent Color</span>
              <div class="studio-color-row">
                <input type="color" id="st-theme-accent-picker" value="${this._toHexColor(sec.theme?.accent, "#E84E1B")}" />
                <input type="text" id="st-theme-accent-text" value="${this._escapeAttr(sec.theme?.accent || "#E84E1B")}" />
              </div>
            </label>
            <label class="form-field">
              <span>Text Color</span>
              <div class="studio-color-row">
                <input type="color" id="st-theme-text-picker" value="${this._toHexColor(sec.theme?.text, "#FAF8FF")}" />
                <input type="text" id="st-theme-text-text" value="${this._escapeAttr(sec.theme?.text || "#FAF8FF")}" />
              </div>
            </label>
          </div>
        </div>

        <div class="studio-panel-card">
          <div class="studio-panel-header">
            <div>
              <span class="studio-panel-eyebrow">3. AMBIENT STAGE ARTIFACTS</span>
              <h2 class="studio-panel-title">Floating Stamps, Tickets & Doodles</h2>
            </div>
            <button class="btn-secondary" id="st-add-prop-btn" type="button">＋ Add Floating Stamp</button>
          </div>
          <div class="studio-visual-cards-grid" id="st-props-list">
            ${(sec.floatingProps || [])
              .map(
                (p, pIdx) => `
              <div class="studio-subitem-card" data-prop-idx="${pIdx}">
                <div class="studio-subitem-top">
                  <span class="studio-subitem-label">ARTIFACT #0${pIdx + 1}</span>
                  <button class="btn-mini-danger" data-del-prop="${pIdx}" type="button">Remove</button>
                </div>
                <div class="form-grid-2">
                  <label class="form-field">
                    <span>Style</span>
                    <select data-prop-field="kind">
                      <option value="stamp" ${p.kind === "stamp" ? "selected" : ""}>Rubber Ink Stamp</option>
                      <option value="ticket" ${p.kind === "ticket" ? "selected" : ""}>Ticket Stub</option>
                      <option value="doodle-star" ${p.kind === "doodle-star" ? "selected" : ""}>4-Point Star</option>
                      <option value="doodle-wave" ${p.kind === "doodle-wave" ? "selected" : ""}>Audio Wave</option>
                      <option value="tape-counter" ${p.kind === "tape-counter" ? "selected" : ""}>Tape Counter</option>
                    </select>
                  </label>
                  <label class="form-field">
                    <span>Text Label</span>
                    <input type="text" data-prop-field="label" value="${this._escapeAttr(p.label || "")}" />
                  </label>
                </div>
                <div class="form-grid-2">
                  <label class="form-field">
                    <span>Horizontal Position (${Number(p.x ?? 10)}%)</span>
                    <input type="number" data-prop-field="x" min="2" max="92" value="${Number(p.x ?? 10)}" />
                  </label>
                  <label class="form-field">
                    <span>Vertical Position (${Number(p.y ?? 18)}%)</span>
                    <input type="number" data-prop-field="y" min="8" max="88" value="${Number(p.y ?? 18)}" />
                  </label>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    this._bindStudioChapterCanvasEvents(sec, secIdx);
  }

  _renderStudioIdentityEditor() {
    const meta = this.config.meta || {};
    const totalChapters = (this.config.sections || []).length;
    this.studioMainCanvasEl.innerHTML = `
      <div class="studio-hero-banner" style="--st-accent:#181412;">
        <div class="studio-hero-top">
          <div class="studio-hero-identity">
            <div class="studio-hero-eyebrow-row">
              <span class="studio-track-badge">LP MASTER SLEEVE</span>
              <span style="font-family:var(--font-mono);font-size:0.7rem;color:#6E6458;">CAT. NO. MSK-${this._escapeAttr(String(meta.year || "2026").slice(-2))} • ${totalChapters} TRACKS</span>
            </div>
            <h1 style="font-family:var(--font-serif);font-size:clamp(1.85rem, 2.7vw, 2.35rem);font-weight:400;color:#181412;line-height:1.15;">
              ${this._escapeAttr(meta.title || "MUSIKA ’26")} — ${this._escapeAttr(meta.ownerName || "Your Name")}
            </h1>
            <p style="font-size:0.86rem;color:#5C5349;">
              ${this._escapeAttr(meta.tagline || "Nine chapters. Nine songs. Every memory pressed to vinyl.")}
            </p>
          </div>
          <div class="studio-hero-actions">
            <button class="studio-chip-btn is-danger" id="st-reset-starter-btn" type="button">↺ Reset All to Starter Template</button>
          </div>
        </div>
      </div>

      <div class="studio-panel-card">
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">RECORD SLEEVE IDENTITY</span>
            <h2 class="studio-panel-title">Global Profile & Annual Record Settings</h2>
          </div>
          <button class="btn-primary" id="st-save-identity-btn" type="button">Save Record Identity</button>
        </div>

        <div class="form-grid-3">
          <label class="form-field">
            <span>Your Full Name *</span>
            <input type="text" id="st-meta-owner" class="studio-bold-input" value="${this._escapeAttr(meta.ownerName || "")}" />
          </label>
          <label class="form-field">
            <span>Review Year *</span>
            <input type="text" id="st-meta-year" class="studio-bold-input" value="${this._escapeAttr(meta.year || "2026")}" />
          </label>
          <label class="form-field">
            <span>Topbar Record Title *</span>
            <input type="text" id="st-meta-title" class="studio-bold-input" value="${this._escapeAttr(meta.title || "MUSIKA ’26")}" />
          </label>
        </div>

        <div class="form-grid-2">
          <label class="form-field">
            <span>Record Subtitle</span>
            <input type="text" id="st-meta-subtitle" value="${this._escapeAttr(meta.subtitle || "")}" />
          </label>
          <label class="form-field">
            <span>Liner Tagline</span>
            <input type="text" id="st-meta-tagline" value="${this._escapeAttr(meta.tagline || "")}" />
          </label>
        </div>
      </div>

      <div class="studio-panel-card">
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">QUICK TRACKLIST JUMP • ${totalChapters} CHAPTERS</span>
            <h2 class="studio-panel-title">Select Any Chapter to Edit</h2>
          </div>
        </div>
        <div class="studio-layout-picker-grid">
          ${(this.config.sections || [])
            .map(
              (s, idx) => `
            <button type="button" class="studio-layout-card" data-jump-chapter="${idx}">
              <span class="layout-card-num">TRACK ${String(idx + 1).padStart(2, "0")}</span>
              <strong>${this._escapeAttr(s.title)}</strong>
              <span>♪ ${this._escapeAttr(s.track?.title || "Untitled")} — ${this._escapeAttr(s.track?.artist || "")}</span>
            </button>
          `
            )
            .join("")}
        </div>
      </div>
    `;

    const bindInput = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", () => {
        this.config.meta = this.config.meta || {};
        this.config.meta[key] = el.value;
        this._markStudioDirty();
      });
    };
    bindInput("st-meta-owner", "ownerName");
    bindInput("st-meta-year", "year");
    bindInput("st-meta-title", "title");
    bindInput("st-meta-subtitle", "subtitle");
    bindInput("st-meta-tagline", "tagline");

    document.getElementById("st-save-identity-btn")?.addEventListener("click", () => {
      this._studioFlushAndSaveToCloud();
    });

    document.getElementById("st-reset-starter-btn")?.addEventListener("click", () => {
      this._promptResetToTotalDefault();
    });

    this.studioMainCanvasEl.querySelectorAll("[data-jump-chapter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.studioSelectedTarget = Number(btn.dataset.jumpChapter);
        this.currentIndex = this.studioSelectedTarget;
        this._renderStudioSidebar();
        this._renderStudioMainCanvas();
        this._syncViewUrlState();
      });
    });
  }

  _promptResetToTotalDefault() {
    if (!this.resetConfirmModal) return;
    this.resetConfirmModal.classList.add("is-open");
    this.resetConfirmModal.setAttribute("aria-hidden", "false");
  }

  _closeResetConfirmModal() {
    if (!this.resetConfirmModal) return;
    this.resetConfirmModal.classList.remove("is-open");
    this.resetConfirmModal.setAttribute("aria-hidden", "true");
  }

  async _executeResetToTotalDefault() {
    this._closeResetConfirmModal();
    this.builderModal?.classList.remove("is-open");
    localStorage.removeItem(STORAGE_KEY);
    if (this.currentUser?.username) {
      localStorage.removeItem(`${STORAGE_KEY}_${this.currentUser.username}`);
    }

    const freshConfig = structuredClone(DEFAULT_MUSIKA_CONFIG);
    if (this.currentUser) {
      const displayName = this.currentUser.displayName || freshConfig.meta.ownerName;
      const year = freshConfig.meta.year || "2026";
      freshConfig.meta.ownerName = displayName;
      freshConfig.meta.username = this.currentUser.username;
      freshConfig.meta.title = `${displayName.split(" ")[0].toUpperCase()} ’${String(year).slice(-2)}`;
      const introSec = freshConfig.sections.find((s) => s.id === "intro");
      if (introSec) {
        introSec.title = `Hello, ${displayName}.`;
        introSec.subtitle = `Drop the needle. Here is how ${displayName}'s ${year} sounded, felt, and unfolded.`;
      }
    }

    this.config = freshConfig;
    await this._studioFlushAndSaveToCloud();
    this._renderStudioSidebar();
    this._renderStudioMainCanvas();
    this._renderAll();
    this.goToSection(0, { initial: true });
  }

  /* ==========================================================================
     PER-SECTION CONTENT ITEMS EDITOR (FULL CRUD FOR ALL 9 DISPLAY TYPES)
     ========================================================================== */
  _renderStudioSectionItemsHTML(sec) {
    const c = sec.content || {};

    // 1. INTRO DISPLAY ARRANGEMENT
    if (sec.type === "intro") {
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">OPENING JACKET & LINER COPY</span>
            <h2 class="studio-panel-title">Introduction Hero & Jacket Notes</h2>
          </div>
        </div>
        <div class="studio-visual-cards-grid">
          <div class="studio-subitem-card">
            <div class="studio-subitem-top">
              <span class="studio-subitem-label">01 • HERO DISPLAY HEADLINE</span>
            </div>
            <label class="form-field">
              <span>Catalog Stamp Badge</span>
              <input type="text" id="st-intro-badge" value="${this._escapeAttr(c.badge || "")}" />
            </label>
            <div class="form-grid-2">
              <label class="form-field">
                <span>Headline (Italic Top Line)</span>
                <input type="text" id="st-intro-italic" class="studio-bold-input" style="font-style:italic;" value="${this._escapeAttr(c.headlineItalic || "")}" />
              </label>
              <label class="form-field">
                <span>Headline (Main Serif Line)</span>
                <input type="text" id="st-intro-bold" class="studio-bold-input" value="${this._escapeAttr(c.headlineBold || "")}" />
              </label>
            </div>
          </div>

          <div class="studio-subitem-card">
            <div class="studio-subitem-top">
              <span class="studio-subitem-label">02 • OPENING BIO & LINER NOTES</span>
            </div>
            <label class="form-field">
              <span>Opening Bio Paragraph</span>
              <textarea id="st-intro-bio" rows="3">${this._escapeAttr(c.bioParagraph || "")}</textarea>
            </label>
          </div>
        </div>

        <div class="form-grid-2">
          <label class="form-field">
            <span>Bottom Liner Index Strip (Comma-separated)</span>
            <input type="text" id="st-intro-liner" value="${this._escapeAttr((c.linerIndex || []).join(", "))}" />
          </label>
          <label class="form-field">
            <span>Vinyl Jacket Side Notes (Comma-separated)</span>
            <input type="text" id="st-intro-stickers" value="${this._escapeAttr((c.vibeStickers || []).join(", "))}" />
          </label>
        </div>
      `;
    }

    // 2. GOALS LEDGER ARRANGEMENT
    if (sec.type === "goals") {
      const goals = c.goals || [];
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">FIELD LEDGER & STAMPED MILESTONES</span>
            <h2 class="studio-panel-title">Your Goals & Milestones (${goals.length})</h2>
          </div>
          <button class="btn-primary" id="st-add-goal-btn" type="button">＋ Add Milestone Card</button>
        </div>
        <label class="form-field">
          <span>Opening Pull-Quote (Shown at the top of the ledger)</span>
          <input type="text" id="st-goals-quote" value="${this._escapeAttr(c.pullQuote || "")}" placeholder="e.g. Eleven promises kept, one still in motion..." />
        </label>
        <div class="studio-visual-cards-grid">
          ${goals
            .map(
              (g, i) => `
            <div class="studio-subitem-card studio-ledger-preview-card" data-goal-idx="${i}">
              <div class="studio-subitem-top">
                <span class="studio-subitem-label">#${String(i + 1).padStart(2, "0")} • ${this._escapeAttr(g.category || "GOAL").toUpperCase()}</span>
                <button class="btn-mini-danger" data-del-goal="${i}" type="button">Remove</button>
              </div>
              <label class="form-field">
                <span>Goal or Milestone *</span>
                <input type="text" data-goal-field="title" class="studio-bold-input" value="${this._escapeAttr(g.title || "")}" placeholder="What did you set out to do?" />
              </label>
              <label class="form-field">
                <span>How It Unfolded (Short story or reflection)</span>
                <textarea data-goal-field="note" rows="2" placeholder="What happened along the way?">${this._escapeAttr(g.note || "")}</textarea>
              </label>
              <div class="form-grid-3">
                <label class="form-field">
                  <span>Category</span>
                  <input type="text" data-goal-field="category" value="${this._escapeAttr(g.category || "")}" placeholder="Craft" />
                </label>
                <label class="form-field">
                  <span>Month</span>
                  <input type="text" data-goal-field="month" value="${this._escapeAttr(g.month || "")}" placeholder="MAY" />
                </label>
                <label class="form-field">
                  <span>Status & Stamp</span>
                  <div style="display:flex;gap:0.3rem;">
                    <select data-goal-field="status">
                      <option value="crushed" ${g.status === "crushed" ? "selected" : ""}>Kept</option>
                      <option value="progress" ${g.status === "progress" ? "selected" : ""}>In Motion</option>
                      <option value="pivot" ${g.status === "pivot" ? "selected" : ""}>Plot Twist</option>
                    </select>
                    <input type="text" data-goal-field="statusLabel" value="${this._escapeAttr(g.statusLabel || "KEPT")}" style="width:78px;" title="Stamp badge text" />
                  </div>
                </label>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    // 3. MUSIC J-CARD & TRACKLIST ARRANGEMENT
    if (sec.type === "music") {
      const stats = c.stats || [];
      const tracks = c.topTracks || [];
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">J-CARD LISTENING POSTER & HEAVY ROTATION</span>
            <h2 class="studio-panel-title">Listening Stats & Top Tracks</h2>
          </div>
          <button class="btn-primary" id="st-add-crate-track-btn" type="button">＋ Add Track to Crate</button>
        </div>

        <div class="form-grid-3">
          ${stats
            .map(
              (st, i) => `
            <div class="studio-subitem-card" data-mstat-idx="${i}">
              <div class="studio-subitem-top">
                <span class="studio-subitem-label">POSTER STAT 0${i + 1}</span>
              </div>
              <label class="form-field">
                <span>Big Display Value *</span>
                <input type="text" data-mstat-field="value" class="studio-bold-input" value="${this._escapeAttr(st.value || "")}" />
              </label>
              <label class="form-field">
                <span>Stat Label</span>
                <input type="text" data-mstat-field="label" value="${this._escapeAttr(st.label || "")}" />
              </label>
              <label class="form-field">
                <span>Sub-caption</span>
                <input type="text" data-mstat-field="sub" value="${this._escapeAttr(st.sub || "")}" />
              </label>
            </div>
          `
            )
            .join("")}
        </div>

        <label class="form-field">
          <span>Most Played Artists Ribbon (Comma-separated)</span>
          <input type="text" id="st-music-artists" value="${this._escapeAttr((c.topArtists || []).join(", "))}" />
        </label>

        ${(() => {
          const dna = this._getMusicEnrichedContent(sec).soundDna;
          return `
        <div class="studio-subitem-card" style="margin-top:0.5rem;">
          <div class="studio-subitem-top">
            <span class="studio-subitem-label">WRAPPED SOUND DNA • LISTENING IDENTITY</span>
          </div>
          <div class="form-grid-3">
            <label class="form-field">
              <span>Listening Age</span>
              <input type="text" id="st-dna-age" class="studio-bold-input" value="${this._escapeAttr(dna.listeningAge || "64")}" placeholder="e.g. 77" />
            </label>
            <label class="form-field">
              <span>Sound Status</span>
              <input type="text" id="st-dna-status" value="${this._escapeAttr(dna.soundStatus || "")}" placeholder="e.g. Open Relationship" />
            </label>
            <label class="form-field">
              <span>Listening Place</span>
              <input type="text" id="st-dna-place" value="${this._escapeAttr(dna.listeningPlace || "")}" placeholder="e.g. A boat between some islands" />
            </label>
          </div>
          <div class="form-grid-2">
            <label class="form-field">
              <span>Listening Age Punchline</span>
              <input type="text" id="st-dna-age-note" value="${this._escapeAttr(dna.listeningAgeNote || "")}" />
            </label>
            <label class="form-field">
              <span>Sound Status Note</span>
              <input type="text" id="st-dna-status-note" value="${this._escapeAttr(dna.soundStatusNote || "")}" />
            </label>
          </div>
          <div class="form-grid-3">
            <label class="form-field">
              <span>First Song of the Year</span>
              <input type="text" id="st-dna-first-song" value="${this._escapeAttr(dna.firstSongTitle || "")}" />
            </label>
            <label class="form-field">
              <span>First Song Artist</span>
              <input type="text" id="st-dna-first-artist" value="${this._escapeAttr(dna.firstSongArtist || "")}" />
            </label>
            <label class="form-field">
              <span>First Song Timestamp</span>
              <input type="text" id="st-dna-first-time" value="${this._escapeAttr(dna.firstSongTime || "")}" placeholder="On 1 January at 07:51" />
            </label>
          </div>
          <label class="form-field">
            <span>Top 5 Genres (Comma-separated)</span>
            <input type="text" id="st-dna-genres" value="${this._escapeAttr((dna.topGenres || []).join(", "))}" />
          </label>
        </div>`;
        })()}

        <div class="studio-visual-cards-grid">
          ${tracks
            .map(
              (t, i) => `
            <div class="studio-subitem-card" data-ctrack-idx="${i}">
              <div class="studio-subitem-top">
                <span class="studio-subitem-label">SIDE ${this._escapeAttr(t.rank || `A${i + 1}`)} • CRATE TRACK #0${i + 1}</span>
                <button class="btn-mini-danger" data-del-ctrack="${i}" type="button">Remove</button>
              </div>
              <div class="form-grid-2">
                <label class="form-field">
                  <span>Song Title *</span>
                  <input type="text" data-ctrack-field="title" class="studio-bold-input" value="${this._escapeAttr(t.title || "")}" />
                </label>
                <label class="form-field">
                  <span>Artist *</span>
                  <input type="text" data-ctrack-field="artist" value="${this._escapeAttr(t.artist || "")}" />
                </label>
              </div>
              <div class="form-grid-3">
                <label class="form-field">
                  <span>Side Code</span>
                  <input type="text" data-ctrack-field="rank" value="${this._escapeAttr(t.rank || `A${i + 1}`)}" />
                </label>
                <label class="form-field">
                  <span>Play Count</span>
                  <input type="text" data-ctrack-field="plays" value="${this._escapeAttr(t.plays || "")}" />
                </label>
                <label class="form-field">
                  <span>Hook Start (s)</span>
                  <input type="number" data-ctrack-field="startSec" value="${Number(t.startSec ?? 45)}" />
                </label>
              </div>
              <label class="form-field">
                <span>YouTube ID or Link (Optional)</span>
                <input type="text" data-ctrack-field="youtubeId" value="${this._escapeAttr(t.youtubeId || "")}" placeholder="e.g. Yb5GCnT_dFA" />
              </label>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    // 4. LEARNING TABBED MARGIN SLIPS ARRANGEMENT
    if (sec.type === "learning") {
      const tabs = c.tabs || [];
      if (this.studioActiveLearningTabIdx >= tabs.length) {
        this.studioActiveLearningTabIdx = 0;
      }
      const activeIdx = this.studioActiveLearningTabIdx || 0;
      const activeTabObj = tabs[activeIdx] || tabs[0];

      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">MARGIN NOTES & DOG-EARED EXCERPT SLIPS</span>
            <h2 class="studio-panel-title">Switch Deck to Edit Excerpts</h2>
          </div>
          ${
            activeTabObj
              ? `<button class="btn-primary" data-add-lslip="${activeIdx}" type="button">＋ Add Slip to “${this._escapeAttr(activeTabObj.label)}”</button>`
              : ""
          }
        </div>

        <div class="studio-deck-pill-bar">
          ${tabs
            .map(
              (tab, tIdx) => `
            <button
              type="button"
              class="studio-deck-pill ${tIdx === activeIdx ? "active" : ""}"
              data-select-ltab="${tIdx}"
            >
              <span>Deck 0${tIdx + 1}:</span>
              <strong>${this._escapeAttr(tab.label || `Tab ${tIdx + 1}`)}</strong>
              <small>(${(tab.items || []).length})</small>
            </button>
          `
            )
            .join("")}
        </div>

        ${
          activeTabObj
            ? `
          <div class="studio-subitem-card" data-ltab-idx="${activeIdx}">
            <label class="form-field" style="max-width:360px;">
              <span>Rename Deck 0${activeIdx + 1} Title</span>
              <input type="text" data-ltab-label="${activeIdx}" value="${this._escapeAttr(activeTabObj.label || "")}" />
            </label>

            <div class="studio-visual-cards-grid">
              ${(activeTabObj.items || [])
                .map(
                  (item, sIdx) => `
                <div class="studio-subitem-card" data-lslip-tab="${activeIdx}" data-lslip-idx="${sIdx}" style="background:#FFFFFF;">
                  <div class="studio-subitem-top">
                    <span class="studio-subitem-label">EXCERPT NO. 0${sIdx + 1}</span>
                    <button class="btn-mini-danger" data-del-lslip-tab="${activeIdx}" data-del-lslip-idx="${sIdx}" type="button">Remove</button>
                  </div>
                  <div class="form-grid-2">
                    <label class="form-field">
                      <span>Headline / Book Title *</span>
                      <input type="text" data-lslip-field="title" class="studio-bold-input" value="${this._escapeAttr(item.title || "")}" />
                    </label>
                    <label class="form-field">
                      <span>Author / Tag</span>
                      <input type="text" data-lslip-field="badge" value="${this._escapeAttr(item.badge || "")}" />
                    </label>
                  </div>
                  <label class="form-field">
                    <span>Takeaway / Margin Note</span>
                    <textarea data-lslip-field="note" rows="2">${this._escapeAttr(item.note || item.takeaway || "")}</textarea>
                  </label>
                </div>
              `
                )
                .join("")}
            </div>
          </div>
        `
            : ""
        }
      `;
    }

    // 5. PROJECTS GATEFOLD CASE STUDY ARRANGEMENT
    if (sec.type === "projects") {
      const projects = c.projects || [];
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">GATEFOLD RECORD CASE STUDY SPREAD</span>
            <h2 class="studio-panel-title">Featured Projects (${projects.length})</h2>
          </div>
          <button class="btn-primary" id="st-add-project-btn" type="button">＋ Add Project</button>
        </div>
        <div class="studio-visual-cards-grid">
          ${projects
            .map(
              (p, i) => `
            <div class="studio-subitem-card" data-proj-idx="${i}">
              <div class="studio-subitem-top">
                <span class="studio-subitem-label">CATALOG NO. ${String(i + 1).padStart(2, "0")}</span>
                <button class="btn-mini-danger" data-del-proj="${i}" type="button">Remove</button>
              </div>
              <div class="form-grid-2">
                <label class="form-field">
                  <span>Project Title *</span>
                  <input type="text" data-proj-field="title" class="studio-bold-input" value="${this._escapeAttr(p.title || "")}" />
                </label>
                <label class="form-field">
                  <span>Your Role</span>
                  <input type="text" data-proj-field="role" value="${this._escapeAttr(p.role || "")}" />
                </label>
              </div>
              <label class="form-field">
                <span>Story & Description</span>
                <textarea data-proj-field="description" rows="2">${this._escapeAttr(p.description || "")}</textarea>
              </label>
              <div class="form-grid-2">
                <label class="form-field">
                  <span>Status & Impact Stamp</span>
                  <div style="display:flex;gap:0.35rem;">
                    <input type="text" data-proj-field="status" value="${this._escapeAttr(p.status || "")}" placeholder="2026 Release" />
                    <input type="text" data-proj-field="impact" value="${this._escapeAttr(p.impact || "")}" placeholder="Open Source" />
                  </div>
                </label>
                <label class="form-field">
                  <span>Callout Label</span>
                  <input type="text" data-proj-field="linkLabel" value="${this._escapeAttr(p.linkLabel || "")}" />
                </label>
              </div>
              <div class="form-grid-2">
                <label class="form-field">
                  <span>3 Key Highlights (Comma-separated)</span>
                  <input type="text" data-proj-field="metrics" value="${this._escapeAttr((p.metrics || []).join(", "))}" />
                </label>
                <label class="form-field">
                  <span>Tags (Comma-separated)</span>
                  <input type="text" data-proj-field="tags" value="${this._escapeAttr((p.tags || []).join(", "))}" />
                </label>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    // 6. IMPACT STAT RIBBON & POSTCARDS ARRANGEMENT
    if (sec.type === "impact") {
      const metrics = c.metrics || [];
      const quotes = c.kindWords || [];
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">EDITORIAL STAT RIBBON & CORRESPONDENCE POSTCARDS</span>
            <h2 class="studio-panel-title">Impact Metrics & Saved Notes</h2>
          </div>
          <button class="btn-primary" id="st-add-postcard-btn" type="button">＋ Add Postcard Note</button>
        </div>

        <div class="studio-visual-cards-grid">
          ${metrics
            .map(
              (m, i) => `
            <div class="studio-subitem-card" data-imetric-idx="${i}">
              <div class="studio-subitem-top">
                <span class="studio-subitem-label">RIBBON COUNTER 0${i + 1}</span>
              </div>
              <div class="form-grid-2">
                <label class="form-field">
                  <span>Number / Value *</span>
                  <input type="text" data-imetric-field="number" class="studio-bold-input" value="${this._escapeAttr(m.number || "")}" />
                </label>
                <label class="form-field">
                  <span>Unit Tag</span>
                  <input type="text" data-imetric-field="unit" value="${this._escapeAttr(m.unit || "")}" />
                </label>
              </div>
              <label class="form-field">
                <span>Description</span>
                <input type="text" data-imetric-field="label" value="${this._escapeAttr(m.label || "")}" />
              </label>
            </div>
          `
            )
            .join("")}
        </div>

        <div class="studio-visual-cards-grid">
          ${quotes
            .map(
              (kw, i) => `
            <div class="studio-subitem-card" data-ipost-idx="${i}" style="background:#FFFFFF;">
              <div class="studio-subitem-top">
                <span class="studio-subitem-label">POSTCARD NOTE #0${i + 1}</span>
                <button class="btn-mini-danger" data-del-ipost="${i}" type="button">Remove</button>
              </div>
              <label class="form-field">
                <span>Message / Kind Words *</span>
                <textarea data-ipost-field="quote" rows="3" style="font-family:var(--font-serif);font-style:italic;font-size:1.05rem;">${this._escapeAttr(kw.quote || "")}</textarea>
              </label>
              <div class="form-grid-3">
                <label class="form-field">
                  <span>From (Author)</span>
                  <input type="text" data-ipost-field="author" value="${this._escapeAttr(kw.author || "")}" />
                </label>
                <label class="form-field">
                  <span>Context</span>
                  <input type="text" data-ipost-field="context" value="${this._escapeAttr(kw.context || "")}" />
                </label>
                <label class="form-field">
                  <span>Postmark</span>
                  <input type="text" data-ipost-field="postmark" value="${this._escapeAttr(kw.postmark || "2026")}" />
                </label>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    // 7. FUN FLOWING STICKY NOTE RIVER ARRANGEMENT
    if (sec.type === "fun") {
      const notes = c.notes || [];
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">FLOWING STICKY NOTE RIVER</span>
            <h2 class="studio-panel-title">Candid Memory Scraps (${notes.length})</h2>
          </div>
          <button class="btn-primary" id="st-add-fun-note-btn" type="button">＋ Pin New Sticky Note</button>
        </div>
        <div class="studio-visual-cards-grid">
          ${notes
            .map(
              (n, i) => `
            <div class="studio-subitem-card studio-sticky-preview-card" data-fnote-idx="${i}" style="background:${this._escapeAttr(n.color || "#FFF185")}38; border-color:rgba(24,20,18,0.16); border-top: 4px solid #181412;">
              <div class="studio-subitem-top" style="border-bottom-color:rgba(24,20,18,0.14);">
                <span class="studio-subitem-label" style="color:#181412;">SCRAP #${String(i + 1).padStart(2, "0")} • ${this._escapeAttr((n.tag || "NOTE").toUpperCase())}</span>
                <button class="btn-mini-danger" data-del-fnote="${i}" type="button">Remove</button>
              </div>
              <label class="form-field">
                <span>Handwritten Memory Note *</span>
                <textarea data-fnote-field="note" rows="3" style="background:#FFFFFF;font-family:var(--font-serif);font-size:1.05rem;">${this._escapeAttr(n.note || "")}</textarea>
              </label>
              <div class="form-grid-3">
                <label class="form-field">
                  <span>Date / Time</span>
                  <input type="text" data-fnote-field="date" style="background:#FFFFFF;" value="${this._escapeAttr(n.date || "")}" />
                </label>
                <label class="form-field">
                  <span>Tag</span>
                  <input type="text" data-fnote-field="tag" style="background:#FFFFFF;" value="${this._escapeAttr(n.tag || "")}" />
                </label>
                <label class="form-field">
                  <span>Paper Tint</span>
                  <select data-fnote-field="color" style="background:#FFFFFF;">
                    <option value="#FFF185" ${n.color === "#FFF185" ? "selected" : ""}>Butter Yellow</option>
                    <option value="#FFD9E8" ${n.color === "#FFD9E8" ? "selected" : ""}>Blush Pink</option>
                    <option value="#CCF5DC" ${n.color === "#CCF5DC" ? "selected" : ""}>Mint Green</option>
                    <option value="#D8ECFF" ${n.color === "#D8ECFF" ? "selected" : ""}>Sky Blue</option>
                    <option value="#FFE6B8" ${n.color === "#FFE6B8" ? "selected" : ""}>Warm Apricot</option>
                    <option value="#EAD8FF" ${n.color === "#EAD8FF" ? "selected" : ""}>Soft Lavender</option>
                  </select>
                </label>
              </div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    // 8. PICTURES INSTANT PRINT & CONTACT SHEET ARRANGEMENT
    if (sec.type === "pictures") {
      const photos = c.photos || [];
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">INSTANT PRINTS & 35MM CONTACT SHEET</span>
            <h2 class="studio-panel-title">Photographs & Captions (${photos.length})</h2>
          </div>
          <button class="btn-primary" id="st-add-photo-btn" type="button">＋ Add Photograph</button>
        </div>
        <label class="form-field" style="max-width:360px;">
          <span>Contact Sheet Roll Title</span>
          <input type="text" id="st-pic-roll-name" value="${this._escapeAttr(c.filmRollName || "Contact Sheet • 2026")}" />
        </label>
        <div class="studio-visual-cards-grid">
          ${photos
            .map(
              (p, i) => `
            <div class="studio-subitem-card studio-photo-preview-card" data-photo-idx="${i}">
              <div class="studio-photo-thumb-banner">
                <img src="${this._escapeAttr(p.imageUrl || "")}" alt="" />
                <span class="studio-photo-frame-pill">FRAME ${String(i + 1).padStart(2, "0")}</span>
                <label class="studio-photo-upload-btn">
                  <span>Upload File</span>
                  <input type="file" data-photo-upload="${i}" accept="image/*" hidden />
                </label>
                <button class="btn-mini-danger studio-photo-del-btn" data-del-photo="${i}" type="button">✕</button>
              </div>
              <div class="form-grid-3">
                <label class="form-field">
                  <span>Photo Title *</span>
                  <input type="text" data-photo-field="title" class="studio-bold-input" value="${this._escapeAttr(p.title || "")}" />
                </label>
                <label class="form-field">
                  <span>Location</span>
                  <input type="text" data-photo-field="location" value="${this._escapeAttr(p.location || "")}" />
                </label>
                <label class="form-field">
                  <span>Date</span>
                  <input type="text" data-photo-field="date" value="${this._escapeAttr(p.date || "")}" />
                </label>
              </div>
              <label class="form-field">
                <span>Caption / Memory Behind the Print</span>
                <textarea data-photo-field="caption" rows="2">${this._escapeAttr(p.caption || "")}</textarea>
              </label>
              <label class="form-field">
                <span>Or Paste Image URL</span>
                <input type="text" data-photo-field="imageUrl" value="${this._escapeAttr(p.imageUrl || "")}" />
              </label>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    }

    // 9. SUMMARY CLOSING LETTER & LP BACK-COVER ARRANGEMENT
    if (sec.type === "summary") {
      return `
        <div class="studio-panel-header">
          <div>
            <span class="studio-panel-eyebrow">CLOSING LINER NOTES & LP BACK-COVER</span>
            <h2 class="studio-panel-title">Summary Letter & Next Year Mantra</h2>
          </div>
        </div>
        <div class="studio-visual-cards-grid">
          <div class="studio-subitem-card">
            <div class="studio-subitem-top">
              <span class="studio-subitem-label">01 • CLOSING HEADLINE & MANTRA</span>
            </div>
            <label class="form-field">
              <span>Closing Headline *</span>
              <input type="text" id="st-sum-headline" class="studio-bold-input" value="${this._escapeAttr(c.headline || "")}" />
            </label>
            <label class="form-field">
              <span>One Word for Next Year *</span>
              <input type="text" id="st-sum-word" class="studio-bold-input" style="font-style:italic;color:#E84E1B !important;" value="${this._escapeAttr(c.nextYearWord || "")}" />
            </label>
          </div>
          <div class="studio-subitem-card">
            <div class="studio-subitem-top">
              <span class="studio-subitem-label">02 • CLOSING REFLECTION LETTER</span>
            </div>
            <label class="form-field">
              <span>Closing Reflection Note</span>
              <textarea id="st-sum-note" rows="4">${this._escapeAttr(c.closingNote || "")}</textarea>
            </label>
          </div>
        </div>
      `;
    }

    return `<p style="color:#94a3b8;">Select a Display Arrangement above to customize items for this chapter.</p>`;
  }

  /* ==========================================================================
     STUDIO CHAPTER CANVAS EVENT BINDINGS (LIVE TWO-WAY UPDATES)
     ========================================================================== */
  _bindStudioChapterCanvasEvents(sec, secIdx) {
    // 0. Sub-Tab Switcher ('content' | 'music' | 'design') & Live Stage Preview Button
    this.studioMainCanvasEl.querySelectorAll("[data-studio-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.studioActiveSubTab = btn.dataset.studioSubtab;
        this._renderStudioMainCanvas();
        this._syncViewUrlState();
      });
    });

    document.getElementById("studio-preview-this-sec-btn")?.addEventListener("click", () => {
      this._renderAll();
      this.goToSection(secIdx, { initial: true });
      this._closePersonalStudioPage();
    });

    // 1. Move / Duplicate / Delete Chapter Actions
    document.getElementById("studio-sec-up-btn")?.addEventListener("click", () => {
      this._studioMoveChapter(secIdx, -1);
    });
    document.getElementById("studio-sec-down-btn")?.addEventListener("click", () => {
      this._studioMoveChapter(secIdx, 1);
    });
    document.getElementById("studio-sec-dup-btn")?.addEventListener("click", () => {
      const copy = structuredClone(sec);
      copy.id = `${sec.id}-copy-${Date.now()}`;
      copy.title = `${sec.title} (Copy)`;
      this.config.sections.splice(secIdx + 1, 0, copy);
      this.config.sections.forEach((s, i) => {
        s.number = String(i + 1).padStart(2, "0");
      });
      this.studioSelectedTarget = secIdx + 1;
      this._markStudioDirty();
      this._renderStudioSidebar();
      this._renderStudioMainCanvas();
    });
    document.getElementById("studio-sec-del-btn")?.addEventListener("click", () => {
      if (this.config.sections.length <= 2) {
        alert("Your review needs at least 2 chapters.");
        return;
      }
      this.config.sections.splice(secIdx, 1);
      this.config.sections.forEach((s, i) => {
        s.number = String(i + 1).padStart(2, "0");
      });
      this.studioSelectedTarget = Math.max(0, secIdx - 1);
      this._markStudioDirty();
      this._renderStudioSidebar();
      this._renderStudioMainCanvas();
    });

    // 2. Basic Chapter Fields (Inline in Banner)
    document.getElementById("st-sec-title")?.addEventListener("input", (e) => {
      sec.title = e.target.value;
      this._markStudioDirty();
      this._renderStudioSidebar();
    });
    document.getElementById("st-sec-category")?.addEventListener("input", (e) => {
      sec.category = e.target.value;
      this._markStudioDirty();
    });
    document.getElementById("st-sec-subtitle")?.addEventListener("input", (e) => {
      sec.subtitle = e.target.value;
      this._markStudioDirty();
    });

    // 3. Visual Layout Arrangement Cards
    this.studioMainCanvasEl.querySelectorAll("[data-pick-layout]").forEach((card) => {
      card.addEventListener("click", () => {
        const newType = card.dataset.pickLayout;
        this._ensureContentStructureForType(sec, newType);
        this.studioActiveSubTab = "content";
        this._markStudioDirty();
        this._renderStudioSidebar();
        this._renderStudioMainCanvas();
      });
    });

    // 4. Visual Palette Swatches & Custom Color Pickers
    this.studioMainCanvasEl.querySelectorAll("[data-pick-palette]").forEach((pill) => {
      pill.addEventListener("click", () => {
        const preset = PALETTE_PRESETS[pill.dataset.pickPalette];
        if (preset) {
          sec.theme = structuredClone(preset);
          this._markStudioDirty();
          this._renderStudioSidebar();
          this._renderStudioMainCanvas();
        }
      });
    });

    const bindColorPair = (pickerId, textId, prop) => {
      const picker = document.getElementById(pickerId);
      const text = document.getElementById(textId);
      const updateThemeColor = (val) => {
        sec.theme = sec.theme || {};
        sec.theme[prop] = val;
        if (prop === "bg") {
          sec.theme.bgGradient = `radial-gradient(circle at 22% 20%, ${val} 0%, ${val} 100%)`;
        }
        if (prop === "accent") {
          sec.theme.vinylColor = val;
        }
        this._markStudioDirty();
      };
      picker?.addEventListener("input", () => {
        if (text) text.value = picker.value;
        updateThemeColor(picker.value);
      });
      text?.addEventListener("input", () => {
        if (/^#[0-9a-fA-F]{6}$/.test(text.value) && picker) {
          picker.value = text.value;
        }
        updateThemeColor(text.value);
      });
    };
    bindColorPair("st-theme-bg-picker", "st-theme-bg-text", "bg");
    bindColorPair("st-theme-accent-picker", "st-theme-accent-text", "accent");
    bindColorPair("st-theme-text-picker", "st-theme-text-text", "text");

    // 5. Soundtrack Fields & Auto-Find Song
    const syncTrackField = (id, key, transform) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", () => {
        sec.track = sec.track || {};
        const val = transform ? transform(el.value) : el.value;
        sec.track[key] = val;
        if (key === "title" || key === "artist") {
          sec.track.searchQuery = `${sec.track.title || ""} ${sec.track.artist || ""}`.trim();
          this._renderStudioSidebar();
        }
        if (key === "youtubeId" && val) {
          sec.track.youtubeIds = [val];
        }
        this._markStudioDirty();
      });
    };
    syncTrackField("st-song-title", "title");
    syncTrackField("st-song-artist", "artist");
    syncTrackField("st-song-album", "album");
    syncTrackField("st-song-yt", "youtubeId", (v) => this._extractYoutubeId(v));
    syncTrackField("st-song-start", "startSec", (v) => Math.max(0, Number(v) || 0));
    syncTrackField("st-song-lyric", "lyricQuote");
    syncTrackField("st-song-story", "story");

    // Auto-Find Song Button (Queries iTunes for Title/Artist/Album + /api/youtube-search for stream ID)
    document.getElementById("st-song-auto-btn")?.addEventListener("click", async () => {
      const qInput = document.getElementById("st-song-auto-query");
      const btn = document.getElementById("st-song-auto-btn");
      const query = (
        qInput?.value.trim() || `${sec.track?.title || ""} ${sec.track?.artist || ""}`
      ).trim();
      if (!query) return;

      btn.textContent = "Searching...";
      btn.disabled = true;
      try {
        // 1. iTunes metadata lookup
        const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=1`;
        const [itunesRes, ytRes] = await Promise.all([
          fetch(itunesUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
          fetch(`/api/youtube-search?q=${encodeURIComponent(query)}`, {
            credentials: "same-origin",
            headers: this._authHeaders()
          })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        ]);

        sec.track = sec.track || {};
        if (itunesRes?.results?.[0]) {
          const hit = itunesRes.results[0];
          sec.track.title = hit.trackName || sec.track.title;
          sec.track.artist = hit.artistName || sec.track.artist;
          sec.track.album = hit.collectionName || sec.track.album;
          sec.track.artworkUrl = (hit.artworkUrl100 || "").replace("100x100bb", "400x400bb");
          sec.track.searchQuery = `${sec.track.title} ${sec.track.artist}`;
        }
        if (ytRes?.youtubeId) {
          sec.track.youtubeId = ytRes.youtubeId;
          sec.track.youtubeIds = ytRes.youtubeIds || [ytRes.youtubeId];
        }
        // Automatically fetch a real lyric highlight from the song around startSec!
        const realLyric = await this.audio.resolveSongLyricHighlight(sec.track);
        if (realLyric) {
          sec.track.lyricQuote = realLyric;
        }
        this._markStudioDirty();
        this._renderStudioSidebar();
        this._renderStudioMainCanvas();
      } finally {
        btn.textContent = "Auto-Find Song";
        btn.disabled = false;
      }
    });

    // Audition 1-Min Hook Live inside Studio
    document.getElementById("st-audition-song-btn")?.addEventListener("click", async () => {
      await this.audio.loadSectionTrack(sec.track, true);
    });

    // 6. Bind Section-Specific Content Item Editors
    this._bindStudioSectionItemsEvents(sec, secIdx);

    // 7. Bind Floating Artifacts Editor
    document.getElementById("st-add-prop-btn")?.addEventListener("click", () => {
      sec.floatingProps = sec.floatingProps || [];
      sec.floatingProps.push({
        kind: "stamp",
        label: "NEW STAMP",
        x: 12,
        y: 22,
        rot: -6
      });
      this._markStudioDirty();
      this._renderStudioMainCanvas();
    });

    this.studioMainCanvasEl.querySelectorAll("[data-prop-idx]").forEach((card) => {
      const pIdx = Number(card.dataset.propIdx);
      const propObj = sec.floatingProps?.[pIdx];
      if (!propObj) return;
      card.querySelectorAll("[data-prop-field]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const f = inp.dataset.propField;
          propObj[f] = f === "x" || f === "y" ? Number(inp.value) : inp.value;
          this._markStudioDirty();
        });
      });
    });

    this.studioMainCanvasEl.querySelectorAll("[data-del-prop]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pIdx = Number(btn.dataset.delProp);
        sec.floatingProps.splice(pIdx, 1);
        this._markStudioDirty();
        this._renderStudioMainCanvas();
      });
    });
  }

  _bindStudioSectionItemsEvents(sec) {
    const c = sec.content || {};

    // INTRO
    if (sec.type === "intro") {
      document.getElementById("st-intro-badge")?.addEventListener("input", (e) => {
        c.badge = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-intro-italic")?.addEventListener("input", (e) => {
        c.headlineItalic = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-intro-bold")?.addEventListener("input", (e) => {
        c.headlineBold = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-intro-bio")?.addEventListener("input", (e) => {
        c.bioParagraph = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-intro-liner")?.addEventListener("input", (e) => {
        c.linerIndex = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
        this._markStudioDirty();
      });
      document.getElementById("st-intro-stickers")?.addEventListener("input", (e) => {
        c.vibeStickers = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
        this._markStudioDirty();
      });
    }

    // GOALS
    if (sec.type === "goals") {
      document.getElementById("st-goals-quote")?.addEventListener("input", (e) => {
        c.pullQuote = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-add-goal-btn")?.addEventListener("click", () => {
        c.goals = c.goals || [];
        c.goals.push({
          id: `g-${Date.now()}`,
          index: String(c.goals.length + 1).padStart(2, "0"),
          title: "New Goal or Milestone",
          category: "Craft",
          status: "crushed",
          statusLabel: "KEPT",
          month: "DEC",
          note: "How this goal unfolded."
        });
        this._markStudioDirty();
        this._renderStudioMainCanvas();
      });
      this.studioMainCanvasEl.querySelectorAll("[data-goal-idx]").forEach((card) => {
        const g = c.goals?.[Number(card.dataset.goalIdx)];
        if (!g) return;
        card.querySelectorAll("[data-goal-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            g[inp.dataset.goalField] = inp.value;
            this._markStudioDirty();
          });
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-del-goal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          c.goals.splice(Number(btn.dataset.delGoal), 1);
          this._markStudioDirty();
          this._renderStudioMainCanvas();
        });
      });
    }

    // MUSIC
    if (sec.type === "music") {
      this.studioMainCanvasEl.querySelectorAll("[data-mstat-idx]").forEach((card) => {
        const st = c.stats?.[Number(card.dataset.mstatIdx)];
        if (!st) return;
        card.querySelectorAll("[data-mstat-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            st[inp.dataset.mstatField] = inp.value;
            this._markStudioDirty();
          });
        });
      });
      document.getElementById("st-music-artists")?.addEventListener("input", (e) => {
        c.topArtists = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
        this._markStudioDirty();
      });
      const ensureDna = () => {
        if (!c.soundDna) c.soundDna = { ...this._getMusicEnrichedContent(sec).soundDna };
        return c.soundDna;
      };
      document.getElementById("st-dna-age")?.addEventListener("input", (e) => {
        ensureDna().listeningAge = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-age-note")?.addEventListener("input", (e) => {
        ensureDna().listeningAgeNote = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-status")?.addEventListener("input", (e) => {
        ensureDna().soundStatus = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-status-note")?.addEventListener("input", (e) => {
        ensureDna().soundStatusNote = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-place")?.addEventListener("input", (e) => {
        ensureDna().listeningPlace = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-first-song")?.addEventListener("input", (e) => {
        ensureDna().firstSongTitle = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-first-artist")?.addEventListener("input", (e) => {
        ensureDna().firstSongArtist = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-first-time")?.addEventListener("input", (e) => {
        ensureDna().firstSongTime = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-dna-genres")?.addEventListener("input", (e) => {
        ensureDna().topGenres = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
        this._markStudioDirty();
      });
      document.getElementById("st-add-crate-track-btn")?.addEventListener("click", () => {
        c.topTracks = c.topTracks || [];
        c.topTracks.push({
          rank: `B${c.topTracks.length + 1}`,
          title: "New Favorite Song",
          artist: "Artist Name",
          plays: "150 plays",
          searchQuery: "New Favorite Song",
          youtubeId: "",
          startSec: 45
        });
        this._markStudioDirty();
        this._renderStudioMainCanvas();
      });
      this.studioMainCanvasEl.querySelectorAll("[data-ctrack-idx]").forEach((card) => {
        const t = c.topTracks?.[Number(card.dataset.ctrackIdx)];
        if (!t) return;
        card.querySelectorAll("[data-ctrack-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            const f = inp.dataset.ctrackField;
            t[f] = f === "startSec" ? Number(inp.value) || 45 : f === "youtubeId" ? this._extractYoutubeId(inp.value) : inp.value;
            t.searchQuery = `${t.title || ""} ${t.artist || ""}`.trim();
            this._markStudioDirty();
          });
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-del-ctrack]").forEach((btn) => {
        btn.addEventListener("click", () => {
          c.topTracks.splice(Number(btn.dataset.delCtrack), 1);
          this._markStudioDirty();
          this._renderStudioMainCanvas();
        });
      });
    }

    // LEARNING
    if (sec.type === "learning") {
      this.studioMainCanvasEl.querySelectorAll("[data-select-ltab]").forEach((pill) => {
        pill.addEventListener("click", () => {
          this.studioActiveLearningTabIdx = Number(pill.dataset.selectLtab);
          this._renderStudioMainCanvas();
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-ltab-label]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const tIdx = Number(inp.dataset.ltabLabel);
          if (c.tabs?.[tIdx]) {
            c.tabs[tIdx].label = inp.value;
            this._markStudioDirty();
          }
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-add-lslip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tIdx = Number(btn.dataset.addLslip);
          if (c.tabs?.[tIdx]) {
            c.tabs[tIdx].items = c.tabs[tIdx].items || [];
            c.tabs[tIdx].items.push({
              title: "New Excerpt or Takeaway",
              badge: "Note",
              note: "What stayed with me from this."
            });
            this._markStudioDirty();
            this._renderStudioMainCanvas();
          }
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-lslip-tab]").forEach((card) => {
        const tIdx = Number(card.dataset.lslipTab);
        const sIdx = Number(card.dataset.lslipIdx);
        const item = c.tabs?.[tIdx]?.items?.[sIdx];
        if (!item) return;
        card.querySelectorAll("[data-lslip-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            item[inp.dataset.lslipField] = inp.value;
            this._markStudioDirty();
          });
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-del-lslip-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const tIdx = Number(btn.dataset.delLslipTab);
          const sIdx = Number(btn.dataset.delLslipIdx);
          c.tabs?.[tIdx]?.items?.splice(sIdx, 1);
          this._markStudioDirty();
          this._renderStudioMainCanvas();
        });
      });
    }

    // PROJECTS
    if (sec.type === "projects") {
      document.getElementById("st-add-project-btn")?.addEventListener("click", () => {
        c.projects = c.projects || [];
        c.projects.push({
          id: `p-${Date.now()}`,
          number: String(c.projects.length + 1).padStart(2, "0"),
          title: "New Project Title",
          role: "Creator",
          status: "2026 Release",
          impact: "Featured",
          description: "What I built and why it mattered.",
          metrics: ["Highlight 01", "Highlight 02", "Highlight 03"],
          tags: ["Design", "Code"],
          linkLabel: "View Project ↗"
        });
        this._markStudioDirty();
        this._renderStudioMainCanvas();
      });
      this.studioMainCanvasEl.querySelectorAll("[data-proj-idx]").forEach((card) => {
        const p = c.projects?.[Number(card.dataset.projIdx)];
        if (!p) return;
        card.querySelectorAll("[data-proj-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            const f = inp.dataset.projField;
            if (f === "metrics" || f === "tags") {
              p[f] = inp.value.split(",").map((s) => s.trim()).filter(Boolean);
            } else {
              p[f] = inp.value;
            }
            this._markStudioDirty();
          });
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-del-proj]").forEach((btn) => {
        btn.addEventListener("click", () => {
          c.projects.splice(Number(btn.dataset.delProj), 1);
          c.projects.forEach((p, idx) => {
            p.number = String(idx + 1).padStart(2, "0");
          });
          this._markStudioDirty();
          this._renderStudioMainCanvas();
        });
      });
    }

    // IMPACT
    if (sec.type === "impact") {
      this.studioMainCanvasEl.querySelectorAll("[data-imetric-idx]").forEach((card) => {
        const m = c.metrics?.[Number(card.dataset.imetricIdx)];
        if (!m) return;
        card.querySelectorAll("[data-imetric-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            m[inp.dataset.imetricField] = inp.value;
            this._markStudioDirty();
          });
        });
      });
      document.getElementById("st-add-postcard-btn")?.addEventListener("click", () => {
        c.kindWords = c.kindWords || [];
        c.kindWords.push({
          quote: "A memorable note from a friend, collaborator, or mentee.",
          author: "Name",
          context: "Context",
          postmark: "2026"
        });
        this._markStudioDirty();
        this._renderStudioMainCanvas();
      });
      this.studioMainCanvasEl.querySelectorAll("[data-ipost-idx]").forEach((card) => {
        const kw = c.kindWords?.[Number(card.dataset.ipostIdx)];
        if (!kw) return;
        card.querySelectorAll("[data-ipost-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            kw[inp.dataset.ipostField] = inp.value;
            this._markStudioDirty();
          });
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-del-ipost]").forEach((btn) => {
        btn.addEventListener("click", () => {
          c.kindWords.splice(Number(btn.dataset.delIpost), 1);
          this._markStudioDirty();
          this._renderStudioMainCanvas();
        });
      });
    }

    // FUN
    if (sec.type === "fun") {
      document.getElementById("st-add-fun-note-btn")?.addEventListener("click", () => {
        c.notes = c.notes || [];
        c.notes.unshift({
          id: `n-${Date.now()}`,
          date: "2026 • LATE NIGHT",
          tag: "Side Quest",
          color: "#FFF185",
          rotation: -1.8,
          note: "Write your candid memory scrap here..."
        });
        this._markStudioDirty();
        this._renderStudioMainCanvas();
      });
      this.studioMainCanvasEl.querySelectorAll("[data-fnote-idx]").forEach((card) => {
        const n = c.notes?.[Number(card.dataset.fnoteIdx)];
        if (!n) return;
        card.querySelectorAll("[data-fnote-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            n[inp.dataset.fnoteField] = inp.value;
            this._markStudioDirty();
          });
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-del-fnote]").forEach((btn) => {
        btn.addEventListener("click", () => {
          c.notes.splice(Number(btn.dataset.delFnote), 1);
          this._markStudioDirty();
          this._renderStudioMainCanvas();
        });
      });
    }

    // PICTURES
    if (sec.type === "pictures") {
      document.getElementById("st-pic-roll-name")?.addEventListener("input", (e) => {
        c.filmRollName = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-add-photo-btn")?.addEventListener("click", () => {
        c.photos = c.photos || [];
        c.photos.push({
          id: `pic-${Date.now()}`,
          frame: String(c.photos.length + 1).padStart(2, "0"),
          title: "New Snapshot",
          date: "DEC 2026",
          location: "Location",
          rotation: -1.2,
          imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
          caption: "The story behind this frame."
        });
        this._markStudioDirty();
        this._renderStudioMainCanvas();
      });
      this.studioMainCanvasEl.querySelectorAll("[data-photo-idx]").forEach((card) => {
        const p = c.photos?.[Number(card.dataset.photoIdx)];
        if (!p) return;
        card.querySelectorAll("[data-photo-field]").forEach((inp) => {
          inp.addEventListener("input", () => {
            p[inp.dataset.photoField] = inp.value;
            this._markStudioDirty();
          });
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-photo-upload]").forEach((fileInp) => {
        fileInp.addEventListener("change", (e) => {
          const file = e.target.files?.[0];
          const pIdx = Number(fileInp.dataset.photoUpload);
          if (!file || !c.photos?.[pIdx]) return;
          const reader = new FileReader();
          reader.onload = () => {
            c.photos[pIdx].imageUrl = reader.result;
            this._markStudioDirty();
            this._renderStudioMainCanvas();
          };
          reader.readAsDataURL(file);
        });
      });
      this.studioMainCanvasEl.querySelectorAll("[data-del-photo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          c.photos.splice(Number(btn.dataset.delPhoto), 1);
          this._markStudioDirty();
          this._renderStudioMainCanvas();
        });
      });
    }

    // SUMMARY
    if (sec.type === "summary") {
      document.getElementById("st-sum-headline")?.addEventListener("input", (e) => {
        c.headline = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-sum-word")?.addEventListener("input", (e) => {
        c.nextYearWord = e.target.value;
        this._markStudioDirty();
      });
      document.getElementById("st-sum-note")?.addEventListener("input", (e) => {
        c.closingNote = e.target.value;
        this._markStudioDirty();
      });
    }
  }

  _esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  _escapeAttr(str) {
    return this._esc(str);
  }

  _safeUrl(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (s.startsWith("/") && !s.startsWith("//")) return s;
    if (s.startsWith("./")) return s;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=\s]+$/i.test(s)) return s;
    return "";
  }

  _safeCssColor(raw, fallback = "#16141f") {
    const s = String(raw || "").trim();
    if (!s || /[;{}<>'"\\]|url\s*\(|expression\s*\(/i.test(s)) return fallback;
    if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
    if (/^(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)$/i.test(s)) return s;
    if (/^var\(--[a-zA-Z0-9-]+\)$/.test(s)) return s;
    return fallback;
  }

  _safeCssGradient(raw, fallback = "#16141f") {
    const s = String(raw || "").trim();
    if (!s || /[;{}<>'"\\]|url\s*\(|expression\s*\(/i.test(s)) return fallback;
    if (/^(radial|linear|conic)-gradient\([#a-zA-Z0-9.,%\s(),+-]+\)$/i.test(s)) return s;
    return this._safeCssColor(s, fallback);
  }

  _safeNum(raw, min, max, fallback = 0) {
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  _toHexColor(raw, fallback = "#16141f") {
    const s = String(raw || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
    return fallback;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  window.musikaApp = new MusikaApp();
});

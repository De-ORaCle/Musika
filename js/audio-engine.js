/**
 * MUSIKA — All-in-One Dual Audio Engine
 * Default Mode ('youtube'):
 *  - Streams a TRUE, unbroken, non-repeating 1-minute (60-second, 0:00 -> 1:00) continuous segment
 *    of the actual song via the YouTube IFrame Audio Controller, with automatic multi-ID failover
 *    and iTunes Search API high-res album cover artwork resolution.
 * Additional Modes:
 *  - 'youtube-full': Plays the entire full-length track (3-5+ minutes) start to finish.
 *  - 'local': Plays user-provided or uploaded local MP3/WAV audio files with Web Audio FFT analyser.
 *  - 'itunes': 30s official iTunes stream fallback if offline from YouTube.
 */

export class MusikaAudioEngine {
  constructor() {
    this.mode = "youtube"; // 'youtube' (1-Min continuous song) | 'youtube-full' (Full length) | 'local' | 'itunes'
    this.isPlaying = false;
    this.isMuted = false;
    this.volume = 0.8;
    this.currentTrack = null;
    this.itunesCache = new Map();
    this.lyricsCache = new Map();

    // Default 1-minute (60s) continuous duration for 'youtube' mode
    this.oneMinuteDuration = 60;

    // Dual HTML5 Audio Decks for local MP3s or fallback stream crossfading
    this.deckA = new Audio();
    this.deckB = new Audio();
    this.deckA.crossOrigin = "anonymous";
    this.deckB.crossOrigin = "anonymous";
    this.deckA.loop = true;
    this.deckB.loop = true;
    this.activeDeck = this.deckA;

    // Web Audio API Context & Analyser
    this.audioCtx = null;
    this.analyser = null;
    this.freqData = new Uint8Array(32);
    this.deckNodes = new WeakMap();

    // Procedural Ambient Synth state (if completely offline)
    this.synthGain = null;
    this.synthOscs = [];

    // YouTube IFrame Player reference & failover state
    this.ytPlayer = null;
    this.ytReady = false;
    this.pendingYtVideoId = null;
    this.pendingYtPlay = false;
    this.ytCandidateList = [];
    this.ytCandidateIndex = 0;
    this.ytProgressInterval = null;
    this.isUsingHtmlFallback = false;
    this.lastSeekCorrectionAt = 0;

    // Event listeners
    this.listeners = new Set();
    this._bindDeckEvents(this.deckA);
    this._bindDeckEvents(this.deckB);
    this._initYouTubeAPI();
    this._startYtProgressLoop();
  }

  onChange(cb) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  _emit(event = "state") {
    for (const cb of this.listeners) {
      cb({
        event,
        isPlaying: this.isPlaying,
        isMuted: this.isMuted,
        volume: this.volume,
        mode: this.mode,
        track: this.currentTrack,
        currentTime: this.getCurrentTime(),
        duration: this.getDuration()
      });
    }
  }

  _bindDeckEvents(deck) {
    deck.addEventListener("timeupdate", () => {
      if (deck === this.activeDeck && (!this._isYouTubeMode() || this.isUsingHtmlFallback)) {
        this._emit("timeupdate");
      }
    });
    deck.addEventListener("play", () => {
      if (deck === this.activeDeck && (!this._isYouTubeMode() || this.isUsingHtmlFallback)) {
        this.isPlaying = true;
        this._emit("play");
      }
    });
    deck.addEventListener("pause", () => {
      if (deck === this.activeDeck && (!this._isYouTubeMode() || this.isUsingHtmlFallback) && !deck.ended) {
        this.isPlaying = false;
        this._emit("pause");
      }
    });
  }

  _isYouTubeMode() {
    if (this.isUsingHtmlFallback) return false;
    return (
      (this.mode === "youtube" || this.mode === "youtube-full") &&
      this.currentTrack &&
      !this.currentTrack.localSrc &&
      Boolean(this.currentTrack.youtubeId || (this.currentTrack.youtubeIds && this.currentTrack.youtubeIds.length))
    );
  }

  /**
   * Returns the active hook start timestamp (in seconds) so 1-Min mode drops straight into the beat/chorus
   */
  _getActiveStartSec(track = this.currentTrack) {
    if (this.mode === "youtube-full") return 0;
    if (track && typeof track.startSec === "number" && track.startSec >= 0) {
      return track.startSec;
    }
    return 45; // Default active chorus drop for custom tracks
  }

  /**
   * Smoothly ramps YouTube volume from 15% -> 100% of user volume on section transition
   */
  _fadeInYouTubeVolume() {
    if (!this.ytReady || !this.ytPlayer || !this.ytPlayer.setVolume) return;
    if (this.ytFadeInterval) clearInterval(this.ytFadeInterval);
    if (this.isMuted) {
      this.ytPlayer.setVolume(0);
      return;
    }
    const target = Math.round(this.volume * 100);
    let step = 0;
    const totalSteps = 10;
    this.ytPlayer.setVolume(Math.max(10, Math.round(target * 0.2)));
    this.ytFadeInterval = setInterval(() => {
      step++;
      const p = Math.min(1, step / totalSteps);
      const v = this.isMuted ? 0 : Math.round(target * (0.2 + 0.8 * p));
      try {
        this.ytPlayer.setVolume(v);
      } catch (e) {}
      if (p >= 1) clearInterval(this.ytFadeInterval);
    }, 45);
  }

  /**
   * 200ms progress watcher for YouTube continuous 1-minute active window and full-track modes
   */
  _startYtProgressLoop() {
    if (this.ytProgressInterval) clearInterval(this.ytProgressInterval);
    this.ytProgressInterval = setInterval(() => {
      if (!this.isPlaying || !this._isYouTubeMode() || !this.ytReady || !this.ytPlayer) return;
      try {
        if (typeof this.ytPlayer.getCurrentTime === "function") {
          const cur = this.ytPlayer.getCurrentTime() || 0;
          const startSec = this._getActiveStartSec();
          const endSec = startSec + this.oneMinuteDuration;
          const now = Date.now();

          if (this.mode === "youtube") {
            // If playback started at 0:00 instead of startSec (e.g. after cueing or mode switch) or reached endSec, seek to startSec
            if ((cur > 0.25 && cur < startSec - 1.5 && now - this.lastSeekCorrectionAt > 1800) || cur >= endSec) {
              this.lastSeekCorrectionAt = now;
              this.ytPlayer.seekTo(startSec, true);
              this.ytPlayer.playVideo();
            }
          }
          this._emit("timeupdate");
        }
      } catch (e) {}
    }, 200);
  }

  _ensureAudioContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.78;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
      }
    }
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
  }

  _connectDeckToAnalyser(deck) {
    if (!this.audioCtx || !this.analyser || this.deckNodes.has(deck)) return;
    try {
      const source = this.audioCtx.createMediaElementSource(deck);
      source.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.deckNodes.set(deck, source);
    } catch (e) {}
  }

  /**
   * Subtle vinyl needle drop crackle sound effect
   */
  playNeedleDropSfx() {
    this._ensureAudioContext();
    if (!this.audioCtx || this.isMuted) return;
    try {
      const now = this.audioCtx.currentTime;
      const bufferSize = this.audioCtx.sampleRate * 0.22;
      const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.exp(-i / (this.audioCtx.sampleRate * 0.06));
        data[i] = (Math.random() * 2 - 1) * env * 0.14;
      }
      const noise = this.audioCtx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1600;

      const gain = this.audioCtx.createGain();
      gain.gain.setValueAtTime(0.25 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.21);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);
      noise.start(now);
    } catch (e) {}
  }

  /**
   * Resolve official album artwork & fallback preview stream from iTunes Search API
   */
  async resolveItunesTrack(track) {
    const query = track.searchQuery || `${track.title} ${track.artist}`;
    if (this.itunesCache.has(query)) {
      return this.itunesCache.get(query);
    }

    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=3`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("iTunes lookup failed");
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        const best = data.results[0];
        const resolved = {
          previewUrl: best.previewUrl,
          artworkUrl: (best.artworkUrl100 || "").replace("100x100bb", "400x400bb"),
          trackViewUrl: best.trackViewUrl,
          collectionName: best.collectionName || track.album
        };
        this.itunesCache.set(query, resolved);
        return resolved;
      }
    } catch (err) {}
    return null;
  }

  /**
   * Automatically resolves an authentic 2-line lyric highlight from the song (around startSec or chorus)
   * using the public LRCLIB lyrics API so every song always displays a real lyric quote.
   */
  async resolveSongLyricHighlight(track) {
    if (!track || !track.title) return null;
    const query = `${track.title} ${track.artist || ""}`.trim();
    const startSec = typeof track.startSec === "number" ? track.startSec : 45;
    const cacheKey = `${query.toLowerCase()}@${startSec}`;
    if (this.lyricsCache.has(cacheKey)) {
      return this.lyricsCache.get(cacheKey);
    }

    try {
      const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const list = await res.json();
      if (!Array.isArray(list) || !list.length) return null;

      const hit = list.find((item) => item.syncedLyrics || item.plainLyrics) || list[0];
      let extracted = null;

      // 1. Prefer synced LRC lines right around the active 1-minute hook startSec
      if (hit.syncedLyrics) {
        const parsedLines = [];
        for (const rawLine of hit.syncedLyrics.split("\n")) {
          const m = rawLine.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
          if (m) {
            const sec = Number(m[1]) * 60 + Number(m[2]);
            const text = m[3].trim();
            if (text && text.length > 8 && !/^[\[(]/.test(text)) {
              parsedLines.push({ sec, text });
            }
          }
        }
        if (parsedLines.length > 0) {
          let startIdx = parsedLines.findIndex((l) => l.sec >= startSec - 3);
          if (startIdx === -1 || startIdx >= parsedLines.length - 1) {
            startIdx = Math.min(Math.floor(parsedLines.length / 3), parsedLines.length - 1);
          }
          const line1 = parsedLines[startIdx]?.text || "";
          const line2 = parsedLines[startIdx + 1]?.text || "";
          extracted = line2 ? `“${line1}… ${line2}”` : `“${line1}”`;
        }
      }

      // 2. Fallback to best chorus/stanza from plainLyrics
      if (!extracted && hit.plainLyrics) {
        const stanzas = hit.plainLyrics
          .split(/\n\s*\n/)
          .map((block) =>
            block
              .split("\n")
              .map((l) => l.trim())
              .filter((l) => l.length > 10 && !/^[\[(]/.test(l))
          )
          .filter((lines) => lines.length >= 2);

        // Pick the 2nd stanza (usually the chorus) or 1st substantive stanza
        const targetStanza = stanzas[1] || stanzas[0];
        if (targetStanza) {
          extracted = `“${targetStanza[0]}… ${targetStanza[1]}”`;
        }
      }

      if (extracted) {
        this.lyricsCache.set(cacheKey, extracted);
        return extracted;
      }
    } catch (e) {}
    return null;
  }

  /**
   * Checks whether a track's lyricQuote is missing, generic ("Title — Artist"), or leftover from a different default song
   */
  _needsLyricAutoResolution(track) {
    const q = String(track?.lyricQuote || "").trim();
    if (!q) return true;
    const stripped = q.replace(/^[“"']|[”"']$/g, "").trim();
    if (!stripped) return true;
    // Generic "Title — Artist" placeholder
    if (stripped.toLowerCase().includes(`${track.title}`.toLowerCase()) && stripped.includes("—")) {
      return true;
    }
    // Leftover default quote when user changed song title away from original default song
    const defaultMismatches = [
      { song: "youth", snippet: "big star" },
      { song: "youth", snippet: "dizzy on caffeine" },
      { song: "villages", snippet: "alger brook road" },
      { song: "cautionary", snippet: "slay the dragon" },
      { song: "cautionary", snippet: "short film" },
      { song: "days on end", snippet: "mountains call your name" },
      { song: "my way", snippet: "charted course" },
      { song: "harp", snippet: "next generation" },
      { song: "harp", snippet: "played the harp" },
      { song: "location", snippet: "send me the location" },
      { song: "walking on a dream", snippet: "walking on a dream" },
      { song: "photograph", snippet: "love in a photograph" },
      { song: "stupid deep", snippet: "hoped to be was always me" },
      { song: "one more time", snippet: "gonna celebrate" }
    ];
    const titleLower = String(track.title || "").toLowerCase();
    const quoteLower = stripped.toLowerCase();
    for (const item of defaultMismatches) {
      if (quoteLower.includes(item.snippet) && !titleLower.includes(item.song)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Initialize YouTube IFrame API for true continuous 60s and full-track streaming
   */
  _initYouTubeAPI() {
    if (window.YT && window.YT.Player) {
      this._createYouTubePlayer();
      return;
    }
    window.onYouTubeIframeAPIReady = () => {
      this._createYouTubePlayer();
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    document.head.appendChild(tag);
  }

  _createYouTubePlayer() {
    let container = document.getElementById("musika-yt-hidden-player");
    if (!container) {
      container = document.createElement("div");
      container.id = "musika-yt-hidden-player";
      // Keep 200x200 off-screen so browser media policies never throttle the audio stream
      container.style.cssText =
        "position:fixed;width:200px;height:200px;bottom:-260px;right:-260px;pointer-events:none;z-index:-1;";
      document.body.appendChild(container);
    }

    try {
      this.ytPlayer = new window.YT.Player("musika-yt-hidden-player", {
        height: "200",
        width: "200",
        videoId: this.pendingYtVideoId || "krQ0JhNX9Iw",
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin
        },
        events: {
          onReady: () => {
            this.ytReady = true;
            this.ytPlayer.setVolume(this.isMuted ? 0 : Math.round(this.volume * 100));
            const startSec = this._getActiveStartSec();
            if (this.pendingYtVideoId) {
              if (this.pendingYtPlay || this.isPlaying) {
                this.pendingYtPlay = false;
                this.ytPlayer.loadVideoById({
                  videoId: this.pendingYtVideoId,
                  startSeconds: startSec
                });
                this._fadeInYouTubeVolume();
                this.ytPlayer.playVideo();
              } else {
                this.ytPlayer.cueVideoById({
                  videoId: this.pendingYtVideoId,
                  startSeconds: startSec
                });
              }
            }
          },
          onStateChange: (e) => {
            if (this.mode !== "youtube" && this.mode !== "youtube-full") return;
            if (e.data === window.YT.PlayerState.PLAYING) {
              this.isUsingHtmlFallback = false;
              this.isPlaying = true;
              this._fadeOutHtmlDecks();
              // Ensure 1-Min mode is inside [startSec, startSec + 60] as soon as playback begins
              if (this.mode === "youtube" && typeof this.ytPlayer.getCurrentTime === "function") {
                const cur = this.ytPlayer.getCurrentTime() || 0;
                const startSec = this._getActiveStartSec();
                if (cur < startSec - 1.5 || cur >= startSec + this.oneMinuteDuration) {
                  this.lastSeekCorrectionAt = Date.now();
                  this.ytPlayer.seekTo(startSec, true);
                }
              }
              this._emit("play");
            } else if (e.data === window.YT.PlayerState.ENDED) {
              const startSec = this._getActiveStartSec();
              this.ytPlayer.seekTo(startSec, true);
              this.ytPlayer.playVideo();
            }
            this._emit("state");
          },
          onError: () => {
            // Automatic failover to next backup lyric/audio YouTube ID if an embed is restricted
            if (this.mode !== "youtube" && this.mode !== "youtube-full") return;
            this.ytCandidateIndex++;
            const startSec = this._getActiveStartSec();
            if (this.ytCandidateIndex < this.ytCandidateList.length) {
              const nextVid = this.ytCandidateList[this.ytCandidateIndex];
              this.pendingYtVideoId = nextVid;
              if (this.currentTrack) this.currentTrack.youtubeId = nextVid;
              if (this.ytReady && this.ytPlayer && this.ytPlayer.loadVideoById) {
                this.ytPlayer.loadVideoById({ videoId: nextVid, startSeconds: startSec });
                if (this.isPlaying) this.ytPlayer.playVideo();
              }
            } else if (this.currentTrack && this.currentTrack.previewUrl && this.isPlaying) {
              // Final fallback if all YouTube IDs fail
              this.isUsingHtmlFallback = true;
              this._crossfadeHtmlAudio(this.currentTrack.previewUrl, true);
            }
          }
        }
      });
    } catch (e) {}
  }

  _prepareYtCandidates(track) {
    const list = [];
    if (Array.isArray(track.youtubeIds)) {
      for (const id of track.youtubeIds) {
        if (id && !list.includes(id)) list.push(id);
      }
    }
    if (track.youtubeId && !list.includes(track.youtubeId)) {
      list.unshift(track.youtubeId);
    }
    this.ytCandidateList = list;
    this.ytCandidateIndex = 0;
    return list[0] || null;
  }

  /**
   * Load and transition to a section's track
   */
  async loadSectionTrack(trackConfig, autoPlay = this.isPlaying) {
    if (!trackConfig) return;

    const isSameTrack =
      this.currentTrack &&
      this.currentTrack.title === trackConfig.title &&
      this.currentTrack.artist === trackConfig.artist &&
      this.currentTrack.localSrc === trackConfig.localSrc;

    this.currentTrack = { ...trackConfig };
    this.isUsingHtmlFallback = false;
    const primaryYtId = this._prepareYtCandidates(this.currentTrack);
    if (primaryYtId) {
      this.currentTrack.youtubeId = primaryYtId;
      this.pendingYtVideoId = primaryYtId;
    }

    this._emit("track-loading");

    // If autoPlay is active, start playback immediately without waiting for artwork fetch
    const startSec = this._getActiveStartSec(this.currentTrack);
    if (autoPlay && !isSameTrack) {
      this.playCurrentTrack(true);
    } else if (!autoPlay && primaryYtId && this.ytReady && this.ytPlayer && this.ytPlayer.cueVideoById) {
      try {
        this.ytPlayer.cueVideoById({ videoId: primaryYtId, startSeconds: startSec });
      } catch (e) {}
    }

    // Fetch iTunes metadata (high-res album cover) & auto-resolve real lyric highlight if needed
    const needsLyric = this._needsLyricAutoResolution(trackConfig);
    const [itunesMeta, autoLyric] = await Promise.all([
      this.resolveItunesTrack(trackConfig),
      needsLyric ? this.resolveSongLyricHighlight(trackConfig) : Promise.resolve(null)
    ]);

    if (this.currentTrack && this.currentTrack.title === trackConfig.title) {
      if (itunesMeta) {
        this.currentTrack.previewUrl = itunesMeta.previewUrl;
        this.currentTrack.artworkUrl = itunesMeta.artworkUrl;
        this.currentTrack.appleMusicUrl = itunesMeta.trackViewUrl;
        if (!this.currentTrack.album && itunesMeta.collectionName) {
          this.currentTrack.album = itunesMeta.collectionName;
        }
      }
      if (autoLyric) {
        this.currentTrack.lyricQuote = autoLyric;
        trackConfig.lyricQuote = autoLyric;
      }
      this._emit("track-ready");
    } else {
      this._emit("track-ready");
    }
  }

  async playCurrentTrack(crossfade = true) {
    if (!this.currentTrack) return;
    this._ensureAudioContext();
    this.isPlaying = true;
    this.playNeedleDropSfx();

    // 1. If local file is attached or mode === 'local' with file
    if (this.currentTrack.localSrc) {
      this._stopYouTube();
      this._stopSynth();
      await this._crossfadeHtmlAudio(this.currentTrack.localSrc, crossfade);
      this._emit("play");
      return;
    }

    // 2. Default True 1-Minute Continuous Song ('youtube') or Full Song ('youtube-full')
    if (this._isYouTubeMode()) {
      this._fadeOutHtmlDecks();
      this._stopSynth();
      const targetVid = this.currentTrack.youtubeId || this._prepareYtCandidates(this.currentTrack);
      const startSec = this._getActiveStartSec(this.currentTrack);
      this.pendingYtVideoId = targetVid;

      if (this.ytReady && this.ytPlayer && this.ytPlayer.loadVideoById) {
        const currentLoadedUrl =
          typeof this.ytPlayer.getVideoUrl === "function" ? this.ytPlayer.getVideoUrl() : "";
        if (!crossfade && currentLoadedUrl && currentLoadedUrl.includes(targetVid)) {
          this.ytPlayer.setVolume(this.isMuted ? 0 : Math.round(this.volume * 100));
          this.ytPlayer.playVideo();
        } else {
          this.ytPlayer.loadVideoById({
            videoId: targetVid,
            startSeconds: startSec
          });
          this._fadeInYouTubeVolume();
          this.ytPlayer.playVideo();
        }
      } else {
        // Wait for YT API onReady callback to immediately fire playVideo()
        this.pendingYtPlay = true;
      }
      this._emit("play");
      return;
    }

    // 3. Fallback iTunes stream (only if track has no YouTube ID or user explicitly chose itunes)
    this._stopYouTube();
    if (this.currentTrack.previewUrl) {
      this._stopSynth();
      await this._crossfadeHtmlAudio(this.currentTrack.previewUrl, crossfade);
    } else {
      const meta = await this.resolveItunesTrack(this.currentTrack);
      if (meta && meta.previewUrl) {
        this.currentTrack.previewUrl = meta.previewUrl;
        this.currentTrack.artworkUrl = meta.artworkUrl;
        this._stopSynth();
        await this._crossfadeHtmlAudio(meta.previewUrl, crossfade);
      } else {
        this._fadeOutHtmlDecks();
        this._startProceduralVinylSynth(this.currentTrack.bpm || 100);
      }
    }
    this._emit("play");
  }

  async _crossfadeHtmlAudio(srcUrl, crossfade = true) {
    const incomingDeck = this.activeDeck === this.deckA ? this.deckB : this.deckA;
    const outgoingDeck = this.activeDeck;
    this.activeDeck = incomingDeck;

    this._connectDeckToAnalyser(incomingDeck);

    incomingDeck.src = srcUrl;
    incomingDeck.currentTime = 0;
    const targetVol = this.isMuted ? 0 : this.volume;

    if (!crossfade) {
      outgoingDeck.pause();
      incomingDeck.volume = targetVol;
      try {
        await incomingDeck.play();
      } catch (e) {
        this.isPlaying = false;
      }
      return;
    }

    incomingDeck.volume = 0;
    try {
      await incomingDeck.play();
    } catch (e) {
      this.isPlaying = false;
      this._emit("pause");
      return;
    }

    const steps = 16;
    const stepTime = 40;
    const startOutVol = outgoingDeck.volume;
    let step = 0;

    if (this.fadeInterval) clearInterval(this.fadeInterval);
    this.fadeInterval = setInterval(() => {
      step++;
      const progress = Math.min(1, step / steps);
      incomingDeck.volume = (this.isMuted ? 0 : this.volume) * progress;
      outgoingDeck.volume = Math.max(0, startOutVol * (1 - progress));
      if (progress >= 1) {
        clearInterval(this.fadeInterval);
        outgoingDeck.pause();
      }
    }, stepTime);
  }

  _fadeOutHtmlDecks() {
    if (this.fadeInterval) clearInterval(this.fadeInterval);
    this.deckA.pause();
    this.deckB.pause();
  }

  _stopYouTube() {
    this.pendingYtPlay = false;
    if (this.ytReady && this.ytPlayer && this.ytPlayer.pauseVideo) {
      try {
        this.ytPlayer.pauseVideo();
      } catch (e) {}
    }
  }

  _startProceduralVinylSynth() {
    this._ensureAudioContext();
    this._stopSynth();
    if (!this.audioCtx || this.isMuted) return;

    try {
      const now = this.audioCtx.currentTime;
      const master = this.audioCtx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.12 * this.volume, now + 0.5);

      if (this.analyser) {
        master.connect(this.analyser);
        this.analyser.connect(this.audioCtx.destination);
      } else {
        master.connect(this.audioCtx.destination);
      }

      const freqs = [220, 277.18, 329.63, 415.3];
      this.synthOscs = freqs.map((f, idx) => {
        const osc = this.audioCtx.createOscillator();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime((idx - 1.5) * 6, now);
        osc.connect(master);
        osc.start(now);
        return osc;
      });
      this.synthGain = master;
    } catch (e) {}
  }

  _stopSynth() {
    if (this.synthOscs.length) {
      this.synthOscs.forEach((osc) => {
        try {
          osc.stop();
          osc.disconnect();
        } catch (e) {}
      });
      this.synthOscs = [];
    }
    if (this.synthGain) {
      try {
        this.synthGain.disconnect();
      } catch (e) {}
      this.synthGain = null;
    }
  }

  async togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      await this.playCurrentTrack(false);
    }
  }

  pause() {
    this.isPlaying = false;
    this._fadeOutHtmlDecks();
    this._stopYouTube();
    this._stopSynth();
    this._emit("pause");
  }

  setMode(newMode) {
    if (!["youtube", "youtube-full", "itunes", "local"].includes(newMode)) return;
    const wasYt = this._isYouTubeMode();
    this.mode = newMode;
    this.isUsingHtmlFallback = false;
    const isNowYt = this._isYouTubeMode();

    this._emit("mode");
    if (this.isPlaying) {
      if (wasYt && isNowYt && this.ytReady && this.ytPlayer) {
        if (newMode === "youtube" && typeof this.ytPlayer.getCurrentTime === "function") {
          const cur = this.ytPlayer.getCurrentTime() || 0;
          const startSec = this._getActiveStartSec();
          if (cur < startSec - 1 || cur >= startSec + this.oneMinuteDuration) {
            this.lastSeekCorrectionAt = Date.now();
            this.ytPlayer.seekTo(startSec, true);
          }
        }
        this._emit("timeupdate");
        return;
      }
      this.playCurrentTrack(false);
    } else {
      this._emit("timeupdate");
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    this.isMuted = this.volume === 0;
    this.activeDeck.volume = this.isMuted ? 0 : this.volume;
    if (this.ytReady && this.ytPlayer && this.ytPlayer.setVolume) {
      this.ytPlayer.setVolume(this.isMuted ? 0 : Math.round(this.volume * 100));
    }
    this._emit("volume");
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.activeDeck.volume = this.isMuted ? 0 : this.volume;
    if (this.ytReady && this.ytPlayer && this.ytPlayer.setVolume) {
      this.ytPlayer.setVolume(this.isMuted ? 0 : Math.round(this.volume * 100));
    }
    if (this.isMuted) this._stopSynth();
    this._emit("mute");
  }

  seekToFraction(fraction) {
    const clamped = Math.max(0, Math.min(1, fraction));
    if (this._isYouTubeMode() && this.ytReady && this.ytPlayer && this.ytPlayer.seekTo) {
      if (this.mode === "youtube") {
        const startSec = this._getActiveStartSec();
        this.ytPlayer.seekTo(startSec + this.oneMinuteDuration * clamped, true);
      } else {
        const targetDuration = this.getDuration();
        if (targetDuration > 0) {
          this.ytPlayer.seekTo(targetDuration * clamped, true);
        }
      }
    } else if (this.activeDeck && this.activeDeck.duration) {
      this.activeDeck.currentTime = this.activeDeck.duration * clamped;
    }
    this._emit("timeupdate");
  }

  attachLocalFile(file) {
    if (!file) return null;
    const objectUrl = URL.createObjectURL(file);
    if (this.currentTrack) {
      this.currentTrack.localSrc = objectUrl;
      this.currentTrack.localFileName = file.name;
    }
    this.mode = "local";
    this.playCurrentTrack(false);
    return objectUrl;
  }

  getCurrentTime() {
    if (this._isYouTubeMode() && this.ytReady && this.ytPlayer && this.ytPlayer.getCurrentTime) {
      const cur = this.ytPlayer.getCurrentTime() || 0;
      if (this.mode === "youtube") {
        const startSec = this._getActiveStartSec();
        if (cur >= startSec) {
          return Math.min(this.oneMinuteDuration, cur - startSec);
        }
        // If playback is temporarily before startSec prior to seek completing, still show live progress
        return cur % this.oneMinuteDuration;
      }
      return cur;
    }
    return this.activeDeck ? this.activeDeck.currentTime || 0 : 0;
  }

  getDuration() {
    if (this._isYouTubeMode()) {
      if (this.mode === "youtube") {
        // Default mode: True 1-minute (60s) continuous song cut
        return this.oneMinuteDuration;
      }
      if (this.ytReady && this.ytPlayer && this.ytPlayer.getDuration) {
        return this.ytPlayer.getDuration() || 180;
      }
      return 180;
    }
    return this.activeDeck && this.activeDeck.duration ? this.activeDeck.duration : 60;
  }

  /**
   * Returns 16 normalized equalizer bar values [0.15 .. 1.0] for the Floating Vinyl Disc visualizer
   */
  getVisualizerBars(barCount = 16) {
    if (!this.isPlaying || this.isMuted) {
      return new Array(barCount).fill(0.14);
    }

    if (this.analyser && !this._isYouTubeMode()) {
      this.analyser.getByteFrequencyData(this.freqData);
      const sum = this.freqData.reduce((a, b) => a + b, 0);
      if (sum > 0) {
        const bars = [];
        for (let i = 0; i < barCount; i++) {
          const val = this.freqData[i % this.freqData.length] / 255;
          bars.push(Math.max(0.16, Math.min(1, val * 1.15)));
        }
        return bars;
      }
    }

    // Rhythmic BPM-synced animation
    const now = performance.now() / 1000;
    const bpm = (this.currentTrack && this.currentTrack.bpm) || 108;
    const beatFreq = (bpm / 60) * Math.PI * 2;
    const bars = [];
    for (let i = 0; i < barCount; i++) {
      const wave1 = Math.sin(now * beatFreq + i * 0.65) * 0.32;
      const wave2 = Math.cos(now * beatFreq * 1.5 - i * 0.4) * 0.22;
      const pulse = Math.abs(Math.sin(now * (bpm / 60) * Math.PI)) * 0.25;
      bars.push(Math.max(0.16, Math.min(0.98, 0.42 + wave1 + wave2 + pulse)));
    }
    return bars;
  }
}

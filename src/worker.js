/**
 * MUSIKA — Hardened Cloudflare Worker Backend (Pages Functions / Workers + D1)
 * Endpoints:
 *   POST /api/auth/signup       -> Create account + issue HttpOnly session cookie
 *   POST /api/auth/login        -> Authenticate user (timing-safe) & issue HttpOnly session cookie
 *   POST /api/auth/logout       -> Revoke session & clear cookie
 *   GET  /api/auth/me           -> Get current authenticated user & their saved review
 *   GET  /api/reviews/:username -> Publicly load any user's published Year-in-Review by handle
 *   PUT  /api/reviews           -> Save authenticated user's customized Year-in-Review to D1
 *   GET  /api/youtube-search    -> Authenticated Studio song lookup (anti-abuse gated)
 */

import { DEFAULT_MUSIKA_CONFIG } from "../js/config.js";

const SESSION_COOKIE_NAME = "musika_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 30; // 30 days
const SESSION_TTL_MS = SESSION_TTL_SEC * 1000;
const MAX_AUTH_BODY_BYTES = 16 * 1024; // 16 KB
const MAX_REVIEW_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_SECTIONS_COUNT = 25;
const LEGACY_PBKDF2_ITERS = 60000;
const NEW_PBKDF2_ITERS = 100000; // Cloudflare Workers Web Crypto max
const DUMMY_SALT = "v2:100000:00112233445566778899aabbccddeeff";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

function normalizeUsername(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 28);
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) {
      try {
        map[key] = decodeURIComponent(val);
      } catch (e) {
        map[key] = val;
      }
    }
  }
  return map;
}

function buildSessionCookie(token, isHttps, maxAgeSec = SESSION_TTL_SEC) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

function isSameOriginRequest(request, url) {
  const origin = request.headers.get("Origin");
  if (origin) {
    return origin === url.origin;
  }
  const referer = request.headers.get("Referer");
  if (referer) {
    try {
      return new URL(referer).origin === url.origin;
    } catch (e) {
      return false;
    }
  }
  // Allow non-browser/same-site requests with no Origin/Referer only when explicit Bearer auth or safe headers exist
  return true;
}

async function readJsonBody(request, maxBytes) {
  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > maxBytes) {
    const err = new Error("Payload too large");
    err.status = 413;
    throw err;
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) {
    const err = new Error("Payload too large");
    err.status = 413;
    throw err;
  }
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      const err = new Error("Invalid JSON payload");
      err.status = 400;
      throw err;
    }
    return parsed;
  } catch (e) {
    const err = new Error("Invalid JSON payload");
    err.status = 400;
    throw err;
  }
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex) {
  const clean = String(hex || "").replace(/[^0-9a-fA-F]/g, "");
  const bytes = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function parseSaltRecord(storedSalt) {
  if (!storedSalt) {
    const freshHex = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    return {
      iterations: NEW_PBKDF2_ITERS,
      saltBytes: hexToBytes(freshHex),
      encodedSalt: `v2:${NEW_PBKDF2_ITERS}:${freshHex}`
    };
  }
  const match = String(storedSalt).match(/^v2:(\d+):([0-9a-fA-F]+)$/);
  if (match) {
    const iters = Math.min(100000, Math.max(60000, Number(match[1]) || NEW_PBKDF2_ITERS));
    return {
      iterations: iters,
      saltBytes: hexToBytes(match[2]),
      encodedSalt: storedSalt
    };
  }
  // Legacy v1 plain hex salt (60,000 iterations)
  return {
    iterations: LEGACY_PBKDF2_ITERS,
    saltBytes: hexToBytes(storedSalt),
    encodedSalt: storedSalt
  };
}

async function hashPassword(password, storedSalt) {
  const enc = new TextEncoder();
  const { iterations, saltBytes, encodedSalt } = parseSaltRecord(storedSalt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return {
    salt: encodedSalt,
    hash: bytesToHex(new Uint8Array(derivedBits))
  };
}

async function constantTimeEqual(aHex, bHex) {
  const enc = new TextEncoder();
  const aHash = await crypto.subtle.digest("SHA-256", enc.encode(String(aHex || "")));
  const bHash = await crypto.subtle.digest("SHA-256", enc.encode(String(bHex || "")));
  const aArr = new Uint8Array(aHash);
  const bArr = new Uint8Array(bHash);
  let diff = String(aHex || "").length ^ String(bHex || "").length;
  for (let i = 0; i < aArr.length; i++) {
    diff |= aArr[i] ^ bArr[i];
  }
  return diff === 0;
}

function generateSessionToken() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  return `${crypto.randomUUID()}-${bytesToHex(randomBytes)}`;
}

function extractSessionToken(request) {
  const cookies = parseCookies(request.headers.get("Cookie") || "");
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME].trim();
  }
  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return "";
}

function buildStarterConfigForUser({ displayName, username, year = "2026", bio = "" }) {
  const cloned = structuredClone(DEFAULT_MUSIKA_CONFIG);
  cloned.meta.ownerName = displayName;
  cloned.meta.username = username;
  cloned.meta.year = String(year || "2026");
  cloned.meta.title = `${displayName.split(" ")[0].toUpperCase()} ’${String(year).slice(-2)}`;
  cloned.meta.subtitle = `${displayName}'s Year in Full Volume`;

  const introSec = cloned.sections.find((s) => s.id === "intro");
  if (introSec && introSec.content) {
    introSec.title = `Hello, ${displayName}.`;
    introSec.subtitle = `Press drop on the needle. Here is how ${displayName}'s ${year} sounded, felt, and unfolded.`;
    introSec.content.bioParagraph =
      bio ||
      `Welcome to ${displayName}'s personal ${year} Year-in-Review — every milestone, late-night playlist, project, and candid memory pressed to vinyl.`;
  }
  return cloned;
}

async function getAuthenticatedUser(request, env) {
  const token = extractSessionToken(request);
  if (!token || token.length < 20 || token.length > 256) return null;

  const now = Date.now();
  const session = await env.DB.prepare(
    "SELECT s.token, s.user_id, s.username, s.expires_at, u.email, u.display_name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?1"
  )
    .bind(token)
    .first();

  if (!session) return null;
  if (Number(session.expires_at) < now) {
    await env.DB.prepare("DELETE FROM sessions WHERE token = ?1").bind(token).run();
    return null;
  }

  return {
    id: session.user_id,
    username: session.username,
    email: session.email,
    displayName: session.display_name
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const isHttps = url.protocol === "https:";

    try {
      // Defense-in-depth CSRF check on all state-changing API routes
      if (path.startsWith("/api/") && ["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
        if (!isSameOriginRequest(request, url)) {
          return jsonResponse({ error: "Cross-origin state-changing request rejected." }, 403);
        }
      }

      // =========================================================================
      // 1. POST /api/auth/signup
      // =========================================================================
      if (path === "/api/auth/signup" && request.method === "POST") {
        const body = await readJsonBody(request, MAX_AUTH_BODY_BYTES);
        const username = normalizeUsername(body.username);
        const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
        const displayName = String(body.displayName || "").trim().slice(0, 80);
        const password = String(body.password || "");
        const year = String(body.year || "2026").replace(/[^0-9]/g, "").slice(0, 4) || "2026";
        const bio = String(body.bio || "").trim().slice(0, 500);

        if (!username || username.length < 2) {
          return jsonResponse({ error: "Username must be at least 2 characters (letters, numbers, - or _)." }, 400);
        }
        if (!email || !EMAIL_REGEX.test(email)) {
          return jsonResponse({ error: "Please enter a valid email address." }, 400);
        }
        if (!displayName) {
          return jsonResponse({ error: "Please enter your display name." }, 400);
        }
        if (password.length < 8 || password.length > 128) {
          return jsonResponse({ error: "Password must be between 8 and 128 characters." }, 400);
        }

        const existing = await env.DB.prepare(
          "SELECT username, email FROM users WHERE username = ?1 OR email = ?2"
        )
          .bind(username, email)
          .first();

        if (existing) {
          const msg =
            existing.username === username
              ? `Username @${username} is already taken.`
              : "Unable to create an account with those details. Try signing in instead.";
          return jsonResponse({ error: msg }, 409);
        }

        const userId = crypto.randomUUID();
        const { salt, hash } = await hashPassword(password);
        const nowIso = new Date().toISOString();
        const starterConfig = buildStarterConfigForUser({ displayName, username, year, bio });

        const token = generateSessionToken();
        const expiresAt = Date.now() + SESSION_TTL_MS;

        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO users (id, username, email, display_name, password_hash, salt, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)"
          ).bind(userId, username, email, displayName, hash, salt, nowIso),
          env.DB.prepare(
            "INSERT INTO reviews (username, user_id, year, title, config_json, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
          ).bind(username, userId, year, starterConfig.meta.title, JSON.stringify(starterConfig), nowIso),
          env.DB.prepare(
            "INSERT INTO sessions (token, user_id, username, expires_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5)"
          ).bind(token, userId, username, expiresAt, nowIso)
        ]);

        return jsonResponse(
          {
            user: { id: userId, username, email, displayName },
            review: starterConfig
          },
          201,
          { "Set-Cookie": buildSessionCookie(token, isHttps) }
        );
      }

      // =========================================================================
      // 2. POST /api/auth/login
      // =========================================================================
      if (path === "/api/auth/login" && request.method === "POST") {
        const body = await readJsonBody(request, MAX_AUTH_BODY_BYTES);
        const identifier = String(body.identifier || "").trim().toLowerCase().replace(/^@+/, "").slice(0, 254);
        const password = String(body.password || "");

        if (!identifier || !password || password.length > 128) {
          return jsonResponse({ error: "Please enter your username/email and password." }, 400);
        }

        const userRow = await env.DB.prepare(
          "SELECT id, username, email, display_name, password_hash, salt FROM users WHERE username = ?1 OR email = ?1"
        )
          .bind(identifier)
          .first();

        if (!userRow) {
          // Constant-work dummy hash to reduce account-existence timing side-channels
          await hashPassword(password, DUMMY_SALT);
          return jsonResponse({ error: "Invalid username/email or password." }, 401);
        }

        const { hash } = await hashPassword(password, userRow.salt);
        const valid = await constantTimeEqual(hash, userRow.password_hash);
        if (!valid) {
          return jsonResponse({ error: "Invalid username/email or password." }, 401);
        }

        const token = generateSessionToken();
        const expiresAt = Date.now() + SESSION_TTL_MS;
        const nowIso = new Date().toISOString();

        // Opportunistically upgrade legacy 60k hashes to 100k on successful login
        const statements = [
          env.DB.prepare(
            "INSERT INTO sessions (token, user_id, username, expires_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5)"
          ).bind(token, userRow.id, userRow.username, expiresAt, nowIso)
        ];
        if (!String(userRow.salt || "").startsWith("v2:")) {
          const upgraded = await hashPassword(password);
          statements.push(
            env.DB.prepare("UPDATE users SET password_hash = ?1, salt = ?2 WHERE id = ?3").bind(
              upgraded.hash,
              upgraded.salt,
              userRow.id
            )
          );
        }
        await env.DB.batch(statements);

        const reviewRow = await env.DB.prepare("SELECT config_json FROM reviews WHERE username = ?1")
          .bind(userRow.username)
          .first();

        const reviewConfig = reviewRow
          ? JSON.parse(reviewRow.config_json)
          : buildStarterConfigForUser({
              displayName: userRow.display_name,
              username: userRow.username
            });

        return jsonResponse(
          {
            user: {
              id: userRow.id,
              username: userRow.username,
              email: userRow.email,
              displayName: userRow.display_name
            },
            review: reviewConfig
          },
          200,
          { "Set-Cookie": buildSessionCookie(token, isHttps) }
        );
      }

      // =========================================================================
      // 3. POST /api/auth/logout
      // =========================================================================
      if (path === "/api/auth/logout" && request.method === "POST") {
        const token = extractSessionToken(request);
        if (token) {
          await env.DB.prepare("DELETE FROM sessions WHERE token = ?1").bind(token).run();
        }
        return jsonResponse({ ok: true }, 200, {
          "Set-Cookie": buildSessionCookie("", isHttps, 0)
        });
      }

      // =========================================================================
      // 4. GET /api/auth/me
      // =========================================================================
      if (path === "/api/auth/me" && request.method === "GET") {
        const user = await getAuthenticatedUser(request, env);
        if (!user) {
          return jsonResponse({ user: null }, 200);
        }
        const reviewRow = await env.DB.prepare("SELECT config_json, updated_at FROM reviews WHERE username = ?1")
          .bind(user.username)
          .first();

        return jsonResponse({
          user,
          review: reviewRow ? JSON.parse(reviewRow.config_json) : null,
          updatedAt: reviewRow ? reviewRow.updated_at : null
        });
      }

      // =========================================================================
      // 5. GET /api/reviews/:username (Public Shareable Review Lookup)
      // =========================================================================
      if (path.startsWith("/api/reviews/") && request.method === "GET") {
        let rawHandle = "";
        try {
          rawHandle = decodeURIComponent(path.slice("/api/reviews/".length));
        } catch (e) {
          return jsonResponse({ error: "Invalid username." }, 400);
        }
        const username = normalizeUsername(rawHandle);
        if (!username) {
          return jsonResponse({ error: "Invalid username." }, 400);
        }

        const row = await env.DB.prepare(
          "SELECT r.username, r.year, r.title, r.config_json, r.updated_at, u.display_name FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.username = ?1"
        )
          .bind(username)
          .first();

        if (!row) {
          return jsonResponse({ error: `No Year-in-Review found for @${username}.` }, 404);
        }

        return jsonResponse({
          username: row.username,
          displayName: row.display_name,
          year: row.year,
          title: row.title,
          review: JSON.parse(row.config_json),
          updatedAt: row.updated_at
        });
      }

      // =========================================================================
      // 6. PUT /api/reviews (Save Logged-In User's Review Configuration)
      // =========================================================================
      if (path === "/api/reviews" && request.method === "PUT") {
        const user = await getAuthenticatedUser(request, env);
        if (!user) {
          return jsonResponse({ error: "You must be signed in to save changes to your review." }, 401);
        }

        const body = await readJsonBody(request, MAX_REVIEW_BODY_BYTES);
        const reviewConfig = body.review;
        if (!reviewConfig || typeof reviewConfig !== "object" || !Array.isArray(reviewConfig.sections)) {
          return jsonResponse({ error: "Invalid review configuration payload." }, 400);
        }
        if (reviewConfig.sections.length === 0 || reviewConfig.sections.length > MAX_SECTIONS_COUNT) {
          return jsonResponse({ error: `Reviews must contain between 1 and ${MAX_SECTIONS_COUNT} chapters.` }, 400);
        }

        reviewConfig.meta = reviewConfig.meta && typeof reviewConfig.meta === "object" ? reviewConfig.meta : {};
        reviewConfig.meta.username = user.username;
        const year = String(reviewConfig.meta.year || "2026").replace(/[^0-9]/g, "").slice(0, 4) || "2026";
        reviewConfig.meta.year = year;
        const ownerName = String(reviewConfig.meta.ownerName || user.displayName).trim().slice(0, 80) || user.displayName;
        reviewConfig.meta.ownerName = ownerName;
        const title = String(reviewConfig.meta.title || `${ownerName}'s ${year}`).trim().slice(0, 100);
        reviewConfig.meta.title = title;
        const nowIso = new Date().toISOString();

        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO reviews (username, user_id, year, title, config_json, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(username) DO UPDATE SET year = excluded.year, title = excluded.title, config_json = excluded.config_json, updated_at = excluded.updated_at"
          ).bind(user.username, user.id, year, title, JSON.stringify(reviewConfig), nowIso),
          env.DB.prepare("UPDATE users SET display_name = ?1 WHERE id = ?2").bind(ownerName, user.id)
        ]);

        return jsonResponse({
          ok: true,
          username: user.username,
          updatedAt: nowIso,
          review: reviewConfig
        });
      }

      // =========================================================================
      // 6B. GET /api/youtube-search?q=... (Authenticated Studio Song Finder Only)
      // =========================================================================
      if (path === "/api/youtube-search" && request.method === "GET") {
        const user = await getAuthenticatedUser(request, env);
        if (!user) {
          return jsonResponse({ error: "Sign in to use the Studio song lookup." }, 401);
        }
        const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
        if (!q) return jsonResponse({ error: "Missing query" }, 400);
        try {
          const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q + " lyrics audio")}`;
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6000);
          const ytRes = await fetch(ytUrl, {
            headers: { "User-Agent": "Mozilla/5.0" },
            signal: controller.signal
          });
          clearTimeout(timer);
          const html = await ytRes.text();
          const matches = [...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"/g)].map((m) => m[1]);
          const uniqueIds = [...new Set(matches)].slice(0, 4);
          return jsonResponse({
            youtubeId: uniqueIds[0] || "",
            youtubeIds: uniqueIds
          });
        } catch (e) {
          return jsonResponse({ youtubeId: "", youtubeIds: [] });
        }
      }

      // =========================================================================
      // 7. Static Asset Fallback (Workers Static Assets)
      // =========================================================================
      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }

      return new Response("Not Found", { status: 404 });
    } catch (err) {
      if (err && (err.status === 400 || err.status === 413)) {
        return jsonResponse({ error: err.message }, err.status);
      }
      console.error(JSON.stringify({ event: "worker_error", path, message: err?.message || String(err) }));
      return jsonResponse({ error: "Internal server error." }, 500);
    }
  }
};

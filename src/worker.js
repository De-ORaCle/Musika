/**
 * MUSIKA — Cloudflare Worker Backend (Workers + D1 + Static Assets)
 * Endpoints:
 *   POST /api/auth/signup       -> Create account + initialize user's personal Year-in-Review in D1
 *   POST /api/auth/login        -> Authenticate user & issue session token
 *   POST /api/auth/logout       -> Revoke session token
 *   GET  /api/auth/me           -> Get current authenticated user & their saved review
 *   GET  /api/reviews/:username -> Publicly load any user's published Year-in-Review by handle
 *   PUT  /api/reviews           -> Save authenticated user's customized Year-in-Review to D1
 */

import { DEFAULT_MUSIKA_CONFIG } from "../js/config.js";

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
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

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return bytes;
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const saltBytes = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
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
      iterations: 60000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return {
    salt: bytesToHex(saltBytes),
    hash: bytesToHex(new Uint8Array(derivedBits))
  };
}

async function constantTimeEqual(aHex, bHex) {
  const enc = new TextEncoder();
  const aHash = await crypto.subtle.digest("SHA-256", enc.encode(aHex));
  const bHash = await crypto.subtle.digest("SHA-256", enc.encode(bHex));
  const aArr = new Uint8Array(aHash);
  const bArr = new Uint8Array(bHash);
  let diff = aHex.length ^ bHex.length;
  for (let i = 0; i < aArr.length; i++) {
    diff |= aArr[i] ^ bArr[i];
  }
  return diff === 0;
}

function generateSessionToken() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(24));
  return `${crypto.randomUUID()}-${bytesToHex(randomBytes)}`;
}

/**
 * Create a personalized starter review config for a newly registered user
 */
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
    if (bio) {
      introSec.content.bioParagraph = bio;
    } else {
      introSec.content.bioParagraph = `Welcome to ${displayName}'s personal ${year} Year-in-Review — every milestone, late-night playlist, project, and candid memory pressed to vinyl.`;
    }
  }
  return cloned;
}

async function getAuthenticatedUser(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) return null;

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
    displayName: session.display_name,
    token: session.token
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // =========================================================================
      // 1. POST /api/auth/signup
      // =========================================================================
      if (path === "/api/auth/signup" && request.method === "POST") {
        const body = await request.json();
        const username = normalizeUsername(body.username);
        const email = String(body.email || "").trim().toLowerCase();
        const displayName = String(body.displayName || "").trim();
        const password = String(body.password || "");
        const year = String(body.year || "2026").trim() || "2026";
        const bio = String(body.bio || "").trim();

        if (!username || username.length < 2) {
          return jsonResponse({ error: "Username must be at least 2 characters (letters, numbers, - or _)." }, 400);
        }
        if (!email || !email.includes("@")) {
          return jsonResponse({ error: "Please enter a valid email address." }, 400);
        }
        if (!displayName) {
          return jsonResponse({ error: "Please enter your display name." }, 400);
        }
        if (password.length < 6) {
          return jsonResponse({ error: "Password must be at least 6 characters." }, 400);
        }

        const existing = await env.DB.prepare(
          "SELECT username, email FROM users WHERE username = ?1 OR email = ?2"
        )
          .bind(username, email)
          .first();

        if (existing) {
          const conflictField = existing.username === username ? "Username @" + username : "Email";
          return jsonResponse({ error: `${conflictField} is already taken. Try signing in instead.` }, 409);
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

        return jsonResponse({
          user: { id: userId, username, email, displayName },
          token,
          review: starterConfig
        }, 201);
      }

      // =========================================================================
      // 2. POST /api/auth/login
      // =========================================================================
      if (path === "/api/auth/login" && request.method === "POST") {
        const body = await request.json();
        const identifier = String(body.identifier || "").trim().toLowerCase().replace(/^@+/, "");
        const password = String(body.password || "");

        if (!identifier || !password) {
          return jsonResponse({ error: "Please enter your username/email and password." }, 400);
        }

        const userRow = await env.DB.prepare(
          "SELECT id, username, email, display_name, password_hash, salt FROM users WHERE username = ?1 OR email = ?1"
        )
          .bind(identifier)
          .first();

        if (!userRow) {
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

        await env.DB.prepare(
          "INSERT INTO sessions (token, user_id, username, expires_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5)"
        )
          .bind(token, userRow.id, userRow.username, expiresAt, nowIso)
          .run();

        const reviewRow = await env.DB.prepare(
          "SELECT config_json FROM reviews WHERE username = ?1"
        )
          .bind(userRow.username)
          .first();

        const reviewConfig = reviewRow
          ? JSON.parse(reviewRow.config_json)
          : buildStarterConfigForUser({
              displayName: userRow.display_name,
              username: userRow.username
            });

        return jsonResponse({
          user: {
            id: userRow.id,
            username: userRow.username,
            email: userRow.email,
            displayName: userRow.display_name
          },
          token,
          review: reviewConfig
        });
      }

      // =========================================================================
      // 3. POST /api/auth/logout
      // =========================================================================
      if (path === "/api/auth/logout" && request.method === "POST") {
        const authHeader = request.headers.get("Authorization") || "";
        const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
        if (token) {
          await env.DB.prepare("DELETE FROM sessions WHERE token = ?1").bind(token).run();
        }
        return jsonResponse({ ok: true });
      }

      // =========================================================================
      // 4. GET /api/auth/me
      // =========================================================================
      if (path === "/api/auth/me" && request.method === "GET") {
        const user = await getAuthenticatedUser(request, env);
        if (!user) {
          return jsonResponse({ user: null }, 200);
        }
        const reviewRow = await env.DB.prepare(
          "SELECT config_json, updated_at FROM reviews WHERE username = ?1"
        )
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
        const username = normalizeUsername(decodeURIComponent(path.slice("/api/reviews/".length)));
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

        const body = await request.json();
        const reviewConfig = body.review;
        if (!reviewConfig || !Array.isArray(reviewConfig.sections)) {
          return jsonResponse({ error: "Invalid review configuration payload." }, 400);
        }

        reviewConfig.meta = reviewConfig.meta || {};
        reviewConfig.meta.username = user.username;
        const year = String(reviewConfig.meta.year || "2026");
        const title = String(reviewConfig.meta.title || `${user.displayName}'s ${year}`);
        const nowIso = new Date().toISOString();

        await env.DB.batch([
          env.DB.prepare(
            "INSERT INTO reviews (username, user_id, year, title, config_json, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(username) DO UPDATE SET year = excluded.year, title = excluded.title, config_json = excluded.config_json, updated_at = excluded.updated_at"
          ).bind(user.username, user.id, year, title, JSON.stringify(reviewConfig), nowIso),
          env.DB.prepare(
            "UPDATE users SET display_name = ?1 WHERE id = ?2"
          ).bind(String(reviewConfig.meta.ownerName || user.displayName), user.id)
        ]);

        return jsonResponse({
          ok: true,
          username: user.username,
          updatedAt: nowIso,
          review: reviewConfig
        });
      }

      // =========================================================================
      // 6B. GET /api/youtube-search?q=... (Auto-resolve YouTube stream ID for Studio Editor)
      // =========================================================================
      if (path === "/api/youtube-search" && request.method === "GET") {
        const q = (url.searchParams.get("q") || "").trim();
        if (!q) return jsonResponse({ error: "Missing query" }, 400);
        try {
          const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q + " lyrics audio")}`;
          const ytRes = await fetch(ytUrl, {
            headers: { "User-Agent": "Mozilla/5.0" }
          });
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
      console.error(JSON.stringify({ event: "worker_error", path, message: err?.message || String(err) }));
      return jsonResponse({ error: "Internal server error." }, 500);
    }
  }
};

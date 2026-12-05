/**
 * MUSIKA — Hardened Local Development Server (Port 8080)
 * Mirrors the Cloudflare Worker + D1 API routes (/api/auth/*, /api/reviews/*)
 * using a local persistent JSON store (.local-d1-store.json) while strictly
 * allowlisting public static assets and enforcing security headers.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DEFAULT_MUSIKA_CONFIG } from "./js/config.js";

const PORT = 8080;
const ROOT_DIR = path.resolve(process.cwd());
const DB_FILE = path.join(ROOT_DIR, ".local-d1-store.json");
const SESSION_COOKIE_NAME = "musika_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 30;
const MAX_AUTH_BODY_BYTES = 16 * 1024;
const MAX_REVIEW_BODY_BYTES = 2 * 1024 * 1024;
const MAX_SECTIONS_COUNT = 25;
const LEGACY_PBKDF2_ITERS = 60000;
const NEW_PBKDF2_ITERS = 100000;
const DUMMY_SALT = "v2:100000:00112233445566778899aabbccddeeff";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon"
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' https://www.youtube.com https://s.ytimg.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https://*.apple.com https://*.mzstatic.com",
    "connect-src 'self' https://itunes.apple.com https://lrclib.net https://www.youtube.com",
    "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join("; ")
};

function loadDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    }
  } catch (e) {}
  return { users: [], sessions: [], reviews: {} };
}

function saveDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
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

function buildSessionCookie(token, maxAgeSec = SESSION_TTL_SEC) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

function parseSaltRecord(storedSalt) {
  if (!storedSalt) {
    const freshHex = crypto.randomBytes(16).toString("hex");
    return {
      iterations: NEW_PBKDF2_ITERS,
      saltBuf: Buffer.from(freshHex, "hex"),
      encodedSalt: `v2:${NEW_PBKDF2_ITERS}:${freshHex}`
    };
  }
  const match = String(storedSalt).match(/^v2:(\d+):([0-9a-fA-F]+)$/);
  if (match) {
    const iters = Math.min(100000, Math.max(60000, Number(match[1]) || NEW_PBKDF2_ITERS));
    return {
      iterations: iters,
      saltBuf: Buffer.from(match[2], "hex"),
      encodedSalt: storedSalt
    };
  }
  return {
    iterations: LEGACY_PBKDF2_ITERS,
    saltBuf: Buffer.from(String(storedSalt), "hex"),
    encodedSalt: storedSalt
  };
}

function hashPassword(password, storedSalt) {
  const { iterations, saltBuf, encodedSalt } = parseSaltRecord(storedSalt);
  const hash = crypto.pbkdf2Sync(password, saltBuf, iterations, 32, "sha256").toString("hex");
  return { salt: encodedSalt, hash };
}

function constantTimeEqualHex(a, b) {
  const aBuf = crypto.createHash("sha256").update(String(a || "")).digest();
  const bBuf = crypto.createHash("sha256").update(String(b || "")).digest();
  return crypto.timingSafeEqual(aBuf, bBuf) && String(a || "").length === String(b || "").length;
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

function sendJson(res, data, status = 200, extraHeaders = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        const err = new Error("Payload too large");
        err.status = 413;
        req.destroy();
        reject(err);
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          const err = new Error("Invalid JSON payload");
          err.status = 400;
          return reject(err);
        }
        resolve(parsed);
      } catch (e) {
        const err = new Error("Invalid JSON payload");
        err.status = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function extractSessionToken(req) {
  const cookies = parseCookies(req.headers["cookie"] || "");
  if (cookies[SESSION_COOKIE_NAME]) {
    return cookies[SESSION_COOKIE_NAME].trim();
  }
  const auth = req.headers["authorization"] || "";
  if (auth.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

function getAuthUser(req, db) {
  const token = extractSessionToken(req);
  if (!token || token.length < 20 || token.length > 256) return null;
  const session = db.sessions.find((s) => s.token === token && s.expiresAt > Date.now());
  if (!session) return null;
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName
  };
}

function isSameOrigin(req, parsedUrl) {
  const origin = req.headers["origin"];
  if (origin) return origin === parsedUrl.origin;
  const referer = req.headers["referer"];
  if (referer) {
    try {
      return new URL(referer).origin === parsedUrl.origin;
    } catch (e) {
      return false;
    }
  }
  return true;
}

/**
 * Strict static asset allowlist — prevents reading .local-d1-store.json, server.js,
 * docs/SESSION_LOG.md, wrangler.jsonc, dotfiles, or arbitrary paths via ../ traversal.
 */
function resolveAllowedStaticPath(pathname) {
  if (pathname === "/" || pathname === "/index.html") {
    return path.join(ROOT_DIR, "index.html");
  }
  const normalized = pathname.replace(/\\/g, "/");
  if (normalized.split("/").some((seg) => seg === ".." || seg.startsWith("."))) {
    return null;
  }
  const isAllowed =
    /^\/css\/[a-zA-Z0-9._-]+\.css$/.test(normalized) ||
    /^\/js\/[a-zA-Z0-9._-]+\.js$/.test(normalized) ||
    normalized === "/favicon.ico";

  if (!isAllowed) return null;

  const resolved = path.resolve(ROOT_DIR, normalized.slice(1));
  if (!resolved.startsWith(ROOT_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  let pathname = "";
  try {
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch (e) {
    res.writeHead(400, SECURITY_HEADERS);
    res.end("Bad Request");
    return;
  }

  // API Routes
  if (pathname.startsWith("/api/")) {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && !isSameOrigin(req, parsedUrl)) {
      return sendJson(res, { error: "Cross-origin state-changing request rejected." }, 403);
    }

    const db = loadDb();
    try {
      if (pathname === "/api/auth/signup" && req.method === "POST") {
        const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
        const username = normalizeUsername(body.username);
        const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
        const displayName = String(body.displayName || "").trim().slice(0, 80);
        const password = String(body.password || "");
        const year = String(body.year || "2026").replace(/[^0-9]/g, "").slice(0, 4) || "2026";
        const bio = String(body.bio || "").trim().slice(0, 500);

        if (!username || username.length < 2) {
          return sendJson(res, { error: "Username must be at least 2 characters (letters, numbers, - or _)." }, 400);
        }
        if (!email || !EMAIL_REGEX.test(email)) {
          return sendJson(res, { error: "Please enter a valid email address." }, 400);
        }
        if (!displayName) {
          return sendJson(res, { error: "Please enter your display name." }, 400);
        }
        if (password.length < 8 || password.length > 128) {
          return sendJson(res, { error: "Password must be between 8 and 128 characters." }, 400);
        }

        const existing = db.users.find((u) => u.username === username || u.email === email);
        if (existing) {
          const msg =
            existing.username === username
              ? `Username @${username} is already taken.`
              : "Unable to create an account with those details. Try signing in instead.";
          return sendJson(res, { error: msg }, 409);
        }

        const userId = crypto.randomUUID();
        const { salt, hash } = hashPassword(password);
        const nowIso = new Date().toISOString();
        const starterConfig = buildStarterConfigForUser({ displayName, username, year, bio });
        const token = `${crypto.randomUUID()}-${crypto.randomBytes(32).toString("hex")}`;

        db.users.push({
          id: userId,
          username,
          email,
          displayName,
          passwordHash: hash,
          salt,
          createdAt: nowIso
        });
        db.reviews[username] = {
          username,
          userId,
          year,
          title: starterConfig.meta.title,
          review: starterConfig,
          updatedAt: nowIso
        };
        db.sessions.push({
          token,
          userId,
          username,
          expiresAt: Date.now() + SESSION_TTL_SEC * 1000,
          createdAt: nowIso
        });
        saveDb(db);

        return sendJson(
          res,
          {
            user: { id: userId, username, email, displayName },
            review: starterConfig
          },
          201,
          { "Set-Cookie": buildSessionCookie(token) }
        );
      }

      if (pathname === "/api/auth/login" && req.method === "POST") {
        const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
        const identifier = String(body.identifier || "").trim().toLowerCase().replace(/^@+/, "").slice(0, 254);
        const password = String(body.password || "");

        if (!identifier || !password || password.length > 128) {
          return sendJson(res, { error: "Please enter your username/email and password." }, 400);
        }

        const user = db.users.find((u) => u.username === identifier || u.email === identifier);
        if (!user) {
          hashPassword(password, DUMMY_SALT);
          return sendJson(res, { error: "Invalid username/email or password." }, 401);
        }
        const { hash } = hashPassword(password, user.salt);
        if (!constantTimeEqualHex(hash, user.passwordHash)) {
          return sendJson(res, { error: "Invalid username/email or password." }, 401);
        }

        if (!String(user.salt || "").startsWith("v2:")) {
          const upgraded = hashPassword(password);
          user.passwordHash = upgraded.hash;
          user.salt = upgraded.salt;
        }

        const token = `${crypto.randomUUID()}-${crypto.randomBytes(32).toString("hex")}`;
        db.sessions.push({
          token,
          userId: user.id,
          username: user.username,
          expiresAt: Date.now() + SESSION_TTL_SEC * 1000,
          createdAt: new Date().toISOString()
        });
        saveDb(db);

        const reviewEntry = db.reviews[user.username];
        return sendJson(
          res,
          {
            user: {
              id: user.id,
              username: user.username,
              email: user.email,
              displayName: user.displayName
            },
            review: reviewEntry ? reviewEntry.review : buildStarterConfigForUser(user)
          },
          200,
          { "Set-Cookie": buildSessionCookie(token) }
        );
      }

      if (pathname === "/api/auth/logout" && req.method === "POST") {
        const token = extractSessionToken(req);
        if (token) {
          db.sessions = db.sessions.filter((s) => s.token !== token);
          saveDb(db);
        }
        return sendJson(res, { ok: true }, 200, {
          "Set-Cookie": buildSessionCookie("", 0)
        });
      }

      if (pathname === "/api/auth/me" && req.method === "GET") {
        const user = getAuthUser(req, db);
        if (!user) return sendJson(res, { user: null });
        const reviewEntry = db.reviews[user.username];
        return sendJson(res, {
          user,
          review: reviewEntry ? reviewEntry.review : null,
          updatedAt: reviewEntry ? reviewEntry.updatedAt : null
        });
      }

      if (pathname.startsWith("/api/reviews/") && req.method === "GET") {
        const username = normalizeUsername(pathname.slice("/api/reviews/".length));
        const entry = db.reviews[username];
        if (!entry) {
          return sendJson(res, { error: `No Year-in-Review found for @${username}.` }, 404);
        }
        const owner = db.users.find((u) => u.username === username);
        return sendJson(res, {
          username: entry.username,
          displayName: owner?.displayName || entry.review?.meta?.ownerName || entry.username,
          year: entry.year,
          title: entry.title,
          review: entry.review,
          updatedAt: entry.updatedAt
        });
      }

      if (pathname === "/api/reviews" && req.method === "PUT") {
        const user = getAuthUser(req, db);
        if (!user) {
          return sendJson(res, { error: "You must be signed in to save your review." }, 401);
        }
        const body = await readJsonBody(req, MAX_REVIEW_BODY_BYTES);
        const reviewConfig = body.review;
        if (!reviewConfig || typeof reviewConfig !== "object" || !Array.isArray(reviewConfig.sections)) {
          return sendJson(res, { error: "Invalid review payload." }, 400);
        }
        if (reviewConfig.sections.length === 0 || reviewConfig.sections.length > MAX_SECTIONS_COUNT) {
          return sendJson(res, { error: `Reviews must contain between 1 and ${MAX_SECTIONS_COUNT} chapters.` }, 400);
        }

        reviewConfig.meta = reviewConfig.meta && typeof reviewConfig.meta === "object" ? reviewConfig.meta : {};
        reviewConfig.meta.username = user.username;
        const year = String(reviewConfig.meta.year || "2026").replace(/[^0-9]/g, "").slice(0, 4) || "2026";
        reviewConfig.meta.year = year;
        const ownerName = String(reviewConfig.meta.ownerName || user.displayName).trim().slice(0, 80) || user.displayName;
        reviewConfig.meta.ownerName = ownerName;
        const title = String(reviewConfig.meta.title || `${ownerName}'s Review`).trim().slice(0, 100);
        reviewConfig.meta.title = title;
        const nowIso = new Date().toISOString();

        db.reviews[user.username] = {
          username: user.username,
          userId: user.id,
          year,
          title,
          review: reviewConfig,
          updatedAt: nowIso
        };
        const userObj = db.users.find((u) => u.id === user.id);
        if (userObj) userObj.displayName = ownerName;
        saveDb(db);

        return sendJson(res, {
          ok: true,
          username: user.username,
          updatedAt: nowIso,
          review: reviewConfig
        });
      }

      if (pathname === "/api/youtube-search" && req.method === "GET") {
        const user = getAuthUser(req, db);
        if (!user) {
          return sendJson(res, { error: "Sign in to use the Studio song lookup." }, 401);
        }
        const q = (parsedUrl.searchParams.get("q") || "").trim().slice(0, 120);
        if (!q) return sendJson(res, { error: "Missing search query" }, 400);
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
          return sendJson(res, {
            youtubeId: uniqueIds[0] || "",
            youtubeIds: uniqueIds
          });
        } catch (err) {
          return sendJson(res, { youtubeId: "", youtubeIds: [] });
        }
      }

      return sendJson(res, { error: "API route not found" }, 404);
    } catch (err) {
      if (err && (err.status === 400 || err.status === 413)) {
        return sendJson(res, { error: err.message }, err.status);
      }
      return sendJson(res, { error: "Internal server error." }, 500);
    }
  }

  // Strict allowlisted static file serving
  const filePath = resolveAllowedStaticPath(pathname);
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, {
      ...SECURITY_HEADERS,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store"
    });
    res.end("Not Found");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, SECURITY_HEADERS);
      res.end("Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream"
    });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`Musika Full-Stack Server running at http://localhost:${PORT}`);
});

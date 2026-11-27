/**
 * MUSIKA — Local Development Server (Port 8080)
 * Mirrors the exact Cloudflare Worker + D1 API routes (/api/auth/*, /api/reviews/*)
 * using a local persistent JSON store (.local-d1-store.json) while serving static assets.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DEFAULT_MUSIKA_CONFIG } from "./js/config.js";

const PORT = 8080;
const DB_FILE = path.join(process.cwd(), ".local-d1-store.json");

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

function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, Buffer.from(salt, "hex"), 60000, 32, "sha256").toString("hex");
  return { salt, hash };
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

function sendJson(res, data, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 15 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function getAuthUser(req, db) {
  const auth = req.headers["authorization"] || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;
  const session = db.sessions.find((s) => s.token === token && s.expiresAt > Date.now());
  if (!session) return null;
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    token
  };
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(parsedUrl.pathname);

  // API Routes
  if (pathname.startsWith("/api/")) {
    const db = loadDb();
    try {
      if (pathname === "/api/auth/signup" && req.method === "POST") {
        const body = await readJsonBody(req);
        const username = normalizeUsername(body.username);
        const email = String(body.email || "").trim().toLowerCase();
        const displayName = String(body.displayName || "").trim();
        const password = String(body.password || "");
        const year = String(body.year || "2026").trim() || "2026";
        const bio = String(body.bio || "").trim();

        if (!username || username.length < 2) {
          return sendJson(res, { error: "Username must be at least 2 characters (letters, numbers, - or _)." }, 400);
        }
        if (!email || !email.includes("@")) {
          return sendJson(res, { error: "Please enter a valid email address." }, 400);
        }
        if (!displayName) {
          return sendJson(res, { error: "Please enter your display name." }, 400);
        }
        if (password.length < 6) {
          return sendJson(res, { error: "Password must be at least 6 characters." }, 400);
        }

        const existing = db.users.find((u) => u.username === username || u.email === email);
        if (existing) {
          const conflict = existing.username === username ? `@${username}` : email;
          return sendJson(res, { error: `${conflict} is already registered. Try signing in instead.` }, 409);
        }

        const userId = crypto.randomUUID();
        const { salt, hash } = hashPassword(password);
        const nowIso = new Date().toISOString();
        const starterConfig = buildStarterConfigForUser({ displayName, username, year, bio });
        const token = `${crypto.randomUUID()}-${crypto.randomBytes(16).toString("hex")}`;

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
          expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 30,
          createdAt: nowIso
        });
        saveDb(db);

        return sendJson(
          res,
          {
            user: { id: userId, username, email, displayName },
            token,
            review: starterConfig
          },
          201
        );
      }

      if (pathname === "/api/auth/login" && req.method === "POST") {
        const body = await readJsonBody(req);
        const identifier = String(body.identifier || "").trim().toLowerCase().replace(/^@+/, "");
        const password = String(body.password || "");

        const user = db.users.find((u) => u.username === identifier || u.email === identifier);
        if (!user) {
          return sendJson(res, { error: "Invalid username/email or password." }, 401);
        }
        const { hash } = hashPassword(password, user.salt);
        if (hash !== user.passwordHash) {
          return sendJson(res, { error: "Invalid username/email or password." }, 401);
        }

        const token = `${crypto.randomUUID()}-${crypto.randomBytes(16).toString("hex")}`;
        db.sessions.push({
          token,
          userId: user.id,
          username: user.username,
          expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 30,
          createdAt: new Date().toISOString()
        });
        saveDb(db);

        const reviewEntry = db.reviews[user.username];
        return sendJson(res, {
          user: {
            id: user.id,
            username: user.username,
            email: user.email,
            displayName: user.displayName
          },
          token,
          review: reviewEntry ? reviewEntry.review : buildStarterConfigForUser(user)
        });
      }

      if (pathname === "/api/auth/logout" && req.method === "POST") {
        const auth = req.headers["authorization"] || "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
        db.sessions = db.sessions.filter((s) => s.token !== token);
        saveDb(db);
        return sendJson(res, { ok: true });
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
        return sendJson(res, entry);
      }

      if (pathname === "/api/reviews" && req.method === "PUT") {
        const user = getAuthUser(req, db);
        if (!user) {
          return sendJson(res, { error: "You must be signed in to save your review." }, 401);
        }
        const body = await readJsonBody(req);
        const reviewConfig = body.review;
        if (!reviewConfig || !Array.isArray(reviewConfig.sections)) {
          return sendJson(res, { error: "Invalid review payload." }, 400);
        }
        reviewConfig.meta = reviewConfig.meta || {};
        reviewConfig.meta.username = user.username;
        const nowIso = new Date().toISOString();

        db.reviews[user.username] = {
          username: user.username,
          userId: user.id,
          year: String(reviewConfig.meta.year || "2026"),
          title: String(reviewConfig.meta.title || `${user.displayName}'s Review`),
          review: reviewConfig,
          updatedAt: nowIso
        };
        const userObj = db.users.find((u) => u.id === user.id);
        if (userObj && reviewConfig.meta.ownerName) {
          userObj.displayName = reviewConfig.meta.ownerName;
        }
        saveDb(db);

        return sendJson(res, {
          ok: true,
          username: user.username,
          updatedAt: nowIso,
          review: reviewConfig
        });
      }

      if (pathname === "/api/youtube-search" && req.method === "GET") {
        const q = (parsedUrl.searchParams.get("q") || "").trim();
        if (!q) return sendJson(res, { error: "Missing search query" }, 400);
        try {
          const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q + " lyrics audio")}`;
          const ytRes = await fetch(ytUrl, {
            headers: { "User-Agent": "Mozilla/5.0" }
          });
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
      return sendJson(res, { error: err?.message || "Server error" }, 500);
    }
  }

  // Static file serving
  let filePath = path.join(process.cwd(), pathname === "/" ? "index.html" : pathname);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(process.cwd(), "index.html");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(data);
  });
});

server.listen(PORT, () => {
  console.log(`Musika Full-Stack Server running at http://localhost:${PORT}`);
});

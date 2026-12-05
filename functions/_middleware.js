/**
 * MUSIKA — Cloudflare Pages Edge Security Middleware
 * 1. Blocks public HTTP access to internal repository files, backend source,
 *    migrations, docs, config files, and dotfiles (since pages_build_output_dir is ".").
 * 2. Attaches hardened security headers (CSP, X-Content-Type-Options, X-Frame-Options,
 *    Referrer-Policy, Permissions-Policy) to every response.
 */

const BLOCKED_PREFIXES = [
  "/docs/",
  "/src/",
  "/migrations/",
  "/functions/",
  "/node_modules/",
  "/spotify wrapped/"
];

const BLOCKED_EXACT = new Set([
  "/docs",
  "/src",
  "/migrations",
  "/functions",
  "/server.js",
  "/wrangler.jsonc",
  "/wrangler.json",
  "/wrangler.toml",
  "/package.json",
  "/package-lock.json",
  "/readme.md",
  "/_headers",
  "/_redirects"
]);

export const SECURITY_HEADERS = {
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

function isBlockedPath(rawPathname) {
  let pathname = rawPathname;
  try {
    pathname = decodeURIComponent(rawPathname);
  } catch (e) {
    return true;
  }
  const lower = pathname.toLowerCase();

  // Block any dotfile or dot-directory segment (/.git, /.env, /.local-d1-store.json, etc.)
  if (lower.split("/").some((seg) => seg.startsWith("."))) {
    return true;
  }
  if (BLOCKED_EXACT.has(lower)) {
    return true;
  }
  return BLOCKED_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

export async function onRequest(context) {
  const url = new URL(context.request.url);

  if (isBlockedPath(url.pathname)) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  }

  const response = await context.next();
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(k)) {
      headers.set(k, v);
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

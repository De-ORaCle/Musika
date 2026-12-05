/**
 * MUSIKA — Cloudflare Pages Function Catch-All Route (/api/*)
 * Bridges Cloudflare Pages Functions (GitHub -> Cloudflare Pages deployments)
 * directly to the unified Worker + D1 API handler in src/worker.js.
 */

import worker from "../../src/worker.js";

export async function onRequest(context) {
  return worker.fetch(context.request, context.env, context);
}

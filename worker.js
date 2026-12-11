/*
 * Cloudflare Worker entry (Workers + static assets): /api/<name> runs the same handlers as the Pages
 * version (functions/api/[name].js); everything else is served from the website files.
 */
import { onRequest } from "./functions/api/[name].js";
import BUILD_ENV from "./env.generated.js"; // settings entered as build variables (see scripts/inject-env.mjs)

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Runtime settings win; build-time settings fill the gaps.
    const merged = { ...BUILD_ENV };
    for (const [k, v] of Object.entries(env || {})) if (k !== "ASSETS" && v != null && String(v).trim() !== "") merged[k] = v;
    // Diagnostic: which setting NAMES the live shop can see (never the values).
    if (url.pathname === "/api/ping") {
      const runtime = Object.keys(env || {}).filter((k) => k !== "ASSETS").sort();
      return new Response(JSON.stringify({ ok: true, build: "2026-12-11-buildenv", runtime, fromBuild: Object.keys(BUILD_ENV).sort(), count: Object.keys(merged).length }, null, 1), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    if (url.pathname.startsWith("/api/")) {
      const name = url.pathname.slice(5).split("/")[0];
      return onRequest({ request, env: merged, params: { name } });
    }
    return env.ASSETS.fetch(request);
  }
};

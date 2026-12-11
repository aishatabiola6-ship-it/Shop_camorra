/*
 * Cloudflare Worker entry (Workers + static assets): /api/<name> runs the same handlers as the Pages
 * version (functions/api/[name].js); everything else is served from the website files.
 */
import { onRequest } from "./functions/api/[name].js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Diagnostic: which setting NAMES the live shop can see (never the values).
    if (url.pathname === "/api/ping") {
      const seen = Object.keys(env || {}).filter((k) => k !== "ASSETS").sort();
      return new Response(JSON.stringify({ ok: true, build: "2026-12-11-ping", seen, count: seen.length }, null, 1), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    if (url.pathname.startsWith("/api/")) {
      const name = url.pathname.slice(5).split("/")[0];
      return onRequest({ request, env, params: { name } });
    }
    return env.ASSETS.fetch(request);
  }
};

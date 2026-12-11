/*
 * Cloudflare Worker entry (Workers + static assets): /api/<name> runs the same handlers as the Pages
 * version (functions/api/[name].js); everything else is served from the website files.
 */
import { onRequest } from "./functions/api/[name].js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const name = url.pathname.slice(5).split("/")[0];
      return onRequest({ request, env, params: { name } });
    }
    return env.ASSETS.fetch(request);
  }
};

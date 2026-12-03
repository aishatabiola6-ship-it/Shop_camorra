/*
 * Public product list for the website: the products edited on the admin page.
 * Returns { ok, products: [] } – an empty list means "not set up yet, use products.js".
 */
import { sheetProducts } from "../lib/shared.mjs";

export default async () => {
  let list = null;
  try { list = await sheetProducts(); } catch (e) { list = null; }
  if (list === null) {
    // automation not configured or Google unreachable: tell the site to use its built-in list (don't cache)
    return new Response(JSON.stringify({ ok: false, products: [] }), { status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
  return new Response(JSON.stringify({ ok: true, products: list }), {
    headers: {
      "content-type": "application/json",
      "cache-control": "public, max-age=30",
      "netlify-cdn-cache-control": "public, s-maxage=60, stale-while-revalidate=300"
    }
  });
};

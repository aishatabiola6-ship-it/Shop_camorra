// Lookbook API (Cloudflare Pages Function).
//
//   GET  /api/lookbook      the saved lookbook (404 until the first save; the site then uses lookbook.json)
//   PUT  /api/lookbook      save the lookbook                      (admin password needed)
//   POST /api/login         check the admin password               (admin password needed)
//   POST /api/photo         upload one photo, returns its address   (admin password needed)
//   GET  /api/photo/<id>    a saved photo
//
// Needs, in the Pages project settings:
//   KV namespace binding  LOOKBOOK
//   Secret                ADMIN_PASSWORD

const MAX_JSON = 1024 * 1024;          // 1 MB of text is far more than a lookbook needs
const MAX_PHOTO = 8 * 1024 * 1024;     // the editor shrinks photos to about 300 KB before upload
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"},
});

async function authorised(request, env) {
  const given = request.headers.get("x-admin-password") || "";
  const real = env.ADMIN_PASSWORD || "";
  if (!real || !given) return false;
  // Compare hashes so the check takes the same time whatever was typed.
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([given, real].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function validLookbook(d) {
  return d && typeof d === "object" && !Array.isArray(d)
    && d.brand && typeof d.brand === "object"
    && Array.isArray(d.pages);
}

export async function onRequest({request, env, params}) {
  const path = (params.path || []).join("/");
  const method = request.method;

  if (!env.LOOKBOOK) return json({error: "Storage is not set up (KV binding LOOKBOOK is missing)."}, 500);

  if (path === "lookbook" && method === "GET") {
    const saved = await env.LOOKBOOK.get("lookbook");
    if (!saved) return json({error: "Nothing saved yet"}, 404);
    return new Response(saved, {headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store"}});
  }

  if (path === "lookbook" && method === "PUT") {
    if (!(await authorised(request, env))) return json({error: "Wrong password"}, 401);
    const text = await request.text();
    if (text.length > MAX_JSON) return json({error: "Lookbook is too large"}, 413);
    let data;
    try { data = JSON.parse(text); } catch { return json({error: "Not valid JSON"}, 400); }
    if (!validLookbook(data)) return json({error: "Lookbook is missing brand or pages"}, 400);
    data.savedAt = new Date().toISOString();
    // Keep the previous version, in case a save needs undoing.
    const previous = await env.LOOKBOOK.get("lookbook");
    if (previous) await env.LOOKBOOK.put("lookbook:previous", previous);
    await env.LOOKBOOK.put("lookbook", JSON.stringify(data));
    return json({ok: true, savedAt: data.savedAt});
  }

  if (path === "login" && method === "POST") {
    if (!env.ADMIN_PASSWORD) return json({error: "No admin password has been set yet (secret ADMIN_PASSWORD)."}, 500);
    return (await authorised(request, env)) ? json({ok: true}) : json({error: "Wrong password"}, 401);
  }

  if (path === "photo" && method === "POST") {
    if (!(await authorised(request, env))) return json({error: "Wrong password"}, 401);
    const type = (request.headers.get("content-type") || "").split(";")[0].trim();
    if (!PHOTO_TYPES.includes(type)) return json({error: "Photos must be JPEG, PNG or WebP"}, 415);
    const body = await request.arrayBuffer();
    if (!body.byteLength) return json({error: "Empty photo"}, 400);
    if (body.byteLength > MAX_PHOTO) return json({error: "Photo is too large"}, 413);
    const id = crypto.randomUUID().replace(/-/g, "");
    await env.LOOKBOOK.put(`photo:${id}`, body, {metadata: {type}});
    return json({ok: true, url: `/api/photo/${id}`});
  }

  const m = path.match(/^photo\/([a-f0-9]{32})$/);
  if (m && method === "GET") {
    const {value, metadata} = await env.LOOKBOOK.getWithMetadata(`photo:${m[1]}`, {type: "arrayBuffer"});
    if (!value) return new Response("Not found", {status: 404});
    return new Response(value, {headers: {
      "content-type": metadata?.type || "image/jpeg",
      "cache-control": "public, max-age=31536000, immutable",   // a photo's address never changes
    }});
  }

  return json({error: "Not found"}, 404);
}

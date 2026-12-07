#!/usr/bin/env python3
"""Bundle the site into one Cloudflare Worker file (worker.js) that is easy to read and edit in the dashboard."""
import base64
import pathlib

here = pathlib.Path(__file__).parent
TEXT = [("/", "index.html", "text/html; charset=utf-8"),
        ("/app.js", "app.js", "text/javascript; charset=utf-8"),
        ("/styles.css", "styles.css", "text/css; charset=utf-8"),
        ("/config.js", "config.js", "text/javascript; charset=utf-8"),
        ("/manifest.webmanifest", "manifest.webmanifest", "application/manifest+json; charset=utf-8"),
        ("/sw.js", "sw.js", "text/javascript; charset=utf-8")]
IMAGES = sorted((here / "icons").glob("*.png"))


def lit(t):  # make a JS template literal
    return "`" + t.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${") + "`"


parts = ["// Bloom website. Each file of the site is one block below.",
         "// To change words or colours, edit inside the matching block, then click Deploy.",
         "// (App icons are stored as encoded images at the very bottom; leave those as they are.)", ""]
routes = []
for path, fn, typ in TEXT:
    var = fn.replace(".", "_").upper()
    routes.append(f'  "{path}": [{var}, "{typ}"],')
    parts.append(f"// ===================== {fn} =====================")
    parts.append(f"const {var} = {lit((here / fn).read_text())};\n")
routes.append('  "/index.html": [INDEX_HTML, "text/html; charset=utf-8"],')

icons = []
for img in IMAGES:
    icons.append(f'  "/icons/{img.name}": "{base64.b64encode(img.read_bytes()).decode()}",')

parts.append("const ROUTES = {\n" + "\n".join(routes) + "\n};")
parts.append('''const SECURITY = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()", "Strict-Transport-Security": "max-age=31536000" };
const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (ICONS[path]) return new Response(fromBase64(ICONS[path]), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=604800", ...SECURITY } });
    let route = ROUTES[path];
    if (!route) {
      if (/\\.[a-z0-9]+$/i.test(path)) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain", ...SECURITY } });
      route = ROUTES["/"];   // any page address opens the app
    }
    const [body, type] = route;
    const cache = type.startsWith("text/html") || path === "/sw.js" ? "no-cache" : "public, max-age=300";
    return new Response(body, { headers: { "Content-Type": type, "Cache-Control": cache, ...SECURITY } });
  },
};''')
parts.append("\n// ===================== app icons (encoded images, don't edit) =====================")
parts.append("const ICONS = {\n" + "\n".join(icons) + "\n};")
(here / "worker.js").write_text("\n".join(parts))
print("wrote worker.js")

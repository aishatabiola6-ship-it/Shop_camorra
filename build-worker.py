#!/usr/bin/env python3
"""Bundle the site into one Cloudflare Worker file (worker.js) that is easy to read and edit in the dashboard."""
import pathlib
here = pathlib.Path(__file__).parent
FILES = [("/", "index.html", "text/html; charset=utf-8"), ("/app.js", "app.js", "text/javascript; charset=utf-8"),
         ("/styles.css", "styles.css", "text/css; charset=utf-8"), ("/config.js", "config.js", "text/javascript; charset=utf-8")]
def lit(t):  # make a JS template literal
    return "`" + t.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${") + "`"
parts = ["// Bloom website. Each file of the site is one block below.",
         "// To change words or colours, edit inside the matching block, then click Deploy.", ""]
names = []
for path, fn, typ in FILES:
    var = fn.replace(".", "_").upper()
    names.append((path, var, typ))
    parts.append(f"// ===================== {fn} =====================")
    parts.append(f"const {var} = {lit((here / fn).read_text())};\n")
parts.append("const ROUTES = {\n" + "".join(f'  "{p}": [{v}, "{t}"],\n' for p, v, t in names) + '  "/index.html": [INDEX_HTML, "text/html; charset=utf-8"],\n};')
parts.append('''const SECURITY = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()", "Strict-Transport-Security": "max-age=31536000" };
export default {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    const [body, type] = ROUTES[path] || ROUTES["/"];
    const cache = type.startsWith("text/html") ? "no-cache" : "public, max-age=300";
    return new Response(body, { headers: { "Content-Type": type, "Cache-Control": cache, ...SECURITY } });
  },
};''')
(here / "worker.js").write_text("\n".join(parts))
print("wrote worker.js")

# JAMOCASUAL Lookbook

A digital fashion lookbook that works like a magazine on the phone: customers swipe from page to page through a cover, a contents page, chapter pages and looks, then a back cover. Each look shows its photo, its pieces with prices, and an **Order this look** button that opens WhatsApp with a ready-made message. There's a share button on every look.

The brand edits everything from the phone at `admin.html`. No code needed.

Everything for this site lives in this `jamocasual/` folder, so it can move to its own repository or domain as it is.

## Files

| File | What it is |
|---|---|
| `index.html` | The lookbook customers see |
| `admin.html` | The editor (password protected) |
| `lookbook.json` | Starter content, shown until the first save in the editor |
| `functions/api/[[path]].js` | Saves and loads the lookbook and photos (Cloudflare Pages Function) |
| `sw.js`, `manifest.webmanifest` | Lets it open on a weak connection and be added to the home screen |

## Editing (for the brand)

1. Open `https://<site>/admin` and enter the password.
2. Change the brand details, cover, pages, photos and prices. Use the arrows to reorder pages and **+ Add look** / **+ Add chapter** to add more.
3. Tap **Save changes**. Everyone sees the new version the next time they open the link.

Photos taken on a phone are shrunk to about 1600 px before upload, so pages stay fast. The last saved version is also kept as `lookbook:previous` in storage in case a save needs undoing.

## Hosting (Cloudflare Pages)

1. Create a Pages project with **root directory** `jamocasual` (no build command).
2. Create a KV namespace (e.g. `jamocasual-lookbook`) and bind it to the project as **`LOOKBOOK`**.
3. Add a secret **`ADMIN_PASSWORD`**: this is the editor password to give the brand.
4. Redeploy.

Preview locally with the editor working:

    npx wrangler pages dev jamocasual --kv LOOKBOOK --binding ADMIN_PASSWORD=test123

(`index.html` opened straight from the file system can't load `lookbook.json`; use the command above or any local web server.)

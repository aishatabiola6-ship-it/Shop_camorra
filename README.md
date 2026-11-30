# Bloom

A private period and ovulation tracker. Live at **https://bloom-cycle.aishatabiola6.workers.dev**

This branch (`bloom`) holds only the Bloom app. Your shop code is on the other branches and isn't affected.

## How to change words on the site (no coding needed)

1. On GitHub, open this repository and make sure the branch button (top left, above the files) says **bloom**.
2. Click the file you want:
   | To change… | Open |
   |---|---|
   | Welcome screens, sign-in text, button labels | `index.html` |
   | Love notes, self-care tips, onboarding questions | `app.js` |
   | Colours and backgrounds | `styles.css` |
3. Click the **pencil icon** (top right of the file) to edit.
4. Press **Ctrl+F** (Cmd+F on Mac) to find the words, e.g. `welcome home`.
5. Change **only the words** inside the quote marks `"like this"` or between tags `>like this<`. Leave the symbols around them alone.
6. Click **Commit changes…**, then **Commit changes** again.
7. Wait about a minute. The live site updates by itself. You can watch progress in the **Actions** tab (green tick = live, red cross = something went wrong; ask Claude to fix it).

**Example:** to change the first welcome title, open `index.html`, search for `Hey you, welcome home`, and type your new title in its place.

## One-time setup for automatic publishing

So GitHub can publish to Cloudflare for you:

1. In Cloudflare, go to **My Profile → API Tokens → Create Token**, choose the **Edit Cloudflare Workers** template, and create it. Copy the token.
2. In this GitHub repository, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `CLOUDFLARE_API_TOKEN`: the token you just copied
   - `CLOUDFLARE_ACCOUNT_ID`: `fecb1eb347a93633c3c66851c95ff3da`

Until this is done, edits are saved on GitHub but don't reach the live site. Claude can still publish them for you.

## Files

- `index.html`, `styles.css`, `app.js`: the app
- `config.js`: Supabase settings for real sign-in (see `SETUP.md`)
- `schema.sql`: database tables and privacy rules for Supabase
- `build-worker.py`: bundles the files for Cloudflare (used automatically)

# Bloom

A private period and ovulation tracker. Live at **https://bloom-cycle.aishatabiola6.workers.dev**

This branch (`bloom`) holds only the Bloom app. Your shop code is on the other branches and isn't affected.

## Screenshots

Taken with example data (a sample user called Amara), not real users.

| Splash | Welcome: home | Welcome: phases | Welcome: privacy |
|---|---|---|---|
| <img src="screenshots/01-splash.png" width="200" alt="Splash"> | <img src="screenshots/02-welcome-home.png" width="200" alt="Welcome: home"> | <img src="screenshots/03-welcome-phases.png" width="200" alt="Welcome: phases"> | <img src="screenshots/04-welcome-private.png" width="200" alt="Welcome: privacy"> |

| Create account | Sign in with password | Enter email code | Setup: password |
|---|---|---|---|
| <img src="screenshots/05-create-account.png" width="200" alt="Create account"> | <img src="screenshots/06-sign-in.png" width="200" alt="Sign in with password"> | <img src="screenshots/07-enter-code.png" width="200" alt="Enter email code"> | <img src="screenshots/08-setup-password.png" width="200" alt="Setup: password"> |

| Setup: goal | Setup: cycle | Setup: about you | Setup: conditions |
|---|---|---|---|
| <img src="screenshots/09-setup-goal.png" width="200" alt="Setup: goal"> | <img src="screenshots/10-setup-cycle.png" width="200" alt="Setup: cycle"> | <img src="screenshots/11-setup-about-you.png" width="200" alt="Setup: about you"> | <img src="screenshots/12-setup-conditions.png" width="200" alt="Setup: conditions"> |

| Setup: reminders | Setup: background | Welcome to Bloom | Today |
|---|---|---|---|
| <img src="screenshots/13-setup-reminders.png" width="200" alt="Setup: reminders"> | <img src="screenshots/14-setup-background.png" width="200" alt="Setup: background"> | <img src="screenshots/15-welcome-to-bloom.png" width="200" alt="Welcome to Bloom"> | <img src="screenshots/16-today.png" width="200" alt="Today"> |

| Chance of pregnancy | Temperature chart | Love note and phases | Calendar |
|---|---|---|---|
| <img src="screenshots/17-fertility-today.png" width="200" alt="Chance of pregnancy"> | <img src="screenshots/18-temperature-chart.png" width="200" alt="Temperature chart"> | <img src="screenshots/19-love-note-and-phases.png" width="200" alt="Love note and phases"> | <img src="screenshots/20-calendar.png" width="200" alt="Calendar"> |

| Log a day | Fertility signs | Reminders | Settings |
|---|---|---|---|
| <img src="screenshots/21-log-a-day.png" width="200" alt="Log a day"> | <img src="screenshots/22-fertility-signs.png" width="200" alt="Fertility signs"> | <img src="screenshots/23-reminders.png" width="200" alt="Reminders"> | <img src="screenshots/24-settings.png" width="200" alt="Settings"> |

| Dark mode |
|---|
| <img src="screenshots/25-today-dark.png" width="200" alt="Dark mode"> |

**Desktop**

<img src="screenshots/26-desktop.png" width="820" alt="Desktop">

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

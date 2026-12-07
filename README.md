# Bloom

A private period and ovulation tracker. Live at **https://bloomcycle.pages.dev**

This branch (`bloom`) holds only the Bloom app. Your shop code is on the other branches and isn't affected.

## Screenshots

Taken with example data (a sample user called Fateema), not real users.

| Splash | Welcome | Goal | Last period |
|---|---|---|---|
| <img src="screenshots/01-splash.png" width="200" alt="Splash"> | <img src="screenshots/02-welcome.png" width="200" alt="Welcome"> | <img src="screenshots/03-goal.png" width="200" alt="Goal"> | <img src="screenshots/04-calendar-pick.png" width="200" alt="Last period"> |

| Cycle length | Health conditions | Name | Setting things up |
|---|---|---|---|
| <img src="screenshots/05-wheels.png" width="200" alt="Cycle length"> | <img src="screenshots/06-conditions.png" width="200" alt="Health conditions"> | <img src="screenshots/07-name.png" width="200" alt="Name"> | <img src="screenshots/08-prep.png" width="200" alt="Setting things up"> |

| Keep your cycle private | Today | Daily insights | Chance of pregnancy |
|---|---|---|---|
| <img src="screenshots/09-account.png" width="200" alt="Keep your cycle private"> | <img src="screenshots/10-home.png" width="200" alt="Today"> | <img src="screenshots/11-home-insights.png" width="200" alt="Daily insights"> | <img src="screenshots/12-fertility.png" width="200" alt="Chance of pregnancy"> |

| Calendar | Log a day | Fertility signs | My cycle |
|---|---|---|---|
| <img src="screenshots/13-calendar.png" width="200" alt="Calendar"> | <img src="screenshots/14-log-day.png" width="200" alt="Log a day"> | <img src="screenshots/15-signs.png" width="200" alt="Fertility signs"> | <img src="screenshots/16-cycle.png" width="200" alt="My cycle"> |

| Settings | Dark mode |
|---|---|
| <img src="screenshots/17-settings.png" width="200" alt="Settings"> | <img src="screenshots/18-home-dark.png" width="200" alt="Dark mode"> |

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
7. Wait about a minute. The live site updates by itself.

**Example:** to change the first welcome title, open `index.html`, search for `Hey you, welcome home`, and type your new title in its place.

## Publishing

Cloudflare Pages publishes every change saved to the `bloom` branch to https://bloomcycle.pages.dev, usually within a minute. Nothing to set up. (The old address on workers.dev now forwards here.)

## Files

- `index.html`, `styles.css`, `app.js`: the app
- `config.js`: Supabase settings for real sign-in (see `SETUP.md`)
- `schema.sql`: database tables and privacy rules for Supabase
- `build-worker.py`: bundles the files for Cloudflare (used automatically)

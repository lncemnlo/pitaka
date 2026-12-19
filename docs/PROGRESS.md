# Pitaka — Progress

Last updated: 2026-12-19

## Phases

| Phase | Status | Notes |
|---|---|---|
| 1. Requirements & planning | Approved | `docs/SPEC.md` |
| 2. Architecture | Not started | |
| 3. UI/UX design | Direction chosen, design system written | `docs/DESIGN.md` (Hatinggabi) |
| 4. Development | In progress | M0–M3 done, M4 nearly done |
| 5. Testing & QA | Not started | |
| 6. Security review | Not started | |
| 7. Documentation | Not started | |
| 8. Portfolio presentation | Not started | |

## Milestones

| # | Milestone | Status | Done on | Notes |
|---|---|---|---|---|
| M0 | Setup | Done | 2026-11-30 | Expo SDK 58 app shell, tabs + Quick add placeholder, design tokens, ESLint/Prettier/Jest, CI workflow. 34 tests pass; expo-doctor 20/20; checked in browser at 375×812. Not yet run on a physical phone. |
| M1 | Data layer, wallets, categories | Done | 2026-11-30 | SQLite + Drizzle with a migration that enforces money rules via CHECK constraints; money utilities; wallet and category repositories with validation and archive/delete rules; computed balances; first-run seed; Home balance header with hide toggle and wallet card carousel; wallet and category list/add/edit screens. 107 tests pass. Checked in browser at 375×812: seed, add/edit/archive/restore/delete wallet, last-wallet rules, hide amounts, add/duplicate/hide category, income tab. Not yet run on a physical phone. |
| M2 | Transactions | Done | 2026-11-30 | Quick add (keypad, expense/income/transfer, most-used categories first, wallet picker, day stepper, note) for adding and editing; transaction repository with cross-table rules; Activity screen with month switcher, spent/income totals, search, wallet and category filters, list grouped by day with daily net; delete with Undo toast; Home "Recent" list. 146 tests pass. Checked in browser at 375×812: empty-amount error, expense, income, transfer (missing destination caught), balances and total, edit, delete + undo, search, wallet filter. Not yet run on a physical phone. |
| M3 | Budgets and summary | Done | 2026-12-01 | Budgets table (one monthly budget per expense category, repeating every month); Budgets tab with month switcher, total left, per-category progress bars (mint → amber at 80% → red at 100%, always with "₱X left" / "Over by ₱X" text) and the categories without a budget; set/edit/remove budget screen; 80% and 100% alerts after saving an expense, once per category per month; Home "Spent this month" card against the budget; Monthly summary (income vs spending, spending per day, spending per category). 162 tests pass. Checked in browser at 375×812: empty budget error, set/edit/remove budget, 80% and 100% alerts and their View button, over-budget text, previous month, summary charts. Not yet run on a physical phone. |
| M4 | Bills, lock, export | In progress | | Done: bills (list, add/edit, due days with short months using the last day, notice period, mark as paid creating the expense) and the reminder planner that works out which phone reminders to schedule; "Bills due" card on Home; CSV export with date ranges through the share sheet (download on web); app lock with fingerprint, face or device PIN on launch and after 60 seconds away, covering the open screen so it keeps its state; demo mode with a separate sample database and a "Sample data" banner; theme setting (dark, light or match phone) saved across launches. Fixed: the web app stayed blank on a cold start. 455 tests pass. Checked in browser: export screen, bills, Home card, theme saved across reloads. Bill reminders (2026-12-10): scheduled as phone notifications with expo-notifications and kept in sync on start, after bill or wallet changes and on return to the app; cleared in demo mode; permission asked only from a "Turn on reminders" card on Bills, with a link to the phone's settings if it was refused for good; tapping a reminder opens Bills; nothing on web. 473 tests pass. Still to do: check lock, export and reminders on a physical phone (needs a development build). |
| M5 | v1 release | In progress | | Accessibility pass (2026-12-13): hints, placeholders and inactive tabs now reach 4.5:1 contrast; chips, text fields and "See all" links have 48 dp touch targets; 4 new tests (483 in all). Checked by measuring the main screens in the browser, dark theme. Release prep (2026-12-19): wallet icon (adaptive, themed, notification) and splash, EAS profiles for an APK and a Play bundle, unused permissions removed, build guide and phone checklist in `docs/BUILD.md`. The native project generates and the production bundle builds. First APK built on EAS and installed on a physical phone (2026-12-19). Backup and restore (2026-12-19): one JSON file with every record, shared through the share sheet; restore shows what the file holds, then replaces everything in one database transaction. 28 new tests (563); checked in the browser with a good and a damaged file. Still to do: the checklist in `docs/BUILD.md`, and backup and restore on the phone. |
| M6 | Backend foundation | Done | 2026-12-19 | API skeleton (2026-12-12): FastAPI + SQLAlchemy on PostgreSQL 17 in `api/`, `/health` and `/health/ready` (503 when the database is down), one error shape for every endpoint, 4 tests against a real database, CI. Accounts (2026-12-12): `users` table (Alembic), `/auth/register`, `/auth/login` with Argon2 and 15-minute access tokens, `GET /me`; 14 new tests (18 in all). Sessions (2026-12-12): `/auth/refresh` rotates a single-use refresh token, `/auth/logout` ends one device's login; 8 new tests (26 in all). Rate limits (2026-12-13): 5 sign-in tries per account and address and 50 per address in 15 minutes, 10 new accounts per address an hour; answers 429 with `Retry-After`; 10 new tests (36 in all), including 12 simultaneous tries. Delete account (2026-12-13): `DELETE /me` asks for the password again and removes the account with everything stored for it; 7 new tests (43 in all). Docker (2026-12-19): an image that runs as a normal user and a compose file with PostgreSQL that migrates on start. CI builds it, then registers, signs in and pulls through the running container. |
| M7 | Sync | In progress | | Server (2026-12-19): the five synced tables with the same money rules as the phone, `GET /sync/pull` in pages and `POST /sync/push` in all-or-nothing batches; 43 new tests (86 in all), including 8 simultaneous pushes and one account reusing another's ids. Phone (2026-12-19): sign in, create account and sign out; the refresh token in Android's secure storage; sync on start, after changes, on return to the app and again after being offline; the later edit wins; same-name categories, double budgets and unused starter wallets are merged. Hidden unless the app is built with `EXPO_PUBLIC_API_URL`. Delete account asks for the password, clears the server and keeps the phone's data. 52 new app tests (535); the 19 sync tests also run against the real API and PostgreSQL in CI. Checked in the browser against a local API. Still to do: a check on two physical phones, and hosting the API (M9). |
| M8 | Receipt scanning | Pending | | |
| M9 | v2 release | Pending | | |

## Decisions log

- 2026-11-30 — Chose Pitaka (personal finance mobile app) as the main portfolio project, replacing Paupahan, Deskmate, Citewise, CargoLens and Resibo.
- 2026-11-30 — Two-stage build: offline v1 first, then FastAPI + Postgres v2.
- 2026-11-30 — Money stored as integer centavos; balances computed, not stored.
- 2026-11-30 — Visual direction: "Hatinggabi" (dark mode first, single mint accent, Inter with tabular figures). Picked from 5 options (Bangko, Kuwaderno, Hatinggabi, Jeepney, Sobre). Light theme kept with the same tokens.
- 2026-11-30 — Expenses shown in neutral text, not red; red reserved for over-budget and errors.
- 2026-12-04 — Demo mode uses a separate database file, so turning it off can't touch the real data. The demo flag, app lock switch and theme live in expo-sqlite's key-value store, outside both databases.
- 2026-12-05 — App lock covers the app instead of replacing it, so a half-filled form survives a re-lock.
- 2026-12-10 — Reminders use approximate delivery, not exact alarms: a 9 AM bill reminder doesn't need to be to the minute, and Android 14 denies exact alarms by default. The whole set of `bill:` notifications is replaced on each sync rather than diffed, since it is at most 60.
- 2026-12-06 — Settings read before the database opens use the async key-value call at startup: on web the sync call fails until SQLite's worker has loaded.

- 2026-11-30 — Repo layout: one repo `pitaka/` with `mobile/` (Expo) now and `api/` (FastAPI) in v2.
- 2026-11-30 — Icons: `@expo/vector-icons` (Ionicons). Tab bar uses JS `Tabs` (not native tabs) so the centre "+" button can be custom.
- 2026-11-30 — Light theme `textMuted` darkened to `#7A8480` after the contrast test showed `#8C9692` was below 3:1.
- 2026-11-30 — "Transactions" tab label shortened to "Activity" (didn't fit at 375 dp); tab bar height 68.
- 2026-11-30 — Drizzle stable (0.45) rather than the 1.0 release candidate.
- 2026-11-30 — Dropped react-hook-form: validation lives once, in the repositories (Zod), and forms show its per-field messages.
- 2026-11-30 — Screens refresh through a small change feed emitted by repository writes, instead of SQLite change listeners, so it behaves the same on Android, web and in tests.
- 2026-11-30 — Database opened asynchronously once at startup (required on web); web output set to "server" so the dev server sends the COOP/COEP headers expo-sqlite needs in the browser.
- 2026-11-30 — Tests run the real migration on sql.js (in-memory SQLite) so constraints are tested, not mocked.
- 2026-11-30 — M2: dates are a day stepper (‹ Today ›) instead of a calendar picker, to avoid a native date-picker dependency; most entries are today or yesterday. Future dates aren't offered.
- 2026-11-30 — M2: delete happens from the edit screen with a 5-second Undo, instead of swipe-to-delete. Swipe can be added later with react-native-gesture-handler.
- 2026-11-30 — M2: a transaction keeps working if its wallet or category is archived later; new transactions can only use active ones.
- 2026-11-30 — Added `.gitattributes` (LF everywhere) after Windows checkouts broke the Prettier check.
- 2026-12-01 — Code is pushed to GitHub (lncemnlo/pitaka) about once a day, each push a tested, working step.
- 2026-12-01 — M3: charts are drawn with plain Views instead of a chart library. Bars are all the summary needs; there's no native dependency, it works in Expo Go and on web, and each chart has a text summary for screen readers.
- 2026-12-01 — M3: budget alerts are in-app messages for now. FR-09's phone notifications come with bill reminders in M4, which needs expo-notifications anyway. Alerts already shown are remembered per category per month, so each fires once.
- 2026-12-01 — M3: a budget has one amount that applies to every month; changing it also changes how past months look. Budget history isn't kept.
- 2026-12-01 — Pushed screens' back button was announced as "(tabs), back"; the tab group now has the title "Pitaka".

- 2026-12-12 — A refresh token used twice ends that whole login, since it may have been copied. The cost: if the phone loses the reply to a refresh, the user signs in again. Data on the phone isn't affected.
- 2026-12-12 — Registering with a taken email says so. That reveals the email has an account, but the alternative needs email delivery, which v2 doesn't have.
- 2026-12-13 — Sign-in tries are counted per account and address together, so a stranger can't lock the owner out. The cost: someone with many addresses gets 5 tries from each. Tries are kept in PostgreSQL (hashed, no emails), so the limit holds across restarts without adding Redis.
- 2026-12-19 — A push only works from the account's newest revision; otherwise the API answers 409 and the phone pulls first. The phone settles conflicts, where both versions are known, so the server never drops an edit silently. The cost: one extra round trip when two devices are used at once.
- 2026-12-19 — Revisions are counted per account in the `users` row, not by one database sequence. With a sequence, a slow push can commit a lower number after a pull has passed it, and that change would never reach the other device.
- 2026-12-19 — The server's record key is account + id, so a record id used by another account is just a different row and can't be read, changed or detected.
- 2026-12-19 — The phone finds unsent changes by comparing each record's `updated_at` with a local `synced_rows` table, instead of keeping a queue of edits. No repository had to change, nothing can be forgotten, and an edit made during an upload still counts as unsent.
- 2026-12-19 — A wallet deleted on one phone comes back if another phone was still adding to it. Otherwise that money would vanish from the balances.
- 2026-12-19 — Signing in to a different account doesn't upload the phone's data until the user agrees, so two people's money never mixes by accident.
- 2026-12-19 — Android's automatic Google backup is off (`allowBackup: false`). The About screen promises that data stays on the phone, and backup would quietly copy the database to Google Drive. The cost: a new phone starts empty unless the user signs in or restores a backup.
- 2026-12-19 — Restoring a backup replaces the phone's data instead of merging it, so the result is always exactly the file. On a phone that syncs, the next sync compares every record again, and later changes from the account win over the older backup.
- 2026-12-19 — Backups aren't encrypted. A forgotten password would make the only copy useless; the screen says anyone with the file can read it.

## Known issues / limitations

- Sync trusts each phone's clock to decide which edit is later. A phone with a wrong clock can win or lose a conflict it shouldn't.
- There is no password reset: that needs email delivery.
- Bills, app lock and export arrive in M4; budget alerts are in-app only until then.
- The transactions list renders a whole month at once (no virtualisation). Fine for personal use; revisit if a month gets into the thousands of entries.
- Web preview only: data is kept in the browser. On 2026-11-30 it seemed lost after a dev server restart; on 2026-12-01 it survived one. Android stores it on the device; web isn't a release target.
- Web preview only: after many code edits the dev server can return HTTP 500 ("unknown module") until restarted.
- No license chosen yet (the Expo template's license was removed because it named Expo as the copyright holder).
- Installed on a physical Android phone, but the checklist in `docs/BUILD.md` hasn't been worked through yet.

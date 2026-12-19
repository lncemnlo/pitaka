# Pitaka — Project Specification

> Status: **Draft for approval** · Version 0.1 · 2026-11-30
> Owner: Lance Manalo · Phase 1 (Requirements & Planning)

---

## 1. Overview

**Pitaka** ("wallet" in Filipino) is a personal finance app for Android. It lets a person log spending in seconds, track money across cash, GCash, Maya and bank accounts, stay within monthly budgets, get reminders for bills, and scan receipts with AI. It works fully offline, with optional cloud backup.

It is built in two stages:

- **v1 — Offline app.** Everything runs on the phone. Usable daily after about 2.5 weeks.
- **v2 — Full stack.** A FastAPI + PostgreSQL backend adds an account, cloud backup and sync, and AI receipt scanning.

## 2. Problem statement

Many people in the Philippines spread their money across cash, e-wallets and a bank account. They don't know where it went at the end of the month, because:

- logging expenses in a spreadsheet or notes app is slow, so they stop doing it;
- balances are split across apps, with no single total;
- bills (rent, internet, phone plan) are remembered only when they're overdue;
- receipts get lost before anything is written down.

Existing budget apps are often subscription-based, cluttered or built around foreign banks.

## 3. Target users

| User | Need |
|---|---|
| **Primary: me (the developer)** | A fast daily logger for my own cash, GCash and bank spending. The app is dogfooded from v1 on. |
| Young professionals and freelancers in the PH | Simple tracking across several wallets without linking bank accounts |
| Recruiters and reviewers (portfolio) | Install the APK or watch a demo, and see realistic sample data |

## 4. User stories

**Logging**
- US-01 As a user, I can log an expense in under 5 seconds (amount → category → save), so I actually keep doing it.
- US-02 As a user, I can log income (salary, freelance payment).
- US-03 As a user, I can record a transfer between my wallets (e.g. cash-in to GCash) without it counting as spending.
- US-04 As a user, I can edit or delete a transaction I got wrong.
- US-05 As a user, I can add a note and change the date of a transaction.

**Wallets and categories**
- US-06 As a user, I can create wallets (Cash, GCash, Maya, BPI…) with a starting balance, and see each balance plus a total. I can start from a preset (a Philippine e-wallet, bank or credit card, names only, no logos) and still edit every field. A preset gives the card a brand-inspired gradient (colours only, no logos or copied artwork); bank and credit cards also show a drawn chip, an optional "•••• 1234" (last 4 digits only, never the full number) and an optional network name as plain text. A credit card is a wallet whose balance is money owed: I enter what I owe, optionally a credit limit, and see "Owed" and "Available". Payments are transfers into the card, and the total counts cards as negative.
- US-07 As a user, I get sensible default categories and can add, rename or hide my own.

**Budgets and insight**
- US-08 As a user, I can set a monthly budget per category and see how much is left.
- US-09 As a user, I get a notification when I reach 80% and 100% of a budget.
- US-10 As a user, I can see where my money went this month (by category, and over time).
- US-11 As a user, I can search and filter my transactions (by date range, wallet, category, text).

**Bills**
- US-12 As a user, I can add recurring monthly bills and get a reminder before each is due.
- US-13 As a user, I can mark a bill as paid, which records the transaction for me.

**Privacy and data**
- US-14 As a user, I can lock the app with my fingerprint or phone PIN.
- US-15 As a user, I can export my transactions to CSV.
- US-16 As a user, the app works with no internet connection.

**v2**
- US-17 As a user, I can create an account and back up my data to the cloud.
- US-18 As a user, my data is restored when I sign in on a new phone.
- US-19 As a user, I can take a photo of a receipt and have the amount, date and store filled in for me to confirm.
- US-20 As a user, I can delete my account and all my data from the server.

## 5. Scope

### 5.1 Core features (must have)

| # | Feature | Stage |
|---|---|---|
| F1 | Wallets: create, edit, archive; balances derived from transactions | v1 |
| F2 | Categories: defaults plus custom, expense or income | v1 |
| F3 | Transactions: expense, income, transfer; add, edit, delete | v1 |
| F4 | Quick-add screen (keypad first, last-used wallet preselected) | v1 |
| F5 | Transaction list with search and filters | v1 |
| F6 | Monthly budgets per category with progress and 80%/100% alerts | v1 |
| F7 | Monthly summary: spending by category, daily trend, income vs expense | v1 |
| F8 | Recurring bills with local reminders and "mark as paid" | v1 |
| F9 | App lock (biometric or device PIN) | v1 |
| F10 | CSV export via the share sheet | v1 |
| F11 | Demo mode: loads one sample month, clearly labelled as sample data | v1 |
| F15 | Backup to a file and restore from it (added 2026-12-19) | v1 |
| F12 | Account: register, login, logout, delete account | v2 |
| F13 | Cloud backup and two-way sync across devices | v2 |
| F14 | AI receipt scanning with user confirmation | v2 |

### 5.2 Optional (only if time allows, after v2)

- Savings goals ("Laptop fund: ₱12,000 of ₱40,000")
- Home-screen widget for quick add
- Split a receipt across several categories
- Dark mode schedule / more themes

### 5.3 Out of scope (deliberately)

- **Automatic GCash, Maya or bank syncing.** They offer no public API for personal apps.
- iOS release (needs a paid Apple developer account; the code stays cross-platform).
- Multiple currencies (PHP only).
- Shared or family budgets, investments, loans and debts.
- Web version of the app.

## 6. Functional requirements

**Money and transactions**
- FR-01 Amounts are stored as **integer centavos** (₱125.50 → `12550`). Never floating point.
- FR-02 Amount must be greater than 0 and at most ₱10,000,000.
- FR-03 An expense or income needs exactly one wallet and one category of the matching kind.
- FR-04 A transfer needs a source and a different destination wallet, and no category. Transfers never appear in spending totals.
- FR-05 A wallet's balance = opening balance + income − expenses ± transfers. It is **computed, never stored**, so it can't drift.
- FR-06 Deleting a transaction is a soft delete (`deleted_at`). It is hidden immediately and removed from totals. (Needed for sync in v2.)
- FR-07 A wallet or category that has transactions can be archived, not deleted.

**Budgets and bills**
- FR-08 A budget is a monthly amount per expense category. It applies to every month until changed.
- FR-09 Budget alerts fire once per category per month at 80% and once at 100%.
- FR-10 A bill has a name, amount, wallet, category, due day (1–31; short months use the last day) and days of advance notice (0–7).
- FR-11 "Mark as paid" creates an expense with the bill's details (editable before saving) and marks that month as paid.

**Export, lock, demo**
- FR-12 CSV export takes a date range and includes date, type, amount, wallet, category and note.
- FR-13 With app lock on, the app asks for authentication on launch and after 60 seconds in the background.
- FR-14 Demo mode writes sample data to a separate database. Turning it off restores the real data untouched.
- FR-21 A backup file holds every record. Restoring shows what the file contains, asks first, then replaces all records or, if any is invalid, changes nothing.

**v2: account, sync, receipts**
- FR-15 Register with email and password (min 10 characters). Login returns a short-lived access token and a refresh token.
- FR-16 Sync is **offline-first**: the phone's database is the working copy. Changes queue locally and sync when online. Conflicts resolve by last-write-wins per record using `updated_at`. This is acceptable for one person on one or two devices.
- FR-17 Receipt scan: the user takes or picks a photo. The server returns amount, date, merchant and a suggested category, each with a confidence level. **Nothing is saved until the user confirms.**
- FR-18 Receipt images are processed and discarded. They are not stored on the server.
- FR-19 Receipt scans are limited per user per day (default 30) to control API cost.
- FR-20 Deleting the account removes all of the user's server data.

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Speed | App opens to the home screen in under 2 s on a mid-range Android. Quick add takes at most 3 taps after entering the amount. |
| Offline | All v1 features work with no network. v2 sync retries silently. |
| Reliability | No data loss on app kill or crash; every write is a database transaction. |
| Data integrity | Database constraints enforce FR-01 to FR-04, not just the UI. |
| Usability | One-handed use: primary actions in the bottom half of the screen; large touch targets (≥ 48 dp). |
| Accessibility | Screen-reader labels on all controls; colour is never the only signal (e.g. over-budget also shows text). |
| Maintainability | TypeScript strict mode; business rules in pure functions, separate from screens; lint and format in CI. |
| Testing | Unit tests for money, balance, budget and recurrence logic; component tests for key screens; API tests for every endpoint. |
| Cost | Runs on free tiers. AI scan cost is capped by FR-19. |

## 8. Technology stack

| Layer | Choice | Why |
|---|---|---|
| Mobile app | **React Native + Expo (SDK latest) + TypeScript** | Builds on my React knowledge; Expo makes APK builds and native APIs simple. |
| Navigation | Expo Router | File-based routing, the Expo default |
| Local database | **SQLite (expo-sqlite) + Drizzle ORM** | Relational data with typed schema and migrations on the phone |
| Forms and validation | React Hook Form + Zod | Same Zod schemas validate forms and import data |
| Charts | Plain React Native Views (decided in M3: simple bars, no chart library needed) | |
| Native features | expo-notifications, expo-local-authentication, expo-camera / image-picker, expo-sharing, expo-secure-store | |
| Backend (v2) | **Python FastAPI** + SQLAlchemy 2 + Alembic + Pydantic | Matches the most common junior stack in my job research (Proseso, Torero) |
| Server database (v2) | **PostgreSQL** | |
| AI (v2) | **Claude API** (vision model, structured JSON output) | Reads receipt photos; model chosen at M8 on cost and accuracy |
| Auth (v2) | Argon2 password hashing, JWT access token + rotating refresh token | |
| Testing | Jest + React Native Testing Library (app), pytest + httpx (API) | Maestro for on-device end-to-end flows if time allows |
| Tooling | Git + GitHub, ESLint + Prettier, Ruff, Docker Compose (local Postgres), GitHub Actions CI | |
| Deployment | APK via EAS Build (GitHub Releases); API on Railway or Google Cloud Run; Postgres on Neon or Supabase free tier | |

## 9. Data model

All IDs are UUIDs generated on the phone, so records can be created offline and synced later. Every syncable table has `created_at`, `updated_at` and `deleted_at`.

```
wallets       id, name, type (cash|ewallet|bank|other|credit), color, icon,
              opening_balance_centavos (negative = owed, credit cards only),
              credit_limit_centavos (credit cards only, optional), archived, sort_order,
              preset_id (optional), card_network (visa|mastercard|jcb|amex, bank/credit only),
              last4 (4 digits, bank/credit only); color may be 'brand' when preset_id is set

categories    id, name, kind (expense|income), icon, color,
              is_default, archived, sort_order

transactions  id, type (expense|income|transfer), amount_centavos,
              wallet_id → wallets, to_wallet_id → wallets (transfer only),
              category_id → categories (null for transfer),
              note, occurred_at, source (manual|bill|receipt_scan), bill_id

budgets       id, category_id → categories (unique), amount_centavos

bills         id, name, amount_centavos, wallet_id, category_id,
              due_day (1–31), remind_days_before (0–7),
              last_paid_month ('YYYY-MM'), active

settings      key, value   (app lock, last used wallet, demo mode…; local only)
```

**Indexes:** `transactions(occurred_at)`, `transactions(wallet_id)`, `transactions(category_id)`, `transactions(updated_at)` (for sync).

**v2 server:** the same tables plus `user_id` on every row, a `users` table, a `refresh_tokens` table, and a revision counter per account (`users.sync_rev`) used as the sync cursor. Each row carries the revision it was last saved at.

## 10. API (v2)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account |
| POST | `/auth/login` | Returns access + refresh token |
| POST | `/auth/refresh` | Rotate refresh token |
| POST | `/auth/logout` | Revoke refresh token |
| DELETE | `/me` | Delete account and all data |
| GET | `/sync/pull?since={rev}` | Changes since the last sync cursor |
| POST | `/sync/push` | Upload local changes (batch) |
| POST | `/receipts/scan` | Upload a receipt photo, get suggested fields |
| GET | `/health` | Health check |

Every endpoint except register, login, refresh and health requires a valid access token. Every query is scoped by `user_id`. OpenAPI docs are generated automatically by FastAPI.

## 11. Security and privacy

- Passwords hashed with Argon2; never logged.
- Tokens stored in `expo-secure-store` (Android Keystore), never in plain storage.
- Short-lived access tokens (15 min); refresh tokens rotate and can be revoked.
- Login and register are rate-limited per IP and per account; receipt scans per user per day.
- Every server query filters by the authenticated user; tests prove one user can't read another's data.
- Pydantic validates all input on the server, and Zod validates it on the phone. SQLAlchemy parameterised queries prevent SQL injection.
- HTTPS only in production. CORS doesn't apply (mobile client), but the API rejects unknown origins for browser requests.
- Secrets (database URL, JWT secret, Claude API key) live in environment variables. A `.env.example` is committed; real `.env` files never are.
- **The Claude API key never ships in the app.** Only the server calls the AI.
- Receipt images aren't stored. The privacy notes in the README explain what goes to the AI provider.
- App lock protects data on a shared or lost phone.

## 12. UI/UX direction

Full design system in Phase 3. Direction for now:

- **Feel:** calm and trustworthy, like a good bank app but friendlier. Not a crypto dashboard.
- **Palette:** neutral base, one deep accent colour, and green/red used only for income/expense meaning. Light and dark modes.
- **Typography:** one clean sans-serif; **tabular figures** for all amounts so columns line up.
- **Navigation:** bottom tabs: **Home · Transactions · [ + ] · Budgets · More**. The centre button opens quick add.
- **Home:** total balance, wallet cards, this month's spending vs budget, upcoming bills, recent transactions.
- **Quick add:** large keypad first, then category chips, with the wallet preselected. Save is in thumb reach.
- **States:** every list has an empty state that tells you what to do, a loading skeleton and a clear error state.
- **Feedback:** toasts for saves and undo for deletes.

## 13. Milestones

| # | Milestone | Main output | Est. |
|---|---|---|---|
| M0 | Setup | Environment check, repo, Expo app scaffold, lint, tests, CI | 1–2 d |
| M1 | Data layer, wallets, categories | SQLite schema and migrations, money utilities with tests, wallet and category screens | 2–3 d |
| M2 | Transactions | Quick add, list, search and filters, edit, delete with undo, transfers | 3 d |
| M3 | Budgets and summary | Budgets with progress and alerts, monthly charts | 2–3 d |
| M4 | Bills, lock, export | Bill reminders and mark-as-paid, app lock, CSV export, demo mode | 2–3 d |
| M5 | **v1 release** | Polish, APK on my phone, daily use starts, bug list | 1–2 d |
| M6 | Backend foundation | FastAPI, Postgres, Docker, auth, API tests | 3 d |
| M7 | Sync | Push and pull, conflict handling, sign-in on the app | 3–4 d |
| M8 | Receipt scanning | Camera flow, AI endpoint, confirm screen, rate limit | 2–3 d |
| M9 | **v2 release** | Deploy API, signed APK, README, screenshots, demo video, case study | 2–3 d |

**Total: about 4–5 weeks** part-time, with v1 usable after about 2.5 weeks. Each milestone ends with tests passing, a commit, and an update to `PROGRESS.md`.

## 14. Definition of done (project)

- All core features F1–F15 implemented and tested.
- I have used v1 daily for at least one week and fixed what I found.
- Unit, component and API tests pass in CI.
- APK installs on a clean Android phone; API deployed and reachable.
- README with setup, environment variables, architecture, API docs, screenshots and a demo video.
- Case study written, with known limitations stated honestly.

## 15. Assumptions to confirm

- Android only for releases (code stays cross-platform).
- PHP is the only currency.
- Free tiers are enough for the backend and database.
- Claude API usage for receipt scanning will be small (personal use plus demos).

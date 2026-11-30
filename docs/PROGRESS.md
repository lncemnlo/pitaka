# Pitaka — Progress

Last updated: 2026-11-30

## Phases

| Phase | Status | Notes |
|---|---|---|
| 1. Requirements & planning | Approved | `docs/SPEC.md` |
| 2. Architecture | Not started | |
| 3. UI/UX design | Direction chosen, design system written | `docs/DESIGN.md` (Hatinggabi) |
| 4. Development | In progress | M0, M1 done |
| 5. Testing & QA | Not started | |
| 6. Security review | Not started | |
| 7. Documentation | Not started | |
| 8. Portfolio presentation | Not started | |

## Milestones

| # | Milestone | Status | Done on | Notes |
|---|---|---|---|---|
| M0 | Setup | Done | 2026-11-30 | Expo SDK 58 app shell, tabs + Quick add placeholder, design tokens, ESLint/Prettier/Jest, CI workflow. 34 tests pass; expo-doctor 20/20; checked in browser at 375×812. Not yet run on a physical phone. |
| M1 | Data layer, wallets, categories | Done | 2026-11-30 | SQLite + Drizzle with a migration that enforces money rules via CHECK constraints; money utilities; wallet and category repositories with validation and archive/delete rules; computed balances; first-run seed; Home balance header with hide toggle and wallet card carousel; wallet and category list/add/edit screens. 107 tests pass. Checked in browser at 375×812: seed, add/edit/archive/restore/delete wallet, last-wallet rules, hide amounts, add/duplicate/hide category, income tab. Not yet run on a physical phone. |
| M2 | Transactions | Pending | | |
| M3 | Budgets and summary | Pending | | |
| M4 | Bills, lock, export | Pending | | |
| M5 | v1 release | Pending | | |
| M6 | Backend foundation | Pending | | |
| M7 | Sync | Pending | | |
| M8 | Receipt scanning | Pending | | |
| M9 | v2 release | Pending | | |

## Decisions log

- 2026-11-30 — Chose Pitaka (personal finance mobile app) as the main portfolio project, replacing Paupahan, Deskmate, Citewise, CargoLens and Resibo.
- 2026-11-30 — Two-stage build: offline v1 first, then FastAPI + Postgres v2.
- 2026-11-30 — Money stored as integer centavos; balances computed, not stored.
- 2026-11-30 — Visual direction: "Hatinggabi" (dark mode first, single mint accent, Inter with tabular figures). Picked from 5 options (Bangko, Kuwaderno, Hatinggabi, Jeepney, Sobre). Light theme kept with the same tokens.
- 2026-11-30 — Expenses shown in neutral text, not red; red reserved for over-budget and errors.

- 2026-11-30 — Repo layout: one repo `pitaka/` with `mobile/` (Expo) now and `api/` (FastAPI) in v2.
- 2026-11-30 — Icons: `@expo/vector-icons` (Ionicons). Tab bar uses JS `Tabs` (not native tabs) so the centre "+" button can be custom.
- 2026-11-30 — Light theme `textMuted` darkened to `#7A8480` after the contrast test showed `#8C9692` was below 3:1.
- 2026-11-30 — "Transactions" tab label shortened to "Activity" (didn't fit at 375 dp); tab bar height 68.
- 2026-11-30 — Drizzle stable (0.45) rather than the 1.0 release candidate.
- 2026-11-30 — Dropped react-hook-form: validation lives once, in the repositories (Zod), and forms show its per-field messages.
- 2026-11-30 — Screens refresh through a small change feed emitted by repository writes, instead of SQLite change listeners, so it behaves the same on Android, web and in tests.
- 2026-11-30 — Database opened asynchronously once at startup (required on web); web output set to "server" so the dev server sends the COOP/COEP headers expo-sqlite needs in the browser.
- 2026-11-30 — Tests run the real migration on sql.js (in-memory SQLite) so constraints are tested, not mocked.

## Known issues / limitations

- Transactions, budgets and bills screens are placeholders until M2–M4; each says which milestone fills it.
- Web preview only: data doesn't survive a dev server restart. Android stores it on the device. Web isn't a release target.
- Web preview only: after many code edits the dev server can return HTTP 500 ("unknown module") until restarted.
- No license chosen yet (the Expo template's license was removed because it named Expo as the copyright holder).
- Not yet tested on a physical Android phone (only in the browser preview).

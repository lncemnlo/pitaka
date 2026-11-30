# Pitaka — Progress

Last updated: 2026-11-30

## Phases

| Phase | Status | Notes |
|---|---|---|
| 1. Requirements & planning | Approved | `docs/SPEC.md` |
| 2. Architecture | Not started | |
| 3. UI/UX design | Direction chosen, design system written | `docs/DESIGN.md` (Hatinggabi) |
| 4. Development | In progress | M0 done |
| 5. Testing & QA | Not started | |
| 6. Security review | Not started | |
| 7. Documentation | Not started | |
| 8. Portfolio presentation | Not started | |

## Milestones

| # | Milestone | Status | Done on | Notes |
|---|---|---|---|---|
| M0 | Setup | Done | 2026-11-30 | Expo SDK 58 app shell, tabs + Quick add placeholder, design tokens, ESLint/Prettier/Jest, CI workflow. 34 tests pass; expo-doctor 20/20; checked in browser at 375×812. Not yet run on a physical phone. |
| M1 | Data layer, wallets, categories | In progress (branch `m1-wallets-categories`) | | SQLite + Drizzle schema/migration with CHECK constraints, money utils, wallet/category repos, seed, Home balance + wallet card carousel, wallet/category screens. 107 tests pass. Verified in browser: seed, add wallet, validation, balance update. **Left:** clear field errors on edit, swatch row wraps at 375 px, test category screens and wallet edit/archive/delete in browser, run on phone. |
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

## Known issues / limitations

- Screens are placeholders until M1–M4; each says which milestone fills it.
- No license chosen yet (the Expo template's license was removed because it named Expo as the copyright holder).
- Not yet tested on a physical Android phone (only in the browser preview).

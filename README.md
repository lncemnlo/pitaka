# Pitaka

A personal finance app for Android: log spending in seconds, track cash, GCash, Maya and bank balances in one place, stay within monthly budgets, and get reminded about bills. Works offline.

> **Status: in development.** Milestones M0 (setup), M1 (wallets and categories), M2 (transactions) and M3 (budgets and summary) are done. See [docs/PROGRESS.md](docs/PROGRESS.md) for details. Nothing under "Planned" works yet.

## What works now

- **Quick add:** log an expense, income or transfer with a number pad, your most-used categories first, and the wallet you used last already picked. Edit or delete later, with Undo.
- **Activity:** browse by month with spent and income totals, search notes, categories and wallets, filter by wallet or category, grouped by day.
- **Wallets:** add, edit, archive, restore and delete cash, e-wallet and bank wallets, each shown as a bank-card style card with its own colour. Balances are computed from transactions, never stored.
- **Budgets:** a monthly limit per expense category, with progress bars that turn amber at 80% and red at 100% (and always say "₱X left" or "Over by ₱X"). You get an alert the first time a budget reaches 80% and 100% each month.
- **Monthly summary:** income vs spending, spending per day, and spending per category, drawn without a chart library.
- **Home:** total balance with a hide-amounts button, a swipeable wallet card carousel, this month's spending against your budget, and your five most recent transactions.
- **Categories:** 17 starter categories for expenses and income; add your own, rename, change icon, or hide them.
- **Local database:** SQLite with migrations. Money is stored as integer centavos, and the database itself rejects invalid amounts and transactions.
- **Quality:** 162 automated tests (money parsing, keypad input, dates, database constraints, repositories, budget alerts, components), WCAG contrast checks for every colour pair, ESLint, Prettier, and GitHub Actions CI.

## Planned

Bill reminders and phone notifications, app lock and CSV export (M4); then account, cloud sync and AI receipt scanning with a FastAPI + PostgreSQL backend (v2). Full plan: [docs/SPEC.md](docs/SPEC.md).

## Project structure

```
pitaka/
├── docs/          Spec, design system, progress log
├── mobile/        Expo app (React Native + TypeScript)
│   └── src/
│       ├── app/         Screens (Expo Router: every file is a route)
│       ├── components/  Shared UI components
│       └── theme/       Design tokens, theme context, contrast helpers
└── api/           FastAPI backend (v2, not started)
```

## Run it locally

Requirements: Node.js 22+ and npm. To run on a phone, install **Expo Go** from the Play Store.

```bash
cd mobile
npm install
npm start          # then scan the QR code with Expo Go
npm run web        # or open it in a browser
```

## Checks

```bash
cd mobile
npm run check      # typecheck + lint + format check + tests (same as CI)
npm test           # tests only
```

## Docs

- [Specification](docs/SPEC.md)
- [Design system](docs/DESIGN.md)
- [Progress and decisions](docs/PROGRESS.md)

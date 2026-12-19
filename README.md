# Pitaka

A personal finance app for Android: log spending in seconds, track cash, GCash, Maya and bank balances in one place, stay within monthly budgets, and get reminded about bills. Works offline.

> **Status: in development.** All v1 features work (milestones M0–M4). The app is installed on a physical phone; a checklist and a week of daily use come before the v1 release (M5). See [docs/PROGRESS.md](docs/PROGRESS.md) for details. Nothing under "Planned" works yet.

## What works now

- **Quick add:** log an expense, income or transfer with a number pad, your most-used categories first, and the wallet you used last already picked. Edit or delete later, with Undo.
- **Activity:** browse by month with spent and income totals, search notes, categories and wallets, filter by wallet or category, grouped by day.
- **Wallets:** add, edit, archive, restore and delete cash, e-wallet and bank wallets, each shown as a bank-card style card with its own colour. Balances are computed from transactions, never stored.
- **Budgets:** a monthly limit per expense category, with progress bars that turn amber at 80% and red at 100% (and always say "₱X left" or "Over by ₱X"). You get an alert the first time a budget reaches 80% and 100% each month.
- **Monthly summary:** income vs spending, spending per day, and spending per category, drawn without a chart library.
- **Bills:** rent, electricity or subscriptions with a due day (short months use their last day) and how many days' notice you want. "Mark as paid" records the expense for you. Bills that are overdue, due today or coming up show on Home.
- **Bill reminders:** phone notifications at 9 AM on your notice day and on the due day. Pitaka asks for permission only when you tap "Turn on reminders".
- **CSV export:** this month, last month, this year, all time or a month you pick, shared through the phone's share sheet.
- **Backup and restore:** everything in one file, kept wherever you choose. Restoring shows what the file holds before it replaces anything, and a damaged file changes nothing.
- **App lock:** fingerprint, face or device PIN when the app opens and after a minute in the background. The lock covers the screen you were on, so a half-filled form is still there after you unlock.
- **Demo mode:** try Pitaka with one sample month, kept in a separate database so your real data is never touched, with a "Sample data" banner on every screen.
- **Theme:** dark (the default), light or match your phone.
- **Home:** total balance with a hide-amounts button, a swipeable wallet card carousel, this month's spending against your budget, bills that need attention, and your five most recent transactions.
- **Categories:** 17 starter categories for expenses and income; add your own, rename, change icon, or hide them.
- **Account and sync (v2, in progress):** optional sign-in that keeps several phones the same. Works offline first; the later edit of a record wins. Off unless the app is built with `EXPO_PUBLIC_API_URL`.
- **Local database:** SQLite with migrations. Money is stored as integer centavos, and the database itself rejects invalid amounts and transactions.
- **Quality:** 649 automated tests: 563 for the app (money parsing, keypad input, dates, database constraints, repositories, budget alerts, bill due dates and reminders, export ranges, app lock, components) and 86 for the API, run against a real PostgreSQL. WCAG contrast checks for every colour pair, ESLint, Prettier, and GitHub Actions CI.

## Planned

The v1 release (M5): a week of daily use on a real phone. Then v2: hosting the API so accounts and sync can be switched on, and AI receipt scanning. Full plan: [docs/SPEC.md](docs/SPEC.md).

## Project structure

```
pitaka/
├── docs/          Spec, design system, progress log
├── mobile/        Expo app (React Native + TypeScript)
│   └── src/
│       ├── app/         Screens (Expo Router: every file is a route)
│       ├── components/  Shared UI components
│       └── theme/       Design tokens, theme context, contrast helpers
└── api/           FastAPI backend (v2, in progress; the app doesn't use it yet)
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

For the backend, see [api/README.md](api/README.md).

## Docs

- [Specification](docs/SPEC.md)
- [Design system](docs/DESIGN.md)
- [Build the Android app](docs/BUILD.md)
- [Progress and decisions](docs/PROGRESS.md)

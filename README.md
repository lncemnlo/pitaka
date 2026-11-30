# Pitaka

A personal finance app for Android: log spending in seconds, track cash, GCash, Maya and bank balances in one place, stay within monthly budgets, and get reminded about bills. Works offline.

> **Status: in development.** Milestone M0 (project setup) is done. See [docs/PROGRESS.md](docs/PROGRESS.md) for what's built so far. Nothing below the "Planned" line works yet.

## What's here now (M0)

- Expo + React Native + TypeScript app shell with Expo Router
- Bottom tab bar (Home · Activity · + · Budgets · More) and a Quick add screen, both with placeholder content
- "Hatinggabi" design tokens: dark theme by default, light theme, Inter font, spacing and type scale
- Automated WCAG contrast checks for every text/background colour pair
- Lint (ESLint), formatting (Prettier), tests (Jest + React Native Testing Library), and GitHub Actions CI

## Planned

Wallets with bank-card style cards, transactions and transfers, budgets with alerts, bill reminders, app lock, CSV export (v1, offline); then account, cloud sync and AI receipt scanning with a FastAPI + PostgreSQL backend (v2). Full plan: [docs/SPEC.md](docs/SPEC.md).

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

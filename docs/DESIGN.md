# Pitaka — Design System: "Hatinggabi"

> Status: **Chosen 2026-11-30** · Phase 3 (UI/UX design)
> Direction: dark mode first, one mint accent, big tabular numbers, quiet everything else.

## 1. Principles

1. **Numbers first.** Amounts are the largest, clearest thing on every screen.
2. **One accent.** Mint means "act here" or "money is good". Everything else is greys.
3. **Colour is never the only signal.** Over budget also says "Over by ₱200"; income also has a "+".
4. **Thumb reach.** Primary actions sit in the bottom half; touch targets ≥ 48 dp.
5. **Calm, not flashy.** No gradients, glows or neon. Flat surfaces separated by small steps in lightness.

## 2. Colour tokens

Dark is the default theme. A light theme exists for daytime and accessibility, with the same token names.

| Token | Dark | Light | Use |
|---|---|---|---|
| `bg` | `#111413` | `#F6F7F6` | Screen background |
| `surface` | `#1C211F` | `#FFFFFF` | Cards, sheets |
| `surfaceRaised` | `#252B29` | `#EEF1EF` | Pressed states, keypad keys, inputs |
| `border` | `#2E3532` | `#DDE2DF` | Hairlines, dividers |
| `textPrimary` | `#E8ECEA` | `#111413` | Amounts, titles, body |
| `textSecondary` | `#8C9692` | `#5D6763` | Labels, metadata, hints, placeholders |
| `textMuted` | `#6B7571` | `#7A8480` | Small icons such as chevrons, never text (light value darkened from `#8C9692` in M0 to reach 3:1) |
| `accent` | `#B6F09C` | `#2F7A2B` | Primary buttons, active tab, income, "left to spend" |
| `onAccent` | `#111413` | `#FFFFFF` | Text and icons on `accent` |
| `accentSoft` | `#24361E` | `#E3F4DA` | Selected chips, highlights |
| `warning` | `#F5C86B` | `#946200` | Budget at 80%+ |
| `danger` | `#FF8A80` | `#C0362C` | Over budget, delete, errors |
| `dangerSoft` | `#3A1F1D` | `#FCE8E6` | Destructive confirmation backgrounds |

**Wallet card colours** (user picks one per wallet; all are deep and flat so white text passes AA, in both themes):

| Name | Hex |
|---|---|
| Graphite | `#24292B` |
| Midnight blue | `#1E3A5F` |
| Indigo | `#2E2A5C` |
| Forest | `#1D3B2C` |
| Wine | `#4A1F2A` |
| Teal | `#0F4A4A` |

Card text is `#FFFFFF` (labels at 75% white). The ring decoration is a 1 dp white stroke at 18% opacity.

**Rules**
- Expenses are shown in `textPrimary` with a "−" sign, **not red**. Spending money is normal, not an error. Red is only for over-budget and errors.
- Income uses `accent` with a "+" sign.
- Category colours are not used; categories are identified by icon and name. This keeps the screen calm.
- All text/background pairs meet WCAG AA (4.5:1 for body text, 3:1 for large text). Enforced by `mobile/src/theme/__tests__/contrast.test.ts`, which runs in CI.

## 3. Typography

Font: **Inter** (via `@expo-google-fonts/inter`), chosen for its tabular figures. All amounts use `fontVariant: ['tabular-nums']` so digits line up in lists.

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| `display` | 34 / 40 | 600 | Total balance, quick-add amount |
| `title` | 22 / 28 | 600 | Screen titles |
| `heading` | 17 / 22 | 600 | Card titles, section headers |
| `body` | 15 / 21 | 400 | Rows, descriptions |
| `bodyStrong` | 15 / 21 | 500 | Amounts in rows |
| `caption` | 13 / 18 | 400 | Labels, dates |
| `small` | 12 / 16 | 500 | Tab labels, badges |

Centavos in the big balance are shown in `textSecondary` (₱24,850**.50**) so the whole pesos read first.

## 4. Spacing, shape, motion

- **Spacing scale (4-pt):** 4 · 8 · 12 · 16 · 24 · 32. Screen padding 16; gap between cards 12.
- **Radius:** 8 (keys, small chips) · 14 (cards, inputs) · 999 (pills, FAB).
- **Elevation:** none. Depth comes from `bg` → `surface` → `surfaceRaised`.
- **Motion:** 150–200 ms ease-out for presses and sheets. Numbers don't animate (counting animations make amounts harder to read). Respect the system "reduce motion" setting.
- **Haptics:** light tap on keypad keys and on save.

## 5. Navigation

Bottom tab bar: **Home · Activity · [ + ] · Budgets · More** (64 dp tall)

The Activity tab opens the Transactions screen. Its label is shorter because "Transactions" doesn't fit a fifth of a 375 dp screen.

- The centre **+** is a mint circular button that opens Quick add as a full-height sheet.
- Active tab icon in `accent`; inactive in `textSecondary`; labels in `small`.
- **More** holds: Wallets, Categories, Bills, Export CSV, App lock, Theme, Demo mode, About.

## 6. Components

| Component | Notes |
|---|---|
| `BalanceHeader` | Total in `display`; eye button hides all amounts (shows "₱ •••••") for privacy in public |
| `WalletCard` | Bank-card style (aspect ≈ 1.6:1, about 240 × 150 dp, radius 16) in a horizontal carousel under "Your wallets". Shows type icon + type label (Cash · E-wallet · Bank), wallet name, and balance. Flat fill in the wallet's chosen card colour with a subtle concentric-ring outline in the top-right corner. Snaps one card at a time with the next card peeking in; ends with a dashed "Add wallet" card. Tap opens that wallet's transactions. Respects the hide-amounts eye. **No real brand logos** (GCash, Maya, Visa, banks): the user picks a colour and icon instead. |
| `Card` | `surface` background, radius 14, padding 12–16 |
| `ProgressBar` | 6 dp track in `border`; fill `accent` → `warning` at 80% → `danger` at 100%, plus text |
| `SpendBars` | Simple daily bars for the last 7 days; today in `accent`, others in `surfaceRaised` |
| `TransactionRow` | Icon · name · category/wallet in `caption` · amount right-aligned in `bodyStrong` |
| `AmountKeypad` | 3×4 grid of 56 dp keys on `surfaceRaised`; "00" and backspace keys |
| `CategoryChip` | Icon + name pill; selected = `accentSoft` background + `accent` border |
| `Sheet` | Bottom sheet on `surface` with a drag handle |
| `Toast` | Bottom, above tab bar; "Deleted · Undo" for 5 seconds |
| `EmptyState` | Icon, one-line title, one sentence, one button |
| `Skeleton` | `surfaceRaised` blocks with a slow opacity pulse |
| `Button` | Primary = `accent` fill + `onAccent` text (one per screen); secondary = `surfaceRaised`; destructive = `danger` text |

## 7. Key screens

1. **Home:** balance header → "Your wallets" card carousel → "Left to spend" card with 7-day bars → upcoming bill → recent transactions (5) → "See all".
2. **Quick add (sheet):** type toggle (Expense · Income · Transfer) → big amount → keypad → category chips (most-used first) → wallet + date + note row → Save.
3. **Transactions:** search field + filter chips (month, wallet, category) → list grouped by day with a daily total → tap to edit, swipe to delete (with undo).
4. **Budgets:** month switcher → total left → one row per category with progress bar and "₱X left" / "Over by ₱X".
5. **More:** settings list.

## 8. Writing style in the app

- Sentence case everywhere: "Add expense", not "Add Expense".
- Short and plain: "Saved", "Deleted · Undo", "Over by ₱200".
- Empty states invite action: "Log your first expense", not "No data".
- Filipino context where natural: wallet names (GCash, Maya), categories (Load, Pamasahe/Transport).

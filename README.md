# Sieve

**Live:** [sieve-tejasnasa.vercel.app](https://sieve-tejasnasa.vercel.app/)

Sieve is a local-first expense manager built with React, TypeScript, Vite, plain CSS, and IndexedDB. It lets you design your own expense form with conditional fields, split bills to the last paisa, and search or sort 10,000 rows in a single scrollable table without pagination.

There is no backend, login, analytics, or external component library. Everything stays in your browser.

---

## Features

- **Form builder** — Add, edit, reorder (`Move up` / `Move down`), and delete custom fields (`text`, `number`, `date`, `select`) with required flags and select options.
- **Conditional visibility** — Show or hide any custom field based on another custom field (`is` / `is not`). Type-aware matching, cycle prevention, hidden required fields skipped during validation, and cleanup when a controller field is deleted.
- **People roster** — Add, rename, and delete people in the shared ledger. Deletion is blocked while a person is referenced by any expense so balances never lose an identity.
- **Bill splitting** — Split equally, by percentage (basis points with largest-remainder allocation), or by exact amount. Payer and members are independent, so a payer can cover a group they are not part of.
- **Balances & settle-up** — Live `paid`, `owed`, and `net` balances plus a deterministic greedy settle-up list guaranteed to finish in at most `n − 1` payments.
- **Full-ledger table** — Sticky header, internal vertical and horizontal scrolling, custom columns matching builder order, multi-word search, and stable type-aware sorting across every column — no pagination, slicing, or virtual scrolling.
- **Sample loader & reset** — `Load 10,000 samples` appends 10,000 deterministic, realistic expenses (creating a starter roster automatically if empty). `Clear all data` atomically empties expenses, custom fields, and people.
- **Persistence & resilience** — IndexedDB with a serialized write queue, optimistic single-row updates, atomic bulk transactions, storage error banner, and a top-level error boundary.
- **Accessibility** — Skip link, semantic landmarks, visible cyan focus rings, `aria-sort` table headers, live error summaries and status toasts, `44px` touch targets on mobile, and `prefers-reduced-motion` support.

---

## Getting started

```bash
npm install
npm run dev
```

Available scripts:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm test` | Run the Vitest domain test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run build` | Type-check (`tsc --noEmit`) and build `dist/` |
| `npm run preview` | Serve the production build locally |

---

## Worked example

1. Open **Form builder** and add `Category` as a required `select` field with options `Travel`, `Meals`, and `Office`.
2. Add `Hotel name` as a required `text` field with condition `Show when Category is Travel`.
3. In **Expense form**, enter a title, amount (for example `100`), date, payer, and select three members. Choosing `Meals` hides `Hotel name` and removes its required error; choosing `Travel` reveals it and enforces it.
4. Save an **Equal** split of `₹100.00` across three members: the shares are stored as `₹33.34`, `₹33.33`, and `₹33.33` in selection order so the total is exact.
5. Check **Balances** and **Settle up** to see each person's net balance and the exact transfers to square up.
6. Refresh the page — the schema, roster, expenses, balances, and settle-up list remain intact.

---

## Architecture

Dependency flow is strictly one-way: `domain` imports nothing from React, storage, or UI; `storage` imports domain types; components receive data and actions as props.

```text
IndexedDB ──load──▶ useLedger { status, fields, people, expenses, storageError }
                         │
        pure actions ────┼──▶ optimistic UI update
                         └──▶ repository write queue ──▶ IndexedDB
```

```text
src/
  main.tsx              # Mounts App inside ErrorBoundary
  App.tsx               # Connects useLedger, dialogs, toast, and sections
  config.ts             # External links
  styles/               # tokens.css, base.css, layout.css, components.css
  ui/                   # Button, Panel, Tag, FieldShell, ConfirmDialog, Toast, ErrorBoundary, icons
  layout/               # TopBar, Hero, StatStrip, MeshBackdrop, Logo, Footer, StorageBanner
  builder/              # FormBuilder, FieldRow, FieldEditor, ConditionEditor
  people/               # PeoplePanel
  expenses/             # ExpenseForm, SplitEditor, CustomFields, ExpenseTable
  balances/             # BalancesPanel, SettleUpPanel
  domain/
    types.ts            # Core schema, expense, split, and workspace types
    defaults.ts         # First-run and empty workspace helpers
    ids.ts              # UUID/fallback id generator
    money.ts            # Integer minor-unit parsing and Intl formatting
    split.ts            # Equal, percentage (largest remainder), and exact allocation
    balances.ts         # Balance aggregation and greedy settle-up
    conditions.ts       # Type-aware condition matching, cycle detection, cleanup
    schema.ts           # Field normalization and date helpers
    validate.ts         # Schema validation rules
    samples.ts          # Deterministic seeded sample generator (mulberry32)
    table.ts            # Search index, tokenizer, and stable type-aware sorting
  storage/
    db.ts               # IndexedDB open/read/transaction helpers
    repository.ts       # Domain repository with single serialized write queue
  state/
    useLedger.ts        # Hydration, optimistic updates, atomic bulk actions
    ledgerMutations.ts  # Pure state transition helpers
  test/                 # Vitest unit tests for domain and ledger logic
```

---

## Data model

```ts
interface CustomField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select';
  required: boolean;
  options: string[];
  condition: { fieldId: string; operator: 'is' | 'is-not'; value: string } | null;
}

interface Expense {
  id: string;
  title: string;
  amount: number; // integer minor units (paise)
  date: string;   // YYYY-MM-DD
  payerId: string;
  memberIds: string[];
  split:
    | { mode: 'equal'; shares: Record<string, number> }
    | { mode: 'percentage'; percentsBps: Record<string, number>; shares: Record<string, number> }
    | { mode: 'exact'; amounts: Record<string, number>; shares: Record<string, number> };
  custom: Record<string, string | number | null>;
  createdAt: number;
}
```

---

## Two key decisions

### 1. IndexedDB instead of `localStorage`

Ten thousand structured expenses with custom fields can approach or exceed `localStorage`'s roughly 5 MB string quota, and bulk operations should be atomic. IndexedDB stores structured records, allows single-transaction 10,000-row inserts and clears, and keeps the form schema, people roster, and ledger in one local database. Distinguishing between a missing `workspace` record (first-run defaults) and an explicit empty `workspace` record lets both initial seeding and a deliberate `Clear all data` persist correctly across refreshes.

All writes pass through a single serialized promise chain in `src/storage/repository.ts`, so an earlier slow write can never land after a later clear.

### 2. Integer minor units with stored final shares

Money is parsed from decimal strings directly into integer minor units (paise) in `src/domain/money.ts`, avoiding floating-point input errors. Equal and percentage splits (`src/domain/split.ts`) use integer arithmetic and distribute leftover units deterministically by largest remainder, so every saved allocation sums exactly to `expense.amount`.

Each expense stores both its editable inputs (`percentsBps` or `amounts`) and its final `split.shares`. Balances and settle-up read only `shares`, making reconciliation plain integer addition and subtraction instead of re-rounding on every render.

---

## Tests

The Vitest suite (`npm test`) covers:

- Money parsing and formatting
- Equal, percentage (including largest-remainder tie-breaking), and exact split allocation
- Balance aggregation (including payer-not-in-members) and bounded greedy settle-up
- Condition evaluation, cycle detection, and controller deletion cleanup
- Schema validation and removed select option guards
- Pure ledger mutations
- Deterministic sample generation and conditional custom field integrity
- Search tokenization, type-aware sorting, tie stability, and empty-value placement

---

## Dependencies

Runtime dependencies are intentionally minimal:

- `react`
- `react-dom`

No CSS framework, form library, table library, virtual-scrolling library, icon package, or state management library is used. All icons are inline SVG.

---

## Browser & storage notes

- Requires IndexedDB for persistence. If IndexedDB is unavailable or a write fails, Sieve displays a dismissible error banner and keeps working in memory for the current session.
- Currency defaults to INR (`₹`, `en-IN`) via two constants (`APP_CURRENCY`, `APP_LOCALE`) in `src/domain/money.ts`.
- Data stays strictly in the current browser profile; clearing site data removes the ledger.

---

## Limitations

- Single browser-local ledger (no accounts, sync, or collaboration).
- Single currency per ledger.
- One condition per custom field referencing another custom field (no nested `AND`/`OR` groups or built-in field controllers).
- Dark theme only.
- Greedy settle-up guarantees at most `n − 1` payments for `n` people, though it may not find the mathematically fewest transfers in every possible graph.
- Reordering uses accessible `Move up` / `Move down` buttons rather than drag-and-drop.

---

## Credits & license

- Typefaces: self-hosted **Geist Pixel Square** and **Geist Sans** under `public/fonts/` (see `public/fonts/LICENSE.txt`).
- Visual palette and typographic direction inspired by [illume.tejasnasa.me](https://illume.tejasnasa.me/).

# Sieve — Build Plan

> **Sieve** is an expense manager that sifts the noise out of shared spending: build the expense form you need, split a bill to the last paisa, and search 10,000 rows without turning a page.

- **Deadline:** tomorrow midnight
- **Status:** plan only; not built yet
- **Visual reference:** [illume.tejasnasa.me](https://illume.tejasnasa.me/) for visual language, not layout
- **Stack:** React + TypeScript + Vite, plain CSS, IndexedDB, Vitest
- **Hard constraint:** no form, table, virtual-scrolling, or UI component libraries

---

## 1. Product brief

Sieve is a single-page, local-first workspace with three connected surfaces:

1. **Shape the form** — add custom fields, reorder them, delete them, mark them required, and make one field depend on another.
2. **Log and split** — enter title, amount, payer, and members; split equally, by percentage, or by exact amount; see every balance and a short settle-up list.
3. **Sift the ledger** — one scrollable table with every expense, custom columns, sorting, search, a 10,000-row sample loader, and a full reset.

Everything lives in one browser-local ledger. No login, backend, network request, or analytics.

### In scope

- Every requirement in `problem-statement.md`
- Editing and deleting individual expenses, because a ledger without corrections is not usable
- A people roster (`You`, `Alex`, `Priya`, `Sam` on first run) so balances have stable identities
- Persistent form schema, people, and expenses across refresh
- Responsive dark UI, keyboard access, visible focus, reduced-motion support
- Public repo, static live deployment, README with exactly two decisions

### Out of scope

- Accounts, sync, collaboration, backend, or cloud storage
- Multiple ledgers or groups
- Currency conversion or multi-currency expenses
- Receipts, attachments, recurring expenses, budgets, charts
- CSV import/export, sharing links, notifications
- Nested conditions, `AND`/`OR` groups, or conditions driven by built-in fields (payer, split mode, etc.)
- Light theme; the reference is dark, so Sieve is dark-only
- Drag-and-drop reordering; accessible **Move up / Move down** buttons are the supported reorder interaction

### Assumptions (changeable)

- **Currency:** INR (`₹`, `en-IN`) via two constants in `money.ts`. Changing to USD is a one-line change.
- **Load 10,000 samples:** appends to existing expenses after confirmation. It never silently replaces data.
- **Clear all data:** wipes expenses, custom fields, and people, leaving a truly blank workspace that stays blank after refresh.
- **Empty roster + sample load:** sample loading creates a sample roster automatically, so the button is never a dead end.
- **Deleting a custom field:** removes it from the builder and table; old values may remain inside stored records but are never displayed. Conditions that pointed to it are cleared.
- **Starter schema:** none. First run has the four sample people and an empty builder; the empty states teach the next action.

---

## 2. Design direction: Illume's language, Sieve's metaphor

The reference is a developer landing page: near-black canvas, large square-pixel display type, a centered terminal-style eyebrow, a white headline with a magenta-to-cyan gradient second line, thin-bordered panels, a five-cell stats strip, and compact geometric microcopy (`01 / ASK`). Sieve borrows those ingredients, then applies a **sieve** idea: expenses are poured in, the useful signal stays, and the noise falls through.

The reference is a marketing page, so do **not** copy its length. Sieve is a working tool: compress the hero so the builder, form, and ledger arrive quickly.

### 2.1 The sieve metaphor

- **Mesh backdrop:** a fine dot grid fading out from the hero, with a magenta glow upper-left and a cyan glow lower-right. Pure CSS, no canvas.
- **Logo mark:** a small perforated grid/funnel built from squares — most squares white, one magenta, one cyan, a few "grains" dropping below. Inline SVG, reused as favicon.
- **Section labels:** numbered like the reference, but named for the product — `01 / SHAPE`, `02 / SPLIT`, `03 / LEDGER`. These are UI section labels, not build phases.
- **Perforated panel corners:** a tiny dot-matrix motif in the top-right of key panels; subtle, never over content.
- **Sifting states:** loading copy such as "Sifting your ledger…" and "Sifting 10,000 rows…".
- **Particle motion:** optional and last. If added, 6–10 tiny CSS squares drifting downward in the hero only, paused off-screen and disabled for reduced motion. No canvas, no per-row animation, no impact on table scrolling.

### 2.2 Tokens

Start from the reference's actual CSS values, then add only what the app needs.

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#09090b` | Page background |
| `--surface` | `#0e0e11` | Panels, nav |
| `--surface-deep` | `#0b0b0e` | Inputs, table header, inset areas |
| `--surface-raised` | `#1c1c21` | Hover, selected row, chat-like callouts |
| `--text` | `#fafafa` | Primary text |
| `--text-muted` | `#9f9fa9` | Secondary text |
| `--text-dim` | `#71717b` | Placeholders, disabled |
| `--border` | `#ffffff1a` | Default hairline |
| `--border-strong` | `#ffffff38` | Ghost buttons, emphasized edges |
| `--primary` | `#a3004c` | Solid CTA background |
| `--primary-hover` | `#bd0a5c` | CTA hover |
| `--accent` | `#f6339a` | Magenta highlight, "owes", errors' focus |
| `--cyan` | `#53eafd` | Gradient end, "is owed", info |
| `--cyan-deep` | `#00b8db` | Eyebrow labels, chart-like accents |
| `--credit` | `var(--cyan)` | Positive balance, paired with text |
| `--debit` | `var(--accent)` | Negative balance, paired with text |
| `--danger` | `#ff8a94` | Validation errors, destructive labels |
| `--danger-solid` | `#b3133f` | Confirm-destructive button |
| `--radius` | `2px` | Panels, buttons, inputs; sharp, not pill-shaped |
| `--font-pixel` | `GeistPixelSquare`, fallback `Geist Mono`, monospace | Display, labels, buttons, table headers |
| `--font-sans` | `GeistSans`, fallback system sans | Paragraphs, inputs, table data |

Rules:

- Solid primary buttons use the deep magenta `#a3004c` with white text, like the reference — not bright pink.
- Do not use gradients on body text, inputs, or every heading. Gradient is reserved for the second line of the hero headline and thin decorative rules.
- No glassmorphism cards. Panels are near-opaque with a 1px hairline.
- Positive/negative balances always include words (`is owed`, `owes`) or signs, never color alone.

### 2.3 Typography

Self-host two WOFF2 files in `public/fonts/` with their license file; never hotlink the reference site.

- **Geist Pixel Square** (weight 500): wordmark, hero headline, section headings, stat numbers, button text, eyebrow labels, form labels, table headers, small tags. Uppercase with `0.06em–0.14em` tracking for labels; tight `-0.02em` for huge headlines. Never use faux bold.
- **Geist Sans** (variable): body copy, descriptions, input values, validation messages, table cells, long names and amounts.

Minimum sizes: pixel labels `12px` uppercase, buttons `14–17px`, table headers `12px`; body and inputs `15–16px`; table cells `14px`. If a pixel label is too dense at 12px on mobile, switch that label to Geist Sans rather than shrinking it.

### 2.4 Page blueprint

Top to bottom, one scroll, anchors in the nav:

**Top bar (64px, fixed, blurred near-black, bottom hairline)**

- Left: sieve mark + `sieve` wordmark in pixel type.
- Center: `Shape`, `Split`, `Ledger` anchor links in pixel uppercase; hidden below tablet.
- Right: ghost icon link to GitHub and primary `Log expense` button that scrolls to the form.

**Hero (compact, roughly 460–560px tall on desktop, less on mobile)**

- Eyebrow: `> sieve ledger --open_` with a magenta caret; blinking only when motion is allowed.
- H1, two lines:
  - `Every expense,` in white
  - `sifted clean.` in magenta → violet → cyan gradient
- Subcopy: "Build your own expense form, split any bill to the last paisa, and search 10,000 rows without turning a page."
- CTAs: primary `Log an expense →` (anchor to form); ghost `Load 10,000 samples` (same action as table toolbar).
- **Stats strip**, directly under the hero, full-width with horizontal hairlines and vertical separators:
  - `TOTAL TRACKED` — compact money total, white
  - `PEOPLE` — roster count, magenta
  - `CUSTOM FIELDS` — schema count, cyan
  - `TRIPS THROUGH THE SIEVE` — expense row count, white

**`01 / SHAPE` — "Build the form you actually need."**

- Left panel (5/12): **Form builder** — custom field list, each row showing label, type tag, required marker, plain-language condition summary, and controls: Move up, Move down, Edit, Delete. `Add field` opens an inline editor in the panel.
- Right panel (7/12): **Expense form** — title, amount, date, payer, members, split mode and split inputs, then the dynamic custom fields in builder order. Save / cancel row at the bottom.

**`02 / SPLIT` — "Follow every rupee."**

- Left panel (7/12): **Balances** — people manager (add, rename, delete-if-unused) above a compact table: person, paid, share, net, status.
- Right panel (5/12): **Settle up** — the minimal list: `Alex → Priya`, amount, and a short note such as "3 payments remain" or "Everyone is square."

**`03 / LEDGER` — "Every row, nothing hidden."**

- Full-width panel. Toolbar: search input, result count, `Load 10,000 samples`, `Clear all data`.
- Table viewport with sticky header and internal vertical scroll; horizontal scroll on narrow screens. No pagination controls, no page-size select, no "load more".

**Footer**

- Small sieve mark, `sieve`, "Local-first expense manager", links to GitHub and README, and a one-line note that data stays in this browser.

Each section header follows the reference rhythm: eyebrow label left, large pixel title, and a short muted paragraph aligned right on desktop, stacked on mobile.

### 2.5 Component look

- **Panels:** `--surface`, `1px solid var(--border)`, `2px` radius, `24–28px` padding, generous but not airy. Section backgrounds stay `--bg`; the mesh is visible between panels.
- **Buttons:** pixel font, `2px` radius, `min-height: 40px` (`44px` on touch/mobile). Primary solid magenta; ghost transparent with `--border-strong`, hover fills `white/5`; destructive ghost uses `--danger` text/border. Include a small arrow or icon where it clarifies direction.
- **Inputs/selects:** `--surface-deep`, hairline border, `40–44px` height, `16px` text to avoid iOS zoom, cyan border plus soft `0 0 0 3px rgba(83,234,253,.16)` on focus. Native `<select>` and date picker, styled; `color-scheme: dark` so native controls match.
- **Member picker:** a wrap of checkbox chips with `accent-color: var(--accent)`; selected chips get a magenta-tinted border/background. No custom combobox.
- **Split mode:** a three-segment radio group styled as connected pixel buttons (`Equal`, `Percentage`, `Exact`).
- **Table:** header in pixel uppercase on `--surface-deep`; rows `44–48px`, hairline separators, hover `white/4`; numeric columns right-aligned with `font-variant-numeric: tabular-nums`; row actions are small icon/text buttons that appear always on touch and intensify on hover. No zebra stripes; no per-row entry animations.
- **Dialogs:** native `<dialog>` styled as a panel with a dimmed backdrop; used for confirmations (load samples into non-empty ledger, delete field with dependents if messaging is needed, delete expense, clear all). Toasts sit bottom-center with a live region.

### 2.6 Motion and accessibility

- Motion is limited to: short fade/slide-up on panels when they first enter view (CSS only, not on table rows), 150–200ms hover/focus transitions, button press offset, and an optional hero drift. Everything is disabled under `prefers-reduced-motion: reduce`.
- The table never animates rows. Scroll performance wins over decoration.
- Visible `:focus-visible` outline in cyan on every interactive element. Skip link to `#main`. Semantic landmarks and heading order.
- All form controls have persistent labels; errors use text, `aria-invalid`, and `aria-describedby`; an error summary receives focus on failed submit.
- Sortable headers are `<button>`s inside `<th aria-sort="...">`; row action names include the expense title; toasts use `role="status"`; storage failures use `role="alert"`.

---

## 3. Architecture

### 3.1 Stack and boundaries

- **React + TypeScript + Vite.** TypeScript in strict mode; no `any` in domain code.
- **Plain CSS** with custom properties, organized by tokens, base, layout, and components. No Tailwind, CSS-in-JS, or UI kit.
- **No routing.** One page, hash anchors only.
- **No state library.** Persisted ledger state lives in one `useLedger` hook in `App`; view state (draft form, open editor, search text, sort) stays local to the component that owns it. Typing in the expense form must never re-render the 10,000-row table.
- **IndexedDB** for persistence. No localStorage fallback for expenses; if IndexedDB is unavailable, show a clear banner and keep working in memory.
- **Vitest** for pure logic. No end-to-end framework required; browser checks are scripted manually from the acceptance matrix.

### 3.2 Folder layout

```text
sieve/
  index.html
  package.json
  vite.config.ts
  tsconfig.json
  README.md
  plan.md
  public/
    fonts/                   # GeistPixelSquare + GeistSans WOFF2 + license
    favicon.svg
  src/
    main.tsx
    App.tsx
    styles/
      tokens.css
      base.css
      layout.css
      components.css
    ui/                      # Button, IconButton, Panel, Modal, Toast, FieldShell, Tag
    layout/                  # TopBar, Hero, StatStrip, MeshBackdrop, Logo, Footer
    builder/                 # FormBuilder, FieldRow, FieldEditor, ConditionEditor
    people/                  # PeoplePanel
    expenses/                # ExpenseForm, SplitEditor, CustomFields, ExpenseTable, TableToolbar
    balances/                # BalancesPanel, SettleUpPanel
    domain/
      types.ts
      ids.ts
      money.ts
      split.ts
      balances.ts
      conditions.ts
      schema.ts
      samples.ts
      table.ts
      validate.ts
    storage/
      db.ts                  # IndexedDB open/read/write primitives
      repository.ts          # domain-shaped load/save operations + write queue
    state/
      useLedger.ts           # hydration, actions, storage status
    test/
      *.test.ts              # pure-function tests next to the domain they cover
```

Dependency direction is one-way: `domain` imports nothing from React, storage, or UI; `storage` imports domain types; components import domain functions and receive data/actions as props. That keeps the hard logic explainable and testable without a browser.

### 3.3 Domain model

```ts
export type FieldType = 'text' | 'number' | 'date' | 'select';
export type ConditionOperator = 'is' | 'is-not';

export interface FieldCondition {
  fieldId: string;          // id of another custom field
  operator: ConditionOperator;
  value: string;            // interpreted using the controller field's type
}

export interface CustomField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: string[];        // select only; at least one unique option
  condition: FieldCondition | null;
}

export interface Person {
  id: string;
  name: string;
}

export type CustomValue = string | number | null;
export type Shares = Record<string, number>; // personId -> integer minor units

export type Split =
  | { mode: 'equal'; shares: Shares }
  | { mode: 'percentage'; percentsBps: Record<string, number>; shares: Shares }
  | { mode: 'exact'; amounts: Record<string, number>; shares: Shares };

export interface Expense {
  id: string;
  title: string;
  amount: number;           // integer minor units, > 0
  date: string;             // YYYY-MM-DD
  payerId: string;
  memberIds: string[];
  split: Split;
  custom: Record<string, CustomValue>;
  createdAt: number;
}
```

Key modelling choices:

- **Payer and members are separate.** The payer can pay for a group they are not part of; they still receive full credit for the payment.
- **Shares are canonical.** `split.shares` stores each member's final owed amount in minor units and always sums to `amount`. Inputs (`percentsBps`, `amounts`) are kept so editing restores what the user typed. Balances and settle-up read only `shares`.
- **`percentsBps`** stores percentages in basis points as integers (`33.33%` = `3333`, `100%` = `10000`). **`amounts`** is already minor units. No floating-point money is stored.
- **Custom values:** number fields store a JS number, date fields an ISO date string, select fields the chosen option string, text fields a string. Blank or hidden fields are omitted or `null`.
- **Roster is global.** Removing a person who is referenced by any expense is blocked with an explanatory message; rename is always allowed and updates display everywhere through id lookup.

### 3.4 State and persistence flow

```text
IndexedDB ──load──▶ useLedger { status, fields, people, expenses, storageError }
                         │
        pure actions ────┼──▶ optimistic UI update
                         └──▶ repository write queue ──▶ IndexedDB
```

- **Database:** `sieve`, version 1.
  - `meta` store, key `workspace`: `{ version: 1, fields: CustomField[], people: Person[] }`.
  - `expenses` store, key `id`, value `Expense`.
- **Boot:** open DB; read `workspace` and `getAll()` expenses. If no workspace record exists, use first-run defaults (four sample people, no fields, no expenses) but do not write until the first mutation. If a workspace record exists with empty arrays, honour it — that is a cleared workspace. Render a branded loading state, never the empty app, until hydration finishes.
- **One write queue:** every mutation goes through a serialized promise chain in `repository.ts`. This prevents an earlier slow write from landing after a later clear. `saveExpense`/`deleteExpense`/schema/people updates are optimistic and enqueued; bulk `loadSamples` and `clearAll` disable their buttons, await their transaction, then update state.
- **Bulk operations are atomic:** adding 10,000 expenses is a single `readwrite` transaction over `expenses` (and `meta` when a sample roster must be created). Clear all clears `expenses` and puts an empty workspace in `meta` in one transaction, so refresh cannot resurrect old data.
- **Failures:** a failed write sets `storageError`, shows a dismissible banner ("Changes could not be saved in this browser. Export is not available; check storage permissions or space."), and leaves the in-memory state usable. Bulk operation failures reject and show the error without a misleading success toast.
- **No writes before hydration.** Guards prevent the first-run defaults from overwriting a stored workspace during React's development double-effects.

### 3.5 Initial data and reset semantics

| Moment | Fields | People | Expenses |
| --- | --- | --- | --- |
| First ever open (no workspace record) | `[]` | `You`, `Alex`, `Priya`, `Sam` | `[]` |
| After "Clear all data" | `[]` | `[]` | `[]` |
| Refresh after clear | `[]` | `[]` | `[]` |
| "Load 10,000 samples" with empty roster | unchanged | sample roster created if empty (`You`, `Alex`, `Priya`, `Sam`) | 10,000 added |

The blank roster is deliberate after a reset, not a bug. The expense form shows an inline empty state linking to the People panel, and the sample loader can always bootstrap itself.

---

## 4. Logic contracts

These are the rules the implementation and tests must agree on before UI work starts.

### 4.1 Money

- `parseAmountToMinor(input: string): number | null` accepts positive decimals with at most two fraction digits, converts by string manipulation (no `parseFloat(x) * 100`), and rejects negatives, exponents, blank input, extra precision, and values beyond `Number.MAX_SAFE_INTEGER`.
- `formatMoney(minor: number): string` uses one pre-created `Intl.NumberFormat` with `style: 'currency'`, `currency: APP_CURRENCY`. `formatCompactMoney` is only for the hero stat.
- Custom **number** fields are not money: store a finite JS number, reject NaN/Infinity, and display with `Intl.NumberFormat` without currency.
- All arithmetic on totals, shares, balances, and transfers is integer addition/subtraction. Rounding happens once, at allocation.

### 4.2 Split allocation

`allocate(amount, memberIds, mode, inputs)` returns `{ shares } | { error }`.

- **Equal:** `base = floor(amount / n)`, `remainder = amount - base * n`. Every member gets `base`; the first `remainder` members in selection order get one extra minor unit. Sum is exact by construction.
- **Percentage:** inputs are non-negative integers in basis points; all members must be present; total must equal `10000`. Compute `raw_i = amount * bps_i / 10000` using integer numerator and `Math.floor`. The leftover units (`amount - sum(floors)`, less than `n`) go one each to the members with the largest fractional remainders (`amount * bps_i % 10000`), ties broken by selection order. This is the largest-remainder method; sum is exact.
- **Exact:** every input is a non-negative integer in minor units; total must equal `amount` exactly.
- Members with zero share are allowed in percentage/exact mode; they still count as participants in the expense.
- At least one member is required in every mode. Amount must be greater than zero. Duplicate member ids are rejected by the form and normalized by validation.
- On save, `shares` is computed from the current amount and inputs and stored alongside them. Changing amount or members invalidates preview until inputs are valid; invalid splits cannot be saved.

### 4.3 Balances and settle-up

```ts
paid[p]  = sum(expense.amount for expenses where payerId === p)
owed[p]  = sum(expense.split.shares[p] ?? 0 for all expenses)
net[p]   = paid[p] - owed[p]          // positive: is owed; negative: owes
```

- `computeBalances(people, expenses)` returns one entry per roster person with `paid`, `owed`, `net`, including people with no activity (all zeros). `sum(net)` is always zero; a test asserts this.
- `settleUp(balances)` filters non-zero nets, splits into debtors (`-net`) and creditors (`net`), sorts each by amount descending then id for deterministic output, and repeatedly pays `min(debt, credit)` from the largest debtor to the largest creditor, advancing whichever side reaches zero.
- Bound: every transfer zeroes at least one person, so with `k` non-zero people there are at most `k - 1` transfers, and never more than `n - 1` for `n` roster members. With `k <= 1` there are no transfers.
- Greedy settlement is not guaranteed to find the mathematically fewest transfers in every case; it is guaranteed to meet the brief's `n - 1` bound, is deterministic, and is easy to explain. README/UI copy says "at most n − 1 payments", not "minimum possible".

### 4.4 Conditions and visibility

- **One condition per custom field:** `Show when [controller] [is | is not] [value]`, where controller is another custom field. Any order is allowed; references are by id, so reordering never breaks a rule.
- **No cycles:** before saving a field with a condition, walk the controller's condition chain; if it reaches the field being edited, reject with "This would make the condition depend on itself." The controller dropdown excludes the field itself and every field that already depends on it, directly or indirectly, so the invalid choice usually cannot be made.
- **Type-aware matching:**
  - `select`: exact option string equality.
  - `date`: exact `YYYY-MM-DD` equality.
  - `number`: numeric equality using `Number(value)`; blank is never equal to a number.
  - `text`: trimmed, case-insensitive equality.
- A field is visible only if its own condition matches **and** its controller is itself visible. Evaluation is a memoized recursion over a DAG with a visiting guard as a final safety net.
- A field with a missing/deleted controller or malformed condition is treated as always visible; delete cleanup should prevent this state.
- **Form behaviour:**
  - Hidden fields are not validated, even when required, and are excluded from the saved `custom` object. React state may keep their typed value so it reappears if the condition becomes true again.
  - Required is shown with an asterisk and `aria-required`; optional fields have no marker. Helper text explains "Required" where space allows. Keep labels literal and simple.
  - Changing the controlling value immediately adds/removes the dependent field with a short fade; moving focus is not forced.
- **Builder cleanup:** deleting a field removes conditions referencing it and shows a toast such as "Deleted Category. Cleared 2 conditions that depended on it." Reordering never changes conditions.
- **Editing a controller's options:** saved rows keep whatever string they had. If a condition points to a removed option, the builder blocks saving that select change and names the dependent field so the user fixes its condition first.

### 4.5 Schema validation

`validateField(fields, candidate)` checks: non-empty trimmed label, unique label (case-insensitive), valid type, at least one non-empty unique option for `select` (and none for other types), condition controller exists and is not self, no cycle, and condition value is valid for the controller type (an existing option for selects, a number for numbers, a date for dates, non-empty text for text). Type is fixed after creation; changing a field's type means deleting and re-adding it. Labels, required flags, select options, and conditions remain editable.

### 4.6 Table query pipeline

`ExpenseTable` derives rows in this order, with no pagination or slicing anywhere:

1. **Search text cache:** `Map<expenseId, string>` built once per `(expenses, people, fields)` change. Includes lowercased title, payer name, member names, split mode label, formatted and plain amount, ISO date, and each custom value's raw string. Query splits on whitespace; every token must be a substring. Search state uses `useDeferredValue` so typing stays responsive.
2. **Filter:** `expenses.filter(...)` over all rows.
3. **Sort:** stable sort of the filtered list. `title`, `payer`, `members`, `split`, and text/select custom fields compare with one `Intl.Collator(undefined, { sensitivity: 'base', numeric: true })`; `amount`, `number` custom fields are numeric; `date` and `date` custom fields compare as strings (ISO order) or timestamps; empty/missing custom values always sort last regardless of direction. Ties preserve insertion order. Sort state changes run inside `startTransition` with a subtle "Sorting…" indicator.
4. **Render:** `filtered.map(expense => <ExpenseRow key={expense.id} ... />)`; rows are memoized so editing a draft, toggling a dialog, or changing an unrelated UI state does not re-render 10,000 rows.

Table state starts with `date desc` (newest first). Clicking a different header sorts that column ascending; clicking the active header toggles between ascending and descending. There is no unsorted state. Deleting a field resets sort to default if that column was active. Clear all resets query and sort.

### 4.7 Sample data

`generateSampleExpenses({ count, seed, people, fields, now })` is pure and deterministic (`mulberry32` seeded PRNG):

- Realistic titles from curated lists (travel, meals, office, software, utilities, team events), with amounts in plausible bands and dates spread across the last 365 days.
- Payer chosen from the roster; 2–5 members chosen deterministically, often including the payer; split mode roughly 60% equal, 20% percentage, 20% exact, with valid inputs generated for the mode and shares computed through the same `allocate` function as manual entry.
- Custom values generated in dependency order: first generate values for potential controllers (select values pick from their options), then fill a dependent field only when its condition is visible, and mostly leave it empty otherwise. Respect required visible fields, choose valid typed values, and cap generated text/number lengths. Fields without options or with no valid controller produce blank values, never invalid input.
- Generated ids are unique per load, even with the same seed.
- The loader appends; if the roster is empty it creates the sample roster first; after loading it resets table search/sort so the new rows are visible and shows a toast with the count.

---

## 5. Build phases

Estimates assume one focused builder and include tests for the logic written in that phase. Total estimate: **about 16 hours**, leaving a few hours of buffer before midnight. Do not start a later phase while the previous phase's "done when" is unmet.

| Phase | Outcome | Estimate |
| --- | --- | --- |
| 0 | Scope frozen, walking skeleton running | 45 min |
| 1 | Domain types and pure logic tested | 2 h |
| 2 | IndexedDB persistence and ledger state | 1.5 h |
| 3 | Tokens, fonts, shell, and shared UI primitives | 1.5 h |
| 4 | Form builder and dynamic custom-field logic | 2.5 h |
| 5 | Expense entry, splitting, balances, settle-up UI | 2.5 h |
| 6 | Ledger table, sample loader, clear all | 2.5 h |
| 7 | Accessibility, responsive, performance polish | 1.5 h |
| 8 | Verification, README, deploy, explain-back | 1.5 h |

**Working agreements:** no commits, pushes, or deployments without explicit approval; code comments explain *why*, not build history; README and code comments stay timeless and never mention phases or numbered steps; every dependency must be justified against the no-libraries rule (React, Vite, TypeScript, Vitest only).

### Phase 0 — Freeze scope and walking skeleton (45 min)

**Build**

- Scaffold Vite + React + TypeScript in strict mode; add `dev`, `build`, `preview`, `test` scripts.
- Add `.gitignore`, base `index.html` metadata (`Sieve — Expense manager`), favicon placeholder, empty `README.md` shell.
- Install only React, React DOM, Vite, TypeScript, Vitest. No CSS framework, form library, table library, icon package (icons are inline SVG), animation library, or state library.
- Self-host both Geist fonts and their license under `public/fonts/`.
- Confirm folder layout from section 3.2 and that `npm run dev` renders an empty page.

**Done when:** dev server and production build both succeed on an empty App; `npm test` runs (zero tests is fine at this point); font files load locally.

### Phase 1 — Domain model and pure logic (2 h)

**Build**

- `types.ts`, `ids.ts`, `money.ts`, `split.ts`, `balances.ts`, `conditions.ts`, `schema.ts`, `validate.ts`.
- Implement every rule in section 4.1–4.5: money parsing, all three allocation modes, balances, greedy settle-up, condition matching/cycle detection/cleanup, and field validation.
- Unit tests alongside modules:
  - money parser accepts `12`, `12.5`, `12.50`, `0.01`; rejects `-1`, `1.234`, `1e3`, empty, huge values; `formatMoney` smoke test.
  - equal split: divisible amount, remainder (e.g., 100 / 3 → 34, 33, 33), single member, zero members rejected.
  - percentage: 100% valid, 99.99% and 100.01% rejected, 33.33/33.33/33.34 on 100 minor units sums exactly, remainder tie-breaking, zero-share member allowed.
  - exact: exact total accepted, one unit short/over rejected.
  - settle-up: empty, already settled, two people, many people; sum of transfers equals total debt; every net zero after applying transfers; length ≤ non-zero people − 1 across a table-driven set of cases.
  - balances: net sums to zero, people with no expenses appear with zeros, payer-only outsider is credited correctly.
  - conditions: `is`, `is-not`, text trim/case, number, date, select, hidden controller hides dependent, cycle candidate exclusion, deleting controller clears conditions.
  - schema validation cases from 4.5, including removed select option referenced by a condition.

**Done when:** all domain tests pass and no file under `domain/` imports React or storage.

### Phase 2 — Persistence and ledger state (1.5 h)

**Build**

- `storage/db.ts`: `openDb()`, `readAll()`, `runTransaction()` helpers with proper `onblocked`, `onerror`, and transaction completion promises.
- `storage/repository.ts`: `loadWorkspace()`, `saveWorkspace(meta)`, `putExpense`, `deleteExpense`, `addExpenses(expenses, metaIfBootstrapping)`, `clearAll()`, all exposed through the single write queue.
- `state/useLedger.ts`:
  - State: `status: 'loading' | 'ready'`, `fields`, `people`, `expenses`, `storageError`.
  - Actions: `addPerson`, `renamePerson`, `removePerson`, `saveField` (add or update), `deleteField`, `moveField`, `saveExpense` (create or update), `removeExpense`, `loadSamples`, `clearAll`.
  - Hydration with the "no workspace record vs empty workspace" distinction from section 3.4.
  - Optimistic updates for single-record edits; awaited, button-disabling bulk operations for sample load and clear; storage error state and a retry path (reload is acceptable) on write failure.
- Temporary debug buttons or a small test component are fine here, but remove them before Phase 3 ends.

**Done when:** in a browser, adding a person and a raw expense survives refresh; clearing leaves a blank workspace that stays blank after refresh; IndexedDB shows one `workspace` record and the expected expense count; a forced write failure shows the error path instead of a false success.

### Phase 3 — Visual foundation and page shell (1.5 h)

**Build**

- `tokens.css`, `base.css` reset, typography, selection color, scrollbar styling, `color-scheme: dark`, focus-visible rules, reduced-motion rules.
- `@font-face` rules for `GeistPixelSquare` (weight 500) and `GeistSans`; preload the pixel font; sensible fallbacks and no faux bold.
- Shared primitives: `Button` (primary, ghost, danger, loading), `IconButton`, `Panel`, `Tag`, `FieldShell`, native-`<dialog>` `ConfirmDialog`, `Toast` with live region, inline SVG icon set. Keep each small and prop-driven.
- Layout components: `MeshBackdrop`, `Logo`/favicon, `TopBar`, `Hero`, `StatStrip`, section header pattern, `Footer`.
- Static versions of the three sections with real headings, empty panels, and anchors; live stats wired to `useLedger` counts once available.
- Skip link and `#main` target.

**Done when:** desktop (1440px) and mobile (360px) views show the intended dark pixel aesthetic; keyboard focus is visible on every control; nav anchors land below the fixed header; reduced-motion removes all non-essential motion; no console errors; a visual side-by-side check against the reference confirms the borrowed palette, type contrast, and panel language without copying its page structure.

### Phase 4 — Form builder and dynamic custom fields (2.5 h)

**Build**

- `builder/FormBuilder` with `FieldRow`, `FieldEditor`, `ConditionEditor`.
  - Empty state: perforated icon, "No custom fields yet", one-sentence explanation, `Add field` button.
  - Row summary: label, type tag, `Required` marker, condition sentence, Move up/down, Edit, Delete. Move buttons are disabled at the ends; labels include the field name.
  - Inline editor: label, type selector (disabled when editing), required checkbox, options textarea for selects (one option per line), condition controls (`Show when`, controller select, operator, value input whose type follows the controller). Save/cancel; inline validation from `validateField`.
  - Delete uses a confirm dialog; if dependents exist, list them; on confirm, clear their conditions and persist.
- `domain/conditions.ts` helpers for controller candidates, cycle check, evaluation, and deleting a controller.
- Dynamic renderer for custom fields on the expense side (wired into the real form in Phase 5): text/number/date/select controls, required-when-visible, errors suppressed while hidden, helper text for conditional fields.

**Done when:** the scenario works end to end in the browser and survives refresh:

1. Add `Category` (select: Travel, Meals, Office; required).
2. Add `Hotel name` (text, required), condition `Show when Category is Travel`.
3. Reorder fields; order changes immediately and persists.
4. On the expense side, choosing Meals hides Hotel name and removes its required error; choosing Travel shows it and requires it.
5. Deleting Category clears Hotel name's condition after confirmation; moving fields never changes the rule.
6. A condition that would form a cycle cannot be selected or saved; editing select options so a condition points to a removed option is blocked with a clear message.

### Phase 5 — Expense entry, splitting, balances, settle-up (2.5 h)

**Build**

- `people/PeoplePanel`: add person input, inline rename, delete with referenced-person guard. Place it at the top of the Balances panel; its add control is also reachable from the form's empty-roster state.
- `expenses/ExpenseForm` with local draft state, initialized as:
  - title empty, amount empty, date today, payer first roster person, members all roster people, split mode `equal`, custom values empty.
  - If editing an existing expense, prefill from it, show `Editing` context, change submit to `Save changes`, and provide `Cancel`.
- Core fields:
  - Title (text, required, trimmed, max 120 chars).
  - Amount (text input with `inputMode="decimal"`; parse with `parseAmountToMinor`; never `type="number"` for money).
  - Date (`<input type="date">`, required, valid ISO).
  - Payer (`<select>` over roster).
  - Members (checkbox chips with select all/none; at least one).
- `expenses/SplitEditor`:
  - Radio segment for Equal / Percentage / Exact.
  - Equal: static "Each pays X" helper; no per-person inputs.
  - Percentage: per-member percent inputs showing selection order and name, helper with remaining percent, `Distribute evenly` shortcut (assigns equal basis points and gives the rounding basis points to the first member).
  - Exact: per-member money inputs prefixed with currency, helper with remaining amount, `Fill remaining` shortcut for a single empty member if helpful and cheap.
  - Live preview from the same `allocate` function; invalid totals show inline text plus `aria-live`, and submit stays enabled but validation blocks saving and focuses the first problem.
- Custom fields section rendered last using the Phase 4 renderer; hidden fields removed from validation and payload.
- Submit flow: validate all (schema, built-ins, split, visible custom required fields) → build `Expense` with computed shares → `saveExpense` → reset draft and show toast. Failed validation shows an error summary and focuses it.
- `balances/BalancesPanel`: roster people with paid, owed, net, and `is owed` / `owes` / `settled`; totals row. `balances/SettleUpPanel`: transfers from `settleUp`, statement of how many payments remain, and an all-square empty state.
- Wire row editing from the ledger in Phase 6 via an `editingExpense` state in `App`; form scrolls into view on edit, respecting reduced motion.

**Done when:**

- A manual equal expense with a remainder produces exact shares and a balanced settle-up.
- Percentage and exact expenses reject bad totals and save when valid; balances and settle-up update immediately.
- A payer who is not a member is credited correctly and the expense still saves.
- Editing an expense updates balances and replaces rather than duplicates the row; cancelling edit leaves it untouched.
- Adding a person with no expenses shows zero balances; deleting a referenced person is blocked; renaming updates form, table, and balances.
- Refreshing restores form setup, roster, and manually added expenses, with the same balances and settle-up list.

### Phase 6 — Ledger table, sample loader, clear all (2.5 h)

**Build**

- `domain/samples.ts` + tests from section 4.7: deterministic for a fixed seed, exact count, unique ids, valid payer/member references, all shares sum to amount, dates valid, custom values type-correct and dependent values absent when hidden, every split mode represented, works with a bare schema and with a complex conditional one.
- `domain/table.ts` + tests: search tokens, type-aware comparators, missing values last, stability, direction toggle helper.
- `expenses/ExpenseTable` (rendered by a thin `LedgerSection` wrapper):
  - Toolbar: labeled search input (with clear button), `Showing X of Y expenses`, `Load 10,000 samples`, `Clear all data`.
  - Empty states: no expenses at all versus no rows match the search, each with the next useful action.
  - Semantic `<table>` with sticky `<thead>` inside a bordered scroll viewport (`max-height: min(70vh, 760px)`, `overflow: auto`, `overscroll-behavior: contain`). Horizontal overflow scrolls inside the panel; the page itself never scrolls sideways.
  - Columns: Title, Amount, Date, Paid by, Members, Split, one column per custom field in builder order, Actions. Columns reorder automatically with the builder; deleting a field removes its column and resets an active sort on it.
  - Sortable header buttons with `aria-sort` and direction indicator; all built-in and custom data columns sort using the field type.
  - Rows: memoized `ExpenseRow`; no row animations. Title truncated with `title` tooltip; members as comma-separated names with full text tooltip; split mode label; custom values formatted by type; empty custom cell as an em dash with `aria-label="blank"`.
  - Row actions: Edit (loads into the form, scrolls up, focuses title) and Delete (confirm dialog, updates balances and table, toast).
- `loadSamples` action wired to both the hero and table buttons:
  - If expenses exist, confirm "Add 10,000 sample expenses to the N already here?"
  - Button enters loading state; generation runs; one transaction appends; state updates; search cleared and sort reset to newest first; toast reports the count.
  - If the roster is empty, sample people are created in the same transaction.
- `clearAll` wired to the table button:
  - Confirm dialog names the counts being removed: expenses, custom fields, people.
  - Button/row confirmation enters loading; transaction clears both stores and writes an empty workspace; state resets to blank; query/sort reset; toast confirms.
- Wire `activeExpenseId` for editing in `App`; if the expense being edited is deleted, clear the edit state.

**Done when:**

- `Load 10,000 samples` produces exactly 10,000 visible rows, all persisted; refresh restores all 10,000 plus schema and people.
- Sort works ascending/descending on amount, date, title, payer, members, split, and each custom type; values of the wrong type never appear in a numeric column ordering.
- Search finds rows by title, payer, member, amount, and custom value; clearing it restores all rows; there is no pagination, slicing, windowing, or virtual-scrolling code anywhere in the table path.
- Scrolling the full table is visually smooth; typing in search never blocks input; custom fields appear as columns and reorder with the builder.
- Clear all empties the UI and both stores, and refresh stays empty. Loading samples again from that blank state succeeds and creates a sample roster.

### Phase 7 — Accessibility, responsive, and performance polish (1.5 h)

**Accessibility pass**

- Keyboard-only walkthrough: skip link, nav, hero CTAs, builder add/edit/reorder/delete, condition editor, full expense form, people actions, table sorting, row actions, dialogs (open, focus trapped, Escape closes, focus returns to trigger), toasts announced.
- Screen-reader sanity check of landmarks, headings, form labels/errors, table headers, `aria-sort`, and balance status text. No icon-only button without an accessible name.
- Contrast check on every token pairing actually used; bump muted text or placeholder color if any falls below 4.5:1 for normal text.
- Confirm errors are announced and focused deliberately, not just colored.

**Responsive pass**

- Test at 360px, 390px, 768px, 1280px, 1440px, and one short laptop viewport (e.g., 1366×768).
- Stack panels below `lg`; form fields go single-column; split inputs remain usable; table scrolls inside its panel; nav collapses to logo + primary action; dialogs fit and scroll internally; buttons meet 44px targets on touch; no horizontal page scroll.

**Performance pass**

- Measure in the production build with 10,000 rows: time from clicking load to painted rows, search keystroke-to-paint, sort-to-paint, manual save response, and a scroll recording from top to bottom. Budgets: load ≤ 2.5s on the development laptop, search input latency < 16ms (render may lag behind via deferred value), sort ≤ 300ms, manual save UI feedback ≤ 50ms, no long tasks during scrolling, initial JS ≤ 250KB gzipped.
- Confirm typing in form/builder doesn't re-render the table using React Profiler highlights.
- If a budget misses: profile before changing code. Allowed levers, in order: simplify row DOM, ensure memo props are stable, precompute formatters/collators, lower transition priority, defer non-critical sections. **Not allowed:** pagination, virtualization, render-windowing, slicing rows, or a table library.

**Resilience and finish**

- Loading, empty, error, and success states for every asynchronous action.
- Simple top-level error boundary with a readable fallback and reload button.
- Page metadata, favicon, OG title/description if time allows (an SVG-only OG image is fine to skip).
- Remove debug code, unused files, and console logs; check production console is clean.

**Done when:** the checklists above pass with notes recorded; budgets are met or the remaining gap is documented with evidence; no accessibility blocker remains.

### Phase 8 — Verify, document, ship (1.5 h)

**Verify**

- Run the full acceptance matrix from section 6 against a clean production preview: `rm -rf node_modules dist && npm ci && npm run build && npm run preview`.
- Repeat the critical persistence run in a fresh browser profile: add schema, add manual expenses, load samples, refresh, verify; clear all, refresh, verify blank.
- Run `npm test` and confirm the production build has no TypeScript errors and no console warnings/errors.

**README (kept free of build-phase language)**

Sections: what Sieve is, live link, screenshots (desktop + mobile), feature list mapped to the brief, getting started, a short worked example (Category → Hotel name, then split and settle), architecture overview with the folder map and data flow, data model in brief, the **two decisions**, tests, browser/storage notes, limitations, and credits/license (Geist fonts, reference inspiration). Write prose, not a build diary: no phase language or numbered walkthrough steps.

**The two decisions to write up (final wording after build):**

1. **IndexedDB instead of localStorage.** Ten thousand structured expenses with custom fields can approach or exceed localStorage's roughly 5MB string quota, and bulk operations should be atomic. IndexedDB stores structured records, allows one-transaction 10,000-row inserts and clears, and keeps the setup and ledger in one local database. The "no workspace record" versus "empty workspace record" distinction is what lets first-run defaults and a deliberate clear-all both persist correctly.
2. **Money is integer minor units, and each expense stores its final shares.** Parsing decimals as strings avoids float input errors; equal and percentage splits assign leftover units deterministically by largest remainder, so every allocation sums exactly to the amount. Storing final shares means balances and settle-up are plain integer arithmetic that always reconciles, instead of re-deriving rounded amounts on every render.

**Deploy**

- Push is gated on explicit approval. Ask for the GitHub owner/repo and preferred host; Vercel or Cloudflare Pages with build `npm run build` and output `dist` is sufficient for this static app. No secrets or environment variables are needed.
- After deploy, open the live URL in a fresh profile, run a short smoke test (add field, add expense, load 10k, refresh, clear, refresh), and put the URL at the top of the README.

**Explain-back (non-negotiable)**

- Walk through each file aloud without notes: what it owns, what it imports, and why. Be ready for these questions in particular:
  - Why does 100 split three ways equal 34/33/33, and where is that tested?
  - Why largest remainder for percentages instead of `Math.round` per person?
  - How do you know every saved allocation sums to the amount?
  - Why are stored shares in the model if inputs are also stored?
  - Prove the settle-up list never exceeds `n - 1` payments. Is it always the minimum? (No; explain why that is acceptable.)
  - How do cycles get prevented, and how are hidden required fields handled?
  - Why can't a slow write land after Clear all?
  - How does the table search and sort 10,000 rows without pagination or virtualization, and what keeps scrolling smooth?
  - Why IndexedDB rather than localStorage?
- Delete any code you cannot explain. Simplify rather than hand-wave.

**Done when:** repo and live link are ready (after approval), README contains exactly the two decisions and correct links, the acceptance matrix is fully checked, and the explain-back is done.

---

## 6. Acceptance matrix

Check every line in the production build before shipping. "Refresh" means a hard reload in the same browser profile.

### Form builder

| # | Check | Expected |
| --- | --- | --- |
| B1 | Add each of text, number, date, dropdown fields | Each appears in builder, expense form, and table; survives refresh |
| B2 | Reorder fields with Move up/down | Order changes in builder, form, and table columns; survives refresh; conditions unchanged |
| B3 | Delete a field | Gone from builder, form, table; dependent conditions cleared with notice; survives refresh |
| B4 | Mark fields required | Visible required field blocks save with an inline error + summary; optional field does not |
| B5 | Condition: `Hotel name` shown when `Category` is `Travel` | Hidden for Meals/Office; visible and required for Travel; hidden required adds no error |
| B6 | `is-not`, text, number, and date conditions | Match by type; no condition can reference itself or create a cycle |
| B7 | Change a select option referenced by a condition | Save blocked with the dependent field named, or condition resolved before save; no silent dangling rule |
| B8 | Form setup after refresh | Fields, order, types, options, required flags, and conditions all restored |

### Expense splitter

| # | Check | Expected |
| --- | --- | --- |
| S1 | Save expense with title, amount, payer, members, date | Row appears in table, shares stored, balances update, survives refresh |
| S2 | Equal split with indivisible amount (e.g., ₹100 among 3) | Shares 33.34 / 33.33 / 33.33 in selection order; sum exact |
| S3 | Percentage split: 33.33 / 33.33 / 33.34 of ₹100 | Shares sum exactly to ₹100; bad totals rejected with remaining shown |
| S4 | Exact split: inputs sum to amount vs off by 0.01 | Exact saves; off-by-one blocks save and explains difference |
| S5 | Payer not in members | Payer credited full amount; members owe their shares; balances sum to zero |
| S6 | Balances | Paid, share, net, and `is owed`/`owes`/`settled` correct for every person; zeros shown |
| S7 | Settle up after several mixed expenses | Transfers sum to total debt; every non-zero balance becomes zero; count ≤ non-zero people − 1 ≤ roster − 1 |
| S8 | Already balanced ledger | Settle-up list empty with "Everyone is square" state |
| S9 | Edit an expense | Prefilled form; save updates shares/balances/table without duplicating; cancel changes nothing |
| S10 | Delete an expense | Removed from table and balances; balances still sum to zero |
| S11 | People | Add, rename, delete unused; deleting a referenced person blocked; refresh preserves all |
| S12 | Persistence | Manually added expenses, roster, balances, and settle-up survive refresh |

### Expense table

| # | Check | Expected |
| --- | --- | --- |
| T1 | `Load 10,000 samples` on empty workspace | Exactly 10,000 rows, missing roster auto-created, toast, persists after refresh |
| T2 | Load again with rows present | Confirmation names existing count; confirm appends 10,000; cancel changes nothing |
| T3 | `Clear all data` | Confirmation shows counts; confirm empties expenses, fields, people, search, sort; refresh stays blank |
| T4 | Search title / payer / member / amount / custom value | Matching rows only; multi-word queries narrow by all tokens; empty query restores all |
| T5 | Sort every column both directions | Numeric/money/date sort by value, text by collator; empty custom cells last; indicator and `aria-sort` correct |
| T6 | No pagination | No page controls, slices, or caps; "Showing X of Y" matches rendered rows; all 10k reachable by scroll |
| T7 | Custom columns | One column per custom field in builder order; type-appropriate formatting and alignment; delete/reorder reflected |
| T8 | Scrolling and interaction with 10k rows | Sticky header, internal vertical scroll, smooth wheel/trackpad scrolling, input and sort stay responsive |
| T9 | Table empty states | No-data state offers adding an expense or loading samples; no-results state offers clearing search |

### Rules and delivery

| # | Check | Expected |
| --- | --- | --- |
| R1 | Dependencies | No form, table, virtualization, or UI component library in `package.json`; icons are inline SVG |
| R2 | Clean build | `npm ci && npm run test && npm run build` succeeds from a clean checkout |
| R3 | Console | No errors or warnings in the production browser console during the main flows |
| R4 | Accessibility | Keyboard-only flows complete; visible focus; dialog focus/Escape/return; reduced motion respected |
| R5 | Responsive | 360px–1440px and short laptop viewport usable with no page-level horizontal scroll |
| R6 | Live link | Opens in a fresh profile, runs the smoke test, and matches the submitted repo |
| R7 | README | Live link, screenshots, run instructions, feature map, architecture, exactly two decisions, credits |
| R8 | Explaining code | Every file and every item in the Phase 8 explain-back can be answered without notes |

---

## 7. Risks and cut list

| Risk | Early warning | Response |
| --- | --- | --- |
| Design work swallows build time | Hero still being tuned when Phase 4 starts | Freeze visual tokens at end of Phase 3; later changes are bug fixes only |
| Condition logic becomes a mini form engine | Requests for `AND`/`OR`, built-in controllers, nested logic | Hold the one-condition-per-custom-field scope; out-of-scope list is the answer |
| Float/rounding bugs appear late | Preview total differs from amount by a cent | All allocation goes through `allocate`; store shares; property tests assert exact sum |
| 10k table feels slow | Typing lags, sort takes > 300ms, scroll stutters | Profile; simplify rows, stabilize memo props, defer query; never add pagination or virtualization |
| IndexedDB race or quota failure | Refresh loses the last edit; clear leaves rows behind | Single write queue, atomic bulk transactions, await bulk ops, test failure banner |
| Scope creep from "nice" expense features | Receipts, groups, charts, multi-currency appear | Only required features plus edit/delete and roster; put extras in "after ship" |
| Unreviewed AI-generated code | Can't explain a helper or its edge cases | Every domain function has tests and a rationale; Phase 8 explain-back is a hard gate |

**Cut order if behind (cut from the top, never below):**

1. Optional hero grain animation and hover flourishes.
2. "Distribute evenly" / "Fill remaining" shortcuts (manual inputs still work).
3. Rename-person UI, if add/delete and referenced-deletion guard remain.
4. Row editing, if and only if time is critically short — keep row deletion and all required features. (Editing is planned, not a substitute for any requirement.)
5. Hero's duplicate sample-load button (table toolbar button remains).

**Never cut:** persistence, conditional fields, all three split modes, exact rounding, balances and bounded settle-up, 10,000-row loader, full clear, search/sort without pagination, custom table columns, accessibility blockers, the two README decisions, live deployment, explain-back.

---

## 8. Questions for you

Defaults are already baked into this plan so work is not blocked. Tell me if any should change:

1. **Currency:** INR (₹, `en-IN` formatting) is the default. Prefer USD or another currency?
2. **Sample loading:** should "Load 10,000 samples" **append** to existing expenses (current plan, with confirmation)? Or replace the ledger each time?
3. **Clear all data:** should it wipe **everything** — expenses, custom fields, and people — leaving a blank workspace (current plan)? Or keep the form builder and people?
4. **Repo and hosting:** what GitHub owner/repo name and host do you want (Vercel, Cloudflare Pages, GitHub Pages)? I will need your go-ahead before committing, pushing, or deploying.

If the answer to any of these is "you decide", the defaults above stand.


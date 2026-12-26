<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# AGENTS.md — KTransport Frontend

**For any AI assistant or human** working inside this repository (`ktFrontend/`). Stack: Next.js 15 (app directory), React 19, TypeScript, Tailwind CSS. Consumes the KTransport backend API.

If the parent workspace is open (`G:\SourceCodeNitesh\`), the full coordination layer is at `../.agent/`. The database rules live at `../.agent/RULES/DATABASE.md` — relevant to you only when you spot a response shape that mixes unrelated concerns and need to flag it back to the backend.

---

## The frontend's job

- **Consume contracts**, do not invent them. Every API shape is defined in `../.agent/contracts/TASK-NNN-*.yaml`. Mirror those shapes in `src/types/`.
- **No direct `fetch` from UI components.** All API calls go through `services/*.ts` wrappers. Components consume hooks that consume services.
- **UI is composed of small page-scoped files.** `src/app/(dashbaord)/<feature>/page.tsx` is the entry point for each route; shared presentational pieces live in `src/app/components/`.

---

## Access control conventions (shipped in TASK-039)

Every protected page wraps its content in a `PagePermissionGuard`:

```tsx
export default function BillBookPage() {
  return (
    <PagePermissionGuard permission="billing.bill_book" moduleName="Bill Book">
      <BillBookContent />
    </PagePermissionGuard>
  );
}
```

- `permission` is the granular key the backend emits on `GET /api/navigation/permissions`.
- The guard reads from `NavigationContext.hasPermission(key)`. During load the guard shows a spinner; after load, an empty permissions list is **denied** (not permissive — this was a sharp defect fixed in TASK-039).
- The sidebar renderer at `src/app/components/layout/Sidebar.tsx` filters children by `item.permissionKey`. Add a `permissionKey` on every granular `SidebarItem` child in `src/app/config/sidebar.ts`.

Session hygiene:
- `useSessionHeartbeat` (in `src/hooks/`) fires every 30s. On JWT expiry or refresh failure it logs out and redirects to `/login?reason=session_expired`.
- `baseservice.ts` has a 401 interceptor that attempts one refresh then logs out if the refresh fails. Non-auth endpoints (`/auth/login|register|refresh|logout|forgot-password|accept-invite`) are excluded from the loop.
- `isAuthenticated()` checks both token presence AND the `exp` claim. Do not loosen this.

---

## UI primitives you must reuse

Do NOT reinvent these — the design language is already set.

| Need | Component | Where |
|---|---|---|
| Centered modal alert (error / success / warning / confirm) | `sweetAlert.*` imperative API | `src/app/components/ui/SweetAlert.tsx` |
| Transient toast | `toast.*` imperative API | `src/context/ToastContext.tsx` |
| Table shell | `<DataTable>` | `src/app/components/ui/DataTable.tsx` |
| Pagination (responsive, mobile-safe) | `<TablePagination>` | `src/app/components/ui/TablePagination.tsx` |
| Filter dropdown | `<CustomSelect>` | `src/app/components/ui/CustomSelect.tsx` |
| Date input | `<DatePicker>` | `src/app/components/ui/DatePicker.tsx` |
| Permission guard around a page | `<PagePermissionGuard>` | `src/app/components/ui/PagePermissionGuard.tsx` |

**SweetAlert vs toast**: SweetAlert is for events the user MUST acknowledge (submit failures, destructive confirms, success of a flow that moved data). Toast is for background info / passive confirmations (refresh succeeded, filter applied, copied). Terminal errors from a user-initiated action = SweetAlert.

---

## Design tokens — never write a raw hex

Colour is themeable at runtime: the user picks a palette and a light/dark mode from the
avatar menu. That works only because components reference **tokens**, not literals.

`bg-[#2F8E86]` compiles to `background-color:#2f8e86` — a dead literal. That element
then ignores both the palette and dark mode. `bg-fp-primary` compiles to
`background-color:var(--fp-primary)`, which follows both. **ESLint warns on the hex form.**

| Use | Token utility | Light | Dark |
|---|---|---|---|
| Brand / primary buttons, active tabs | `fp-primary` | per palette | same hue |
| Primary hover | `fp-primary-dark` | per palette | same hue |
| Primary pressed | `fp-primary-active` | per palette | same hue |
| Subtle brand panel | `fp-primary-soft` | pale tint | dark wash of the hue |
| Page canvas | `fp-background` | `#F7F8F8` | `#0C131A` |
| Card / panel / input surface | `fp-surface` | `#FFFFFF` | `#0F172A` |
| Inset strip, table head | `fp-surface-muted` | `#F7F8F8` | `#16202E` |
| Headline / body text | `fp-text-primary` | `#111827` | `#F1F5F9` |
| Secondary text, labels | `fp-text-secondary` | `#64748B` | `#94A3B8` |
| Placeholder, disabled | `fp-text-muted` | `#94A3B8` | `#64748B` |
| Panel border | `fp-border` | `#D9E2E3` | `#1E293B` |
| Hairline border | `fp-border-light` | `#E5EAEB` | `#1E293B` |
| Info / success / warning / error | `fp-info` `fp-success` `fp-warning` `fp-error` | fixed | fixed |

Status colours deliberately do **not** follow the palette — an error must never render in
the brand hue, whatever palette is active.

All of it is defined in one place: `src/app/globals.css`. A palette is a
`[data-theme="…"]` block that moves the hue; dark mode is a `.dark` block that moves
surfaces, text and borders. Add a colour there first, then use its utility.

### Dark mode

Use the surface tokens and dark mode is automatic — `bg-fp-surface` is white in light
and slate-900 in dark, so no `dark:` variant is needed for it.

Write a `dark:` variant only for a colour with no token (an amber warning banner, a rose
danger panel). Never leave `bg-white` or a hex on a panel: that is exactly what used to
leave white rectangles on dark pages.

Three cases legitimately stay white in dark mode, and they already do: translucent
overlays on a coloured background (`bg-white/20`), toggle knobs and dots
(`rounded-full bg-white`), and anything printed (`print:bg-white`).

Status indicators are **dot indicators**, not coloured pills:
```tsx
<span className="inline-flex items-center gap-1.5 text-xs font-medium text-fp-primary-dark">
  <span className="w-1.5 h-1.5 rounded-full bg-fp-primary shrink-0" />
  <span>Delivered</span>
</span>
```

The reference page for the enterprise look is `src/app/(dashbaord)/delivery-settlement/page.tsx`. When shaping a new feature's page, start by reading it.

---

## Mobile is first-class

- Every data table lives inside its card's own `overflow-x-auto`, not the page's.
- Pagination row MUST be `flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`. Buttons `min-w-[88px] min-h-9`. Verified at iPhone 13 width (390px).
- KPI card grids: `grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`.
- Modal content wrap: `max-h-[90vh] overflow-y-auto` on the dialog, with the backdrop allowing scroll.

---

## File-tree conventions

```
ktFrontend/
├── src/
│   ├── app/
│   │   ├── (auth)/              ← pre-auth routes (/login, /forgot-password, /onboard)
│   │   ├── (dashbaord)/         ← ⚠ typo preserved — do not rename. Authenticated app shell.
│   │   │   ├── layout.tsx       ← mounts NavigationProvider, SessionWatcher, Sidebar
│   │   │   └── <feature>/page.tsx
│   │   ├── components/
│   │   │   ├── ui/              ← reusable primitives (buttons, inputs, modals)
│   │   │   ├── layout/          ← Sidebar, Topbar, chrome
│   │   │   └── <feature>/       ← feature-scoped composite components
│   │   ├── config/
│   │   │   └── sidebar.ts       ← nav tree + permission keys
│   │   └── layout.tsx           ← root providers (ThemeProvider, ToastProvider, SweetAlertProvider)
│   ├── context/                 ← React context providers (Navigation, Toast, Theme, TenantConfig)
│   ├── hooks/                   ← reusable hooks (useSessionHeartbeat, useFocusTrap)
│   ├── types/                   ← TypeScript types mirrored from backend contracts
│   └── utils/                   ← pure helpers (formatCurrency, formatDate, validation, print templates)
└── services/                    ← API wrappers (one file per backend controller)
```

---

## Build + verify

- `npm run build` must be green before claiming a task is done. 46+ routes compile.
- `npm run lint` runs ESLint; keep it clean.
- `npm test` runs Vitest; add tests for pure utilities (validators, formatters). Component tests are not currently mandatory but welcomed.
- For UI changes, run `npm run dev` and verify in a browser at iPhone 13 (390px) viewport AND at desktop. Mobile pagination overflow has been a repeated defect — regression-check it on any table change.

---

## When you only have this repo open

(Common with Cursor, Codex, Gemini CLI opening just `ktFrontend/`.) This file plus `src/types/`, `services/`, and the existing page files are enough. If you need the API contract for a shape you're about to consume, grep `src/types/` for the type name — it was mirrored from the backend contract on landing. If the type doesn't exist, something was shipped without a contract; ask the user before guessing.

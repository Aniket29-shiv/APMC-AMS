# PROGRESS

Status after each phase. Legend: ✅ works against real MySQL data · 🟡 stubbed/partial · ⬜ not started.

## Phase 1 — Foundation ✅
- ✅ Repo scaffold (Next.js 14 App Router, TS), Docker Compose MySQL 8 (port 3307)
- ✅ Prisma schema for the full §4.2 domain model (30+ models, all enums, audit columns, soft delete, indexes incl. FULLTEXT), migrations committed
- ✅ NextAuth credentials + JWT, bcrypt hashes, session carries role/permissions/org scope
- ✅ RBAC: role→permission map (§7), `requireAuth(permission)` guard on every API route
- ✅ Tenant scoping at the query layer (`getVisibleOrgIds` + `orgScopeFilter`) — state sees all, division sees subtree, APMC sees own
- ✅ i18n: next-intl, `en` + `mr` full catalogues, locale-prefixed routing, live language switch
- ✅ Design tokens per §8 (indigo/saffron government palette, Inter + Noto Sans Devanagari, 14px base, status-pill colour map, print stylesheet hooks)
- ✅ App shell: dark sidebar (collapsible), topbar (global search, org chip, EN/मराठी toggle, notification bell, user menu), breadcrumbs, bottom status bar (user · APMC · Work Date · FY · shortcut legend)
- ✅ Login page (bilingual)
- ✅ Append-only AuditLog writer; login + every mutation audited

## Phase 2 — Asset Register ✅ (code complete; verified against seed)
- ✅ Dense single-screen create form — 4 grouped sections, no wizard (§2.1 item 9); Enter=next-field, Ctrl+S=save, Esc=close; Save & add another; bilingual labels
- ✅ Duplicate detection on serial no + model at entry time
- ✅ Asset code auto-generation `MH/<APMC>/<CAT>/<YYYY>/<0000N>` via NumberSeries
- ✅ List: server-side pagination/sort/filter (TanStack v8 presentation), search, filter selects, density toggle, bulk select + floating bar, Excel export (ExcelJS), status pills
- ✅ Detail page: header w/ QR + pills, right rail (custodian, warranty countdown, book value), tabs — Overview · Assignment history · Maintenance (cum. cost + repair-vs-replace flag) · Documents · Depreciation (SLM/WDV schedule) · Audit trail · Linked assets
- ✅ Excel import: template download (with Reference code sheets), dry-run with row-level errors, commit blocked until clean
- ✅ QR labels: A4 Avery-style 3×8 sheet + print; QR encodes short URL `/a/<shortId>`
- ✅ Public QR landing page (public-safe fields; full-record link when signed in)
- ✅ Edit + soft delete APIs with before/after audit JSON
- 🟡 Attachments: modelled + rendered on detail; upload UI pending (file storage adapter pending)
- 🟡 PDF export of the register: print stylesheet route pending (see DECISIONS D4)

## Phase 2b — Launcher, keyboard shell, period control ✅
- ✅ `/menu` tile grid: 6 tabs, bilingual dual-label tiles, role/permission filtering, pinned + recently-used rows (persisted per user), inline search
- ✅ Global `Ctrl+K` command palette searching every tile in both languages
- ✅ Status bar mirrors reference: user, APMC, Work Date, active FY (+lock icon)
- ✅ FinancialYear master; Work Date page (per-user session date); Date Lock (cut-off); Year Lock with confirm, SUPER_ADMIN-only unlock requiring typed reason → HIGH-severity audit + notifications
- ✅ Asset create/import enforce FY/date locks with bilingual errors (acceptance path)
- ✅ Launcher-first landing for APMC roles, dashboard-first for officers

## Phase 6 (pulled forward) — Dashboard ✅
- ✅ KPI row (total assets, gross value, under maintenance, idle)
- ✅ Realised Benefit tile (avoided purchases + scrap revenue, FY-to-date)
- ✅ Charts: category donut, status bars, 18-month maintenance cost line, assets-by-APMC bars (palette CVD-validated)
- ✅ Needs-attention panel (overdue PM, calibration, warranty 45d, in-store, pending disposals, audit not-found) with deep links
- ✅ Recent activity feed from AuditLog

## Phase 3 — Movement ✅ (verified end-to-end against live data)
- ✅ **Issue Entry**: async asset lookup (F2-style combobox), issue to employee/department/location,
  condition, expected return, acknowledgement note; memo number auto-generated (collision-safe past
  seeded documents); asset → ASSIGNED with status history + audit
- ✅ **Return Entry**: condition capture; POOR/UNSERVICEABLE auto-raises a breakdown work order
  (warranty/AMC-aware — flags chargeable-to-vendor) and parks the asset UNDER_MAINTENANCE; verified live
- ✅ **Printable bilingual Issue/Return Memo** — official layout with MSAMB letterhead, ref no,
  bilingual field labels, three signature blocks; same document flips to Return Memo after return
- ✅ **Transfers**: request → approve/reject → dispatch → receive with a pure state machine
  (unit-tested); side-of-transfer scoping (approver/dispatcher = sending org, receiver = receiving org);
  asset IN_TRANSIT while moving; on receipt the asset changes owner APMC, location, condition
- ✅ **Gate Pass**: generated at dispatch, 7-day validity, printable bilingual document with QR;
  **public QR verification page** (/gp/…) shows VALID/NOT VALID without login
- ✅ **Discrepancy flow**: receiving in a different condition than dispatched demands a discrepancy
  note (enforced server-side, verified live)
- ✅ **Custodian self-service** (“Assets in my custody”) and **Handover Clearance** (pick employee →
  held assets list → forced returns → clearance banner)
- ✅ Registers wired: assignment rows carry Memo/Return actions, transfer numbers open the detail
  page with the action workflow; asset detail page now has real Assign/Transfer buttons
- 🟡 OTP/signature acknowledgement capture is a text field for now (SMS provider stub is Phase 7 —
  see DECISIONS D10)

## Registers (read-only ledger views over live data) ✅
- ✅ Issue/Return register (All/Active tabs, overdue pills), Movement/Transfer register,
  Work Orders (+ summary strip: open WOs, overdue PM, overdue calibration; `?filter=overdue|calibration`
  swaps in the overdue-schedules view), Audit cycles (per-cycle progress bars, found/not-found/misplaced),
  Disposal register (status chips + realised totals), Procurement intents (avoided-expenditure headline)
- Mutating flows (issue, approve, dispatch, scan, close WO) are later phases — no fake buttons

## Reports ✅ (first 4 of 13)
- ✅ Idle assets (90/180/365-day windows, idle-days highlighting, value at stake)
- ✅ Warranty/AMC expiry pipeline (30/60/90-day windows)
- ✅ Scrap revenue (recovery %, buyer, receipt; FY total)
- ✅ Audit reconciliation (cycle switcher, exception table)
- 🟡 Remaining 9 reports route to an honest "Planned — Phase 6" screen (no mocked screens, per §15)

## Seed data (§10) — ✅ ran, verified, idempotent (3.2s)
- 12 real APMCs + 8 divisions + MSAMB, 18 location nodes per APMC, 9-root/57-leaf category tree,
  **4,020 assets**, 300 employees (Marathi names), 40 vendors, 1,893 work orders over 18 months
  (upward cost trend), 1,294 assignments, 2 audit cycles (closed Pune + in-progress Nashik),
  25 disposals (₹10L realised this FY), 10 demo users
- Planted problems verified exact: 3 idle DG sets + Latur intent, 12 overdue PM (4 critical),
  2 weighbridges past calibration, 6 not-found in audit, 15 warranties expiring ≤45d,
  8 repair-cost>60% assets, ₹9.5L avoided purchase

## Verified end-to-end (this build)
- Login flow (NextAuth credentials) → session with role/permissions/org
- Dashboard, assets, menu, registers, reports render 200 with seeded data in EN and MR
- FY lock: work date into locked 2024-25 refused with structured FY_LOCKED (bilingual toast in UI)
- Public QR page resolves by shortId
- `npm run build` clean (59 pages) · 14/14 unit tests green

## Not started ⬜
- Phase 4 Maintenance mutations (WO lifecycle, breakdown report, checklists, SLA timers)
- Phase 5 Audit mobile scan + offline queue; disposal approval workflow UI; attachments upload
- Phase 6 remainder: 9 reports, FAR export, Procurement Guard interactive check, depreciation job, audit pack export
- Phase 7 PWA, notifications engine, workers (node-cron), Playwright E2E over §12, Azure deployment

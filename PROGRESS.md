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

## Phase 5 — Audit & Disposal ✅ (verified end-to-end)
- ✅ **Audit cycles**: create scoped to APMC + optional location/category (expected lines
  pre-created), live progress, exceptions table, close action
- ✅ **Scan** (mobile-first): camera QR scanning (html5-qrcode) + manual code entry,
  scanned-location capture → automatic FOUND / MISPLACED / CONDITION_CHANGED / UNTAGGED_EXTRA
  classification (verified live), duplicate-scan guard
- ✅ **Offline-first queue**: scans persist in IndexedDB with an online/offline banner and
  auto-sync on reconnect; client timestamps preserved for queued scans
- ✅ **Close & reconcile**: unscanned → NOT_FOUND, misplaced assets relocated on close,
  printable bilingual reconciliation report with signature blocks
- ✅ **Disposal workflow**: multi-asset entry, slab-based approval chain (3 levels; Board 4th
  above ₹5,00,000), step-wise approve/reject with `disposal.approve.lN` permissions
  (full 3-step chain + realisation verified live: DR/PUN-GLT/2026/003 → COMPLETED),
  rejection returns assets to store, realisation capture marks assets DISPOSED (history retained)
- ✅ **Approvals Inbox**: disposals pending at *your* level + transfer requests in your scope
- 🟡 Reconciliation "signed PDF" is the print-stylesheet document (DECISIONS D4)

## Phase 6 — Intelligence ✅
- ✅ **Procurement Guard (interactive)**: item/category/qty/cost intent → mandatory state-wide
  idle-asset check → the 3 seeded idle DG sets surface with idle days and APMC → one-click
  "transfer instead" (creates the transfer request + logs suppressed value, verified live:
  ₹9.5L logged, TR/AMR-APM/2026/0001) or justification path
- ✅ **Depreciation engine**: on-demand run recomputes every book value (4,002 assets) and
  writes active-FY DepreciationEntry rows (3,810)
- ✅ **Fixed Asset Register**: per-root-category opening/additions/deletions/closing gross,
  opening/year/closing depreciation, net block; FY + APMC filters; **Excel export** in the
  auditor format
- ✅ **Benefit Realisation dashboard**: the five outcome metrics from RailTel's letter, each
  measured live (avoided purchases, PM compliance + breakdown cost, audit not-found count/value,
  scrap revenue, past-useful-life capital), with letter targets and the cumulative benefit
  banner vs the ₹8–14 crore investment
- ✅ **Report suite (12 of 13)**: asset register (ledger+export) · FAR · idle assets ·
  maintenance cost analysis · PM compliance · breakdown & MTBF/MTTR · warranty/AMC expiry ·
  audit reconciliation · scrap revenue · procurement avoidance · vendor scorecard ·
  benefit realisation. (#3 assets-by-location is served by the ledger's filters + export.)
- 🟡 Scheduled report e-mails & PDF renders of every report: Phase 7 (not in scope per client)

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

## Not started ⬜ (out of scope per client decision: Phase 4 skipped, stop after Phase 6)
- Phase 4 Maintenance mutations (WO lifecycle UI, breakdown entry, checklists, SLA timers) —
  data model, register views, auto-raised breakdown WOs and all maintenance reports exist
- Phase 7: PWA install/offline shell, notification rules engine + escalations, node-cron
  workers (nightly PM generation, scheduled emails), attachments upload, Playwright E2E over
  the §12 script, 100k performance pass, Azure deployment + DEMO seeding, audit pack export

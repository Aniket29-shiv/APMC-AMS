# DEMO GUIDE

Credentials: see README. The demo data plants every problem named in RailTel's letter —
this guide maps each demo step (§12 of the spec) to what is clickable today.

**Opening line (step 0):** land on the module launcher as `secretary.pune` / `Demo@123`
(Marathi default) — *"We laid this out deliberately like the trading software your yard
staff already use every day — same one-click tile menu, same Marathi labels, same keyboard
entry, same year-lock discipline."*

| # | Spec step | Status | Path |
|---|---|---|---|
| 1 | State dashboard, 4,000+ assets, ₹ value, needs-attention | ✅ | login `state.officer` → Dashboard |
| 2 | Search a weighbridge by serial, full lifecycle on one screen | ✅ | top-bar search → asset detail (tabs: overview/maintenance/depreciation/audit trail) |
| 3 | Overdue PM + calibration, create WO, SLA timer | 🟡 Maintenance register + PM Compliance report show the 12 overdue PM + 2 calibration live; WO creation UI is Phase 4 (skipped per client) |
| 4 | Idle assets — 3 DG sets 200+ days idle | ✅ Reports → Idle Asset Report (the 3 DG sets top the 180+ list) |
| 5 | Procurement Guard blocks DG purchase, ₹9.5 L avoided | ✅ Procurement → Purchase Availability Check: enter a DG Set indent → the 3 idle units surface → "Request transfer instead" logs ₹9.5 L avoided (verified live) |
| 6 | Audit-trail tab + one-click audit pack | 🟡 audit-trail tab ✅; consolidated pack export Phase 7 |
| 7 | Mobile offline audit scan | ✅ Verification → Audit Scan: camera or manual entry, airplane-mode scans queue in IndexedDB and auto-sync (Nashik cycle in progress at ~40%) |
| 8 | Approve disposal, scrap revenue + receipt | ✅ Approvals Inbox (as `secretary.pune`) → open a pending DR → approve through the chain → record realisation; Scrap Revenue report shows ₹10 L+ with buyers & receipts |
| 9 | Benefit Realisation dashboard | ✅ Reports → Benefit Realisation: all five letter metrics measured live + cumulative benefit vs ₹8–14 Cr investment |
| 10 | **Switch to मराठी live** | ✅ top-bar toggle — every screen, both catalogues complete |

**Phase 5–6 demo (new):**
- **Audit cycle**: as `manager.pune` → Verification → New Audit Cycle (scope it to a category) →
  Audit Scan → scan/type asset codes; toggle airplane mode to show the offline queue syncing;
  as `secretary.pune` close the cycle → print the bilingual Reconciliation Report.
- **Disposal approval chain**: as `manager.pune` → Disposal Entry (add assets) → approve L1 →
  `secretary.pune` approves L2 (via Approvals Inbox) → `division.pune` approves L3 →
  record realisation → assets marked Disposed, revenue lands in the Scrap Revenue report.
- **Procurement Guard**: as `secretary.pune` → Purchase Availability Check → "DG Set 125 kVA",
  category DG Set, est ₹9,50,000 → the 3 idle DG sets appear with idle days → Request transfer
  instead → avoided ₹9.5 L on the dashboard tile and Procurement Avoidance report.
- **FAR**: Reports → Fixed Asset Register → switch FY / APMC → Export Excel;
  "Recompute book values" (as `admin`) runs the depreciation engine over all assets.
- **Close on ROI**: Reports → Benefit Realisation — the five letter metrics, measured, in
  either language.

**Phase 3 movement demo:**
- **Issue → memo**: as `manager.pune` → Menu → Issue Entry → search any in-store asset →
  issue to an employee → the printable bilingual Issue Memo opens; print it.
- **Return with auto-WO**: Issue/Return register → Active → Return → set condition POOR →
  a breakdown work order is raised automatically and the asset parks Under Maintenance
  (chargeable-to-vendor if still under warranty/AMC).
- **Inter-APMC transfer**: as `manager.nashik` request a transfer to Pune → approve as
  `state.officer` → dispatch as `manager.nashik` (gate pass generated; print it, scan the QR —
  the public verify page shows VALID) → receive as `manager.pune`; receiving in a different
  condition demands a discrepancy note; the asset now belongs to Pune.
- **Custodian self-service**: `custodian.pune` → My Assets.
- **Handover clearance**: Menu → Handover Clearance → pick an employee → all held assets must
  be returned before the clearance banner turns green.

Also demonstrable today:
- **Keyboard-only asset entry** (`manager.pune`): Menu → New Asset Entry — Tab/Enter through
  the dense form, Ctrl+S to save. (Phase 2b acceptance)
- **Year Lock**: as `admin` → Utilities → Year Lock Entry — lock FY 2025-26, then set Work Date
  into it → asset entry is refused with the bilingual error. Unlock demands a typed reason and
  writes a HIGH-severity audit row.
- **Excel import dry-run**: Menu → Asset Import — download template, upload, see row-level
  errors, commit only when clean.
- **QR flow**: asset detail → Print QR Label → scan with a phone → public asset page.
- **Ctrl+K** from anywhere — fuzzy module search in either language.

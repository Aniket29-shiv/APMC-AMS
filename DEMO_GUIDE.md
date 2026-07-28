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
| 3 | Overdue PM + calibration, create WO, SLA timer | 🟡 Maintenance register shows the 12 overdue PM + 2 calibration live (`Maintenance → Overdue` chips); WO creation Phase 4 |
| 4 | Idle assets — 3 DG sets 200+ days idle | ✅ Reports → Idle Asset Report (the 3 DG sets top the 180+ list) |
| 5 | Procurement Guard blocks DG purchase, ₹9.5 L avoided | 🟡 Procurement register shows the pending Latur DG intent with the 3 matched idle units and the ₹9.5 L avoided headline; interactive block-on-indent Phase 6 |
| 6 | Audit-trail tab + one-click audit pack | 🟡 audit-trail tab ✅; pack export Phase 6 |
| 7 | Mobile offline audit scan | ⬜ Phase 5 (Nashik cycle already in progress at 40% for the demo) |
| 8 | Approve disposal, scrap revenue + receipt | 🟡 Disposal register + Scrap Revenue report show the chain, ₹10 L realised, buyers & receipts; approval action Phase 5 |
| 9 | Benefit Realisation dashboard | 🟡 Realised-Benefit tile ✅ (₹19.5 L: avoided + scrap); full 5-metric report Phase 6 |
| 10 | **Switch to मराठी live** | ✅ top-bar toggle — every screen, both catalogues complete |

**Phase 3 movement demo (new):**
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

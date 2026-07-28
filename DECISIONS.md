# DECISIONS

Deviations and interpretation calls against `AMS_BUILD_SPEC.md`, with reasons.
Rule applied throughout: pick the option that best survives a live demo in front of a government client.

## D1 — Prisma field names are camelCase, columns not snake_case-mapped
The spec writes fields as `asset_code` etc. Prisma models use camelCase without `@map`.
**Why:** column naming is invisible in the demo and to the API; skipping ~400 `@map`
annotations bought time for user-facing scope. A rename migration can add `@map` later
without touching application code.

## D2 — MySQL exposed on host port 3307
`docker-compose.yml` maps 3307→3306 to avoid colliding with any local MySQL on 3306.
`DATABASE_URL` in `.env.example` reflects this.

## D3 — FY/date locks validate the session Work Date, not the asset's purchase date
Blocking on `purchaseDate` would make legacy-asset onboarding impossible (a 2012 purchase
would always fall in a locked FY). The reference software's Year Lock/Date Lock semantics
bar *entry activity* in closed periods, so the lock is enforced against the effective
Work Date of the session (§5.12), which is also what the Phase 2b acceptance test describes.

## D4 — PDF export is print-stylesheet first
Excel export ships via ExcelJS. PDF output currently uses dedicated print stylesheets
(browser print → PDF), which also covers the printed-memo requirement. Puppeteer-rendered
PDFs (exact layouts, scheduled emails) are planned for the Reports phase; the dependency
is deliberately not installed until then to keep the container slim.

## D5 — Asset list search uses indexed-prefix-friendly `contains` OR, not FULLTEXT
A MySQL FULLTEXT index exists on `Asset(name, serialNo, model)` (see schema), but the
list search uses `LIKE` ORs so partial codes ("PUN-GLT/WBR") and Marathi substrings match
predictably. At the 100k-assets performance gate this switches to `MATCH … AGAINST` +
code-prefix fast-path; the index is already in place.

## D6 — Disposal register lives under the Transactions tab of the launcher
The spec's launcher tabs put nothing explicitly under Verification except audits; the
disposal *register* and *entry* both sit in Transactions (mirroring the reference
software's registers), while audit cycles/scan sit in Verification.

## D7 — Detail-page quick actions limited to built modules
Assign / Transfer / Dispose buttons appear only once their modules exist (Phase 3+).
Spec §15: "If something is not built, it is not on screen."

## D8 — `NumberSeries.organisationId` uses literal "GLOBAL" instead of NULL
MySQL unique indexes treat NULLs as distinct, which breaks upsert-by-composite-key.
A sentinel value keeps `(seriesKey, organisationId)` truly unique.

## D10 — Acknowledgement is a free-text field in Phase 3
§5.2 asks for OTP-to-mobile or a drawn signature. The SMS provider interface is a Phase 7
item (§6 stubs it), and a fake on-screen OTP would defeat its purpose in front of a client.
Until the provider lands, the memo records a typed acknowledgement reference; the printed
memo carries physical signature blocks, which is how APMCs acknowledge custody today.

## D11 — Transfer destination picks the APMC only; put-away location is set at receipt
The requester cannot see another APMC's location tree (tenant scoping), and physically the
receiving store decides placement. So the request captures the target APMC; the receiving
user selects the location during the receive action.

## D12 — Phase 4 skipped by client decision; Phases 5–6 built, stopping after Phase 6
Client direction (28 Jul 2026): maintenance-module mutations are not required for this
engagement. The maintenance data model, seeded history, auto-raised breakdown WOs (from
returns), the maintenance register and all maintenance analytics remain in place, so
Phase 4 can be added later without schema changes.

## D13 — FAR deletions approximated by realisation sale date
An asset leaves the register in the FY of its disposal *realisation* (the only dated
disposal event stored). Assets marked DISPOSED without a realisation are treated as
pre-period deletions. Auditors get consistent opening/closing continuity either way.

## D14 — Audit close is the approval for misplaced-location updates
§5.5 wants location auto-update "with approval". The closer must hold `audit.close`
(Secretary/Auditor) and confirms a dialog stating locations will be updated — that
confirmation is the recorded approval (a HIGH/WARNING audit row captures it).

## D9 — Roles list
Spec §7 names a "Department Head" but §5.11 references `DEPT_ADMIN`/`APMC_ADMIN` role
codes. Canonical codes implemented: SUPER_ADMIN, STATE_OFFICER, DIVISION_OFFICER,
APMC_SECRETARY, ASSET_MANAGER, DEPT_HEAD, TECHNICIAN, AUDITOR, EMPLOYEE, VENDOR.
Launcher-first landing applies to APMC_SECRETARY, ASSET_MANAGER, TECHNICIAN, EMPLOYEE;
dashboard-first for the rest.

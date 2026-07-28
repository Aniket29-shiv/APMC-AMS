// Historical/operational data: financial years, settings, number series,
// disposals, maintenance schedules, 18 months of work orders, assignments,
// audit cycles, procurement intents, status history and audit logs.
// All planted demo numbers are made EXACT here.
import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import type { AssetRec, Ctx, EmpRec } from "./index";
import { addDays, chance, pick, pickWeighted, randDate, randFloat, randInt, r2, shuffle } from "./rng";

const D = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

export async function seedHistory(prisma: PrismaClient, ctx: Ctx) {
  const { rng, now } = ctx;

  const empByOrg = new Map<string, EmpRec[]>();
  for (const e of ctx.employees) {
    const l = empByOrg.get(e.orgCode) ?? [];
    l.push(e);
    empByOrg.set(e.orgCode, l);
  }
  const apmcByCode = new Map(ctx.apmcs.map((a) => [a.code, a]));
  const assetsByOrg = new Map<string, AssetRec[]>();
  for (const a of ctx.assets) {
    const l = assetsByOrg.get(a.orgCode) ?? [];
    l.push(a);
    assetsByOrg.set(a.orgCode, l);
  }
  const counters = new Map<string, number>();
  const nextNo = (key: string) => {
    const n = (counters.get(key) ?? 0) + 1;
    counters.set(key, n);
    return n;
  };
  const userByName = new Map(ctx.users.map((u) => [u.username, u]));
  const adminUser = userByName.get("admin")!;
  const anyEmp = (orgCode: string) => pick(rng, empByOrg.get(orgCode) ?? ctx.employees);
  const engEmp = (orgCode: string) => {
    const l = (empByOrg.get(orgCode) ?? []).filter((e) => e.designation === "Junior Engineer");
    return l.length ? pick(rng, l) : anyEmp(orgCode);
  };
  const statusHistoryRows: any[] = [];
  const pushHistory = (assetId: string, from: string | null, to: string, at: Date, reason?: string, actorId?: string) =>
    statusHistoryRows.push({ id: randomUUID(), assetId, fromStatus: from, toStatus: to, createdAt: at, reason: reason ?? null, actorId: actorId ?? null });

  // ── 1. financial years, settings ─────────────────────────────────────
  await prisma.financialYear.createMany({
    data: [
      { id: randomUUID(), code: "2024-25", startDate: D(2024, 4, 1), endDate: D(2025, 3, 31), isActive: false, isLocked: true, lockedById: adminUser.id, lockedAt: D(2025, 4, 15) },
      { id: randomUUID(), code: "2025-26", startDate: D(2025, 4, 1), endDate: D(2026, 3, 31), isActive: false, isLocked: false },
      { id: randomUUID(), code: "2026-27", startDate: D(2026, 4, 1), endDate: D(2027, 3, 31), isActive: true, isLocked: false },
    ],
  });
  await prisma.setting.createMany({
    data: [
      { id: randomUUID(), organisationId: null, key: "repairFlagThresholdPct", value: "60" },
      { id: randomUUID(), organisationId: null, key: "disposal.boardSlabValue", value: "500000" },
      { id: randomUUID(), organisationId: null, key: "wo.slaHoursCritical", value: "24" },
      { id: randomUUID(), organisationId: null, key: "audit.requirePhotoOnNotFound", value: "true" },
    ],
  });

  // NumberSeries for 2026 asset codes — start above the seeded max per APMC+category
  const seriesRows: any[] = [];
  for (const [key, maxSeq] of ctx.assetSeq2026) {
    const [orgId, catCode] = key.split("|");
    seriesRows.push({
      id: randomUUID(),
      seriesKey: `ASSET:${catCode}:2026`,
      organisationId: orgId,
      prefix: "",
      padding: 5,
      nextNumber: maxSeq + 1,
    });
  }
  if (seriesRows.length) await prisma.numberSeries.createMany({ data: seriesRows });

  // ── 2. disposals (25) — mutates asset statuses ───────────────────────
  const protectedIds = new Set([
    ...ctx.plants.idleDgIds,
    ...ctx.plants.calibOverdueWbIds,
    ...ctx.plants.warrantyWindowIds,
  ]);
  const disposalPool = shuffle(rng, ctx.assets.filter((a) =>
    !protectedIds.has(a.id) &&
    a.purchaseYear <= 2019 &&
    a.root !== "CIV" &&
    !["WBR60", "WBR100"].includes(a.catCode) &&
    a.status !== "LOST",
  ));
  const expensivePool = disposalPool.filter((a) => a.purchaseCost >= 100000 && a.purchaseCost <= 2500000);
  const cheapPool = disposalPool.filter((a) => a.purchaseCost < 100000);
  const takenDisposal = new Set<string>();

  const requestRows: any[] = [];
  const itemRows: any[] = [];
  const approvalRows: any[] = [];
  const realisationRows: any[] = [];
  const buyers = [
    "Maharashtra Scrap Traders, Pune", "Shree Metal & Scrap Co, Nashik", "Deccan Scrap Syndicate, Solapur",
    "Jai Bhavani Scrap Mart, Amravati", "National Metal Traders, Nagpur",
  ];
  const toDisposed: AssetRec[] = [];
  const toScrapProposed: AssetRec[] = [];
  const toRejectedBack: AssetRec[] = [];

  /** Completed scrap sales: pull old high-cost assets until the realised
   * target sits at a plausible 3–18% of combined original cost. */
  function takeCompletedItems(minCostSum: number): AssetRec[] {
    const items: AssetRec[] = [];
    let sum = 0;
    for (const a of expensivePool) {
      if (takenDisposal.has(a.id)) continue;
      items.push(a);
      takenDisposal.add(a.id);
      sum += a.purchaseCost;
      if (sum >= minCostSum || items.length >= 5) break;
    }
    return items;
  }

  function takeItems(n: number, fromExpensive: boolean): AssetRec[] {
    const src = fromExpensive ? expensivePool : cheapPool;
    const items: AssetRec[] = [];
    for (const a of src) {
      if (takenDisposal.has(a.id)) continue;
      items.push(a);
      takenDisposal.add(a.id);
      if (items.length >= n) break;
    }
    return items;
  }

  const realisedTargets = [180000, 150000, 140000, 130000, 120000, 110000, 90000, 80000]; // = ₹10.0L
  const apmcCycle = shuffle(rng, ctx.apmcs);
  let apmcIdx = 0;
  const nextApmc = () => apmcCycle[apmcIdx++ % apmcCycle.length];

  type DisposalPlan = { status: string; items: AssetRec[]; target?: number };
  const plans: DisposalPlan[] = [];
  for (const target of realisedTargets) {
    plans.push({ status: "COMPLETED", items: takeCompletedItems(target / 0.15), target });
  }
  for (let i = 0; i < 6; i++) plans.push({ status: "PENDING_APPROVAL", items: takeItems(randInt(rng, 1, 3), chance(rng, 0.4)) });
  for (let i = 0; i < 5; i++) plans.push({ status: "APPROVED", items: takeItems(randInt(rng, 1, 3), chance(rng, 0.4)) });
  for (let i = 0; i < 4; i++) plans.push({ status: "DRAFT", items: takeItems(randInt(rng, 1, 3), false) });
  for (let i = 0; i < 2; i++) plans.push({ status: "REJECTED", items: takeItems(randInt(rng, 1, 2), false) });

  for (const plan of plans) {
    const apmc = nextApmc();
    const reqId = randomUUID();
    const year = 2026;
    const reqNo = `DR/${apmc.code}/${year}/${String(nextNo(`DR|${apmc.code}|${year}`)).padStart(3, "0")}`;
    const bookSum = r2(plan.items.reduce((s, a) => s + a.currentBookValue, 0));
    const proposer = anyEmp(apmc.code);
    let createdAt: Date;
    let saleDate: Date | null = null;
    if (plan.status === "COMPLETED") {
      saleDate = randDate(rng, D(2026, 4, 5), D(2026, 7, 20));
      createdAt = addDays(saleDate, -randInt(rng, 45, 90));
    } else if (plan.status === "DRAFT") createdAt = addDays(now, -randInt(rng, 3, 30));
    else createdAt = addDays(now, -randInt(rng, 20, 120));

    const steps: Array<[number, string, string, Date | null, string | null]> = [];
    let currentStep = 0;
    const bigTicket = bookSum > 500000;
    if (plan.status === "COMPLETED" || plan.status === "APPROVED") {
      steps.push([1, "ASSET_MANAGER", "APPROVED", addDays(createdAt, 2), null]);
      steps.push([2, "APMC_SECRETARY", "APPROVED", addDays(createdAt, 6), null]);
      if (bigTicket) steps.push([3, "STATE_OFFICER", "APPROVED", addDays(createdAt, 12), "Approved by Board"]);
      currentStep = steps.length;
    } else if (plan.status === "PENDING_APPROVAL") {
      steps.push([1, "ASSET_MANAGER", "APPROVED", addDays(createdAt, 2), null]);
      steps.push([2, "APMC_SECRETARY", "PENDING", null, null]);
      if (bigTicket) steps.push([3, "STATE_OFFICER", "PENDING", null, null]);
      currentStep = 2;
    } else if (plan.status === "REJECTED") {
      steps.push([1, "ASSET_MANAGER", "APPROVED", addDays(createdAt, 2), null]);
      steps.push([2, "APMC_SECRETARY", "REJECTED", addDays(createdAt, 8), "Asset can be repaired at reasonable cost; disposal not justified."]);
      currentStep = 2;
    }

    requestRows.push({
      id: reqId,
      requestNo: reqNo,
      organisationId: apmc.id,
      proposedById: proposer.id,
      reason: pickWeighted(rng, [["BEYOND_ECONOMIC_REPAIR", 40], ["OBSOLETE", 30], ["DAMAGED", 20], ["SURPLUS", 10]] as const),
      technicalCommitteeRemark: plan.status === "DRAFT" ? null : "Inspected by technical committee; recommended for scrap sale.",
      reservePrice: plan.target ? r2(plan.target * 0.8) : r2(Math.max(1000, bookSum * 0.5)),
      method: plan.status === "COMPLETED" ? "SCRAP_SALE" : pickWeighted(rng, [["SCRAP_SALE", 60], ["E_AUCTION", 25], ["AUCTION", 15]] as const),
      status: plan.status,
      currentApprovalStep: currentStep,
      createdAt,
    });
    for (const a of plan.items) {
      itemRows.push({ id: randomUUID(), disposalRequestId: reqId, assetId: a.id, bookValueAtProposal: a.currentBookValue });
    }
    for (const [stepNo, role, action, actedAt, remark] of steps) {
      approvalRows.push({
        id: randomUUID(), disposalRequestId: reqId, stepNo, approverRole: role,
        approverId: action === "PENDING" ? null : anyEmp(apmc.code).id,
        action, remark, actedAt,
      });
    }
    if (plan.status === "COMPLETED" && saleDate && plan.target) {
      realisationRows.push({
        id: randomUUID(),
        disposalRequestId: reqId,
        saleDate,
        buyerName: pick(rng, buyers),
        buyerGstin: `27${"ABXQZ"[randInt(rng, 0, 4)]}SCRP${randInt(rng, 1000, 9999)}K1Z${randInt(rng, 1, 9)}`,
        realisedAmount: plan.target,
        receiptNo: `RCPT/${apmc.code}/${year}/${String(nextNo(`RCPT|${apmc.code}`)).padStart(3, "0")}`,
      });
    }

    // asset status transitions
    for (const a of plan.items) {
      pushHistory(a.id, null, "IN_STORE", a.purchaseDate, "Asset capitalised");
      pushHistory(a.id, "IN_STORE", "IN_USE", addDays(a.purchaseDate, randInt(rng, 7, 45)));
      if (plan.status === "REJECTED") {
        pushHistory(a.id, "IN_USE", "SCRAP_PROPOSED", createdAt, "Proposed for disposal");
        pushHistory(a.id, "SCRAP_PROPOSED", "IN_USE", addDays(createdAt, 8), "Disposal rejected — returned to service");
        a.status = "IN_USE";
        a.condition = "POOR";
        toRejectedBack.push(a);
      } else if (plan.status === "COMPLETED") {
        pushHistory(a.id, "IN_USE", "SCRAP_PROPOSED", createdAt, "Proposed for disposal");
        pushHistory(a.id, "SCRAP_PROPOSED", "DISPOSED", saleDate!, "Scrap sale completed");
        a.status = "DISPOSED";
        a.condition = "UNSERVICEABLE";
        toDisposed.push(a);
      } else {
        pushHistory(a.id, "IN_USE", "SCRAP_PROPOSED", createdAt, "Proposed for disposal");
        a.status = "SCRAP_PROPOSED";
        a.condition = chance(rng, 0.5) ? "POOR" : "UNSERVICEABLE";
        toScrapProposed.push(a);
      }
    }
  }

  await prisma.disposalRequest.createMany({ data: requestRows });
  await prisma.disposalItem.createMany({ data: itemRows });
  await prisma.disposalApproval.createMany({ data: approvalRows });
  await prisma.disposalRealisation.createMany({ data: realisationRows });
  if (toDisposed.length)
    await prisma.asset.updateMany({ where: { id: { in: toDisposed.map((a) => a.id) } }, data: { status: "DISPOSED", condition: "UNSERVICEABLE" } });
  if (toScrapProposed.length)
    await prisma.asset.updateMany({ where: { id: { in: toScrapProposed.map((a) => a.id) } }, data: { status: "SCRAP_PROPOSED", condition: "POOR" } });
  if (toRejectedBack.length)
    await prisma.asset.updateMany({ where: { id: { in: toRejectedBack.map((a) => a.id) } }, data: { status: "IN_USE", condition: "POOR" } });
  console.log(`  ${requestRows.length} disposal requests (${realisationRows.length} realised)`);

  // ── 3. maintenance schedules ─────────────────────────────────────────
  const PM_FREQ: Record<string, number> = {
    DGS: 90, CCT: 90, NVR: 90, FEX: 365, WPM: 180, TRC: 180, CSU: 90, SRP: 180,
    TRF: 365, LTP: 180, BMB: 180, SWM: 180, WCM: 180, BCM: 180, ENK: 180,
  };
  const activeStatus = (a: AssetRec) => !["DISPOSED", "SCRAP_PROPOSED", "LOST"].includes(a.status);
  const pmChecklist = [
    { item: "Visual inspection", itemMr: "दृश्य तपासणी" },
    { item: "Cleaning and lubrication", itemMr: "सफाई व वंगण" },
    { item: "Functional test", itemMr: "कार्यचाचणी" },
  ];

  let pmAssets = ctx.assets.filter((a) => PM_FREQ[a.catCode] && activeStatus(a));
  // thin the very numerous categories so the total lands near ~500
  pmAssets = pmAssets.filter((a) => (a.catCode === "CCT" ? chance(rng, 0.6) : a.catCode === "FEX" ? chance(rng, 0.8) : true));

  // exactly 12 overdue, 4 on CRITICAL assets
  const pmCritical = shuffle(rng, pmAssets.filter((a) => a.criticality === "CRITICAL")).slice(0, 4);
  const pmNonCritical = shuffle(rng, pmAssets.filter((a) => a.criticality !== "CRITICAL")).slice(0, 8);
  const overduePmIds = new Set([...pmCritical, ...pmNonCritical].map((a) => a.id));

  const scheduleRows: any[] = [];
  const pmScheduleByAsset = new Map<string, { id: string; freq: number }>();
  for (const a of pmAssets) {
    const freq = PM_FREQ[a.catCode];
    const id = randomUUID();
    const nextDueDate = overduePmIds.has(a.id)
      ? addDays(now, -randInt(rng, 5, 60))
      : addDays(now, randInt(rng, 3, freq));
    scheduleRows.push({
      id, name: `Preventive — ${a.name}`, type: "PREVENTIVE", assetId: a.id,
      frequencyDays: freq, leadTimeDays: 7, nextDueDate, checklistTemplate: pmChecklist, isActive: true,
    });
    pmScheduleByAsset.set(a.id, { id, freq });
  }

  // calibration — every weighbridge; exactly 2 overdue (Pune + Kolhapur)
  const calibChecklist = [
    { item: "Test weights verification", itemMr: "प्रमाणित वजन पडताळणी" },
    { item: "Legal metrology stamping", itemMr: "वैध मापनशास्त्र मुद्रांकन" },
  ];
  const wbAssets = ctx.assets.filter((a) => ["WBR60", "WBR100"].includes(a.catCode));
  const calScheduleByAsset = new Map<string, { id: string; freq: number }>();
  for (const a of wbAssets) {
    const id = randomUUID();
    const overdue = ctx.plants.calibOverdueWbIds.includes(a.id);
    scheduleRows.push({
      id, name: `Calibration — ${a.name}`, type: "CALIBRATION", assetId: a.id,
      frequencyDays: 180, leadTimeDays: 14,
      nextDueDate: overdue ? addDays(now, -randInt(rng, 20, 40)) : addDays(now, randInt(rng, 10, 170)),
      checklistTemplate: calibChecklist, isActive: true,
    });
    calScheduleByAsset.set(a.id, { id, freq: 180 });
  }
  // future-dated calibration for other calibration-required instruments (keeps overdue count at 2)
  for (const a of ctx.assets.filter((x) => ["PWS", "MMT", "GAN"].includes(x.catCode) && activeStatus(x))) {
    scheduleRows.push({
      id: randomUUID(), name: `Calibration — ${a.name}`, type: "CALIBRATION", assetId: a.id,
      frequencyDays: 180, leadTimeDays: 14, nextDueDate: addDays(now, randInt(rng, 5, 170)),
      checklistTemplate: calibChecklist, isActive: true,
    });
  }
  await prisma.maintenanceSchedule.createMany({ data: scheduleRows });
  console.log(`  ${scheduleRows.length} maintenance schedules`);

  // ── 4. work orders — 18 months, upward cost trend ────────────────────
  const woRows: any[] = [];
  const vendorByCat = new Map<string, typeof ctx.vendors>();
  for (const v of ctx.vendors) {
    const l = vendorByCat.get(v.category) ?? [];
    l.push(v);
    vendorByCat.set(v.category, l);
  }
  const ROOT_VENDOR: Record<string, string> = {
    WGM: "Weighing Systems", CIV: "Civil Works", CCH: "HVAC/Cold Chain", PWR: "Electrical",
    ITE: "IT Hardware", SEC: "Security Systems", VEH: "Vehicles", FUR: "General Supplies", SAN: "General Supplies",
  };

  // repair hogs: exactly 8 mid-book-value assets whose completed WO cost > 60% of book value
  const hogCandidates = shuffle(rng, ctx.assets.filter((a) =>
    activeStatus(a) &&
    a.currentBookValue >= 40000 && a.currentBookValue <= 300000 &&
    ["WPM", "NVR", "PWS", "MMT", "GAN", "BMB", "LTP", "ENK", "PAS", "SWM", "UPS"].includes(a.catCode) &&
    !protectedIds.has(a.id) &&
    a.purchaseDate < D(2025, 2, 1), // must exist for the whole 18-month WO window
  ));
  const hogs = hogCandidates.slice(0, 8);
  ctx.plants.repairHogIds = hogs.map((a) => a.id);
  const hogIds = new Set(ctx.plants.repairHogIds);

  // cumulative completed-cost budget per asset: stay below 45% of book value
  const spent = new Map<string, number>();
  const budgetLeft = (a: AssetRec) => Math.max(0, a.currentBookValue * 0.45 - (spent.get(a.id) ?? 0));

  const breakdownPool = ctx.assets.filter((a) =>
    activeStatus(a) && !hogIds.has(a.id) && a.root !== "FUR" && a.currentBookValue >= 3000);
  // Preventive WOs draw from schedule-bearing assets plus other maintainable
  // equipment (vehicles, cold chain, big IT…) — those have plenty of book-value
  // headroom, so the 18-month series doesn't starve under the 45% cost cap.
  const pmWoSet = new Set(pmAssets.map((a) => a.id));
  const pmWoPool = ctx.assets.filter((a) =>
    !hogIds.has(a.id) && activeStatus(a) &&
    (pmWoSet.has(a.id) ||
      (["VEH", "CCH", "SAN"].includes(a.root) && a.currentBookValue >= 20000) ||
      ["SRV", "ENK", "LED", "PAS", "NSW", "GAN", "PWS", "MMT", "OHT", "BRW"].includes(a.catCode)));

  const symptoms = [
    "not powering on", "abnormal noise from motor", "display flickering", "load cell reading drift",
    "oil leakage observed", "belt worn out", "overheating under load", "intermittent tripping",
    "water seepage reported", "remote panel unresponsive",
  ];
  const resolutions = [
    "Replaced worn component and tested OK", "Rewired supply line and load tested",
    "Cleaned, serviced and recalibrated", "Replaced bearing assembly", "Firmware reset and configuration restored",
  ];

  function priorityFor(crit: string): string {
    if (crit === "CRITICAL") return pick(rng, ["CRITICAL", "HIGH"]);
    if (crit === "HIGH") return pick(rng, ["HIGH", "MEDIUM"]);
    return pick(rng, ["MEDIUM", "LOW"]);
  }

  function makeWo(a: AssetRec, type: string, reportedAt: Date, costTarget: number | null, opts?: { scheduleId?: string; open?: string }) {
    const year = reportedAt.getUTCFullYear();
    const woNumber = `WO/${a.orgCode}/${year}/${String(nextNo(`WO|${a.orgCode}|${year}`)).padStart(4, "0")}`;
    const priority = priorityFor(a.criticality);
    const slaDays = priority === "CRITICAL" ? 1 : priority === "HIGH" ? 3 : priority === "MEDIUM" ? 7 : 14;
    const useVendor = chance(rng, 0.4);
    const vendors = vendorByCat.get(ROOT_VENDOR[a.root]) ?? ctx.vendors;
    const base: any = {
      id: randomUUID(),
      woNumber,
      assetId: a.id,
      scheduleId: opts?.scheduleId ?? null,
      type,
      priority,
      reportedById: anyEmp(a.orgCode).id,
      reportedAt,
      createdAt: reportedAt,
      description:
        type === "BREAKDOWN" ? `Breakdown reported: ${a.name} ${pick(rng, symptoms)}.` :
        type === "CALIBRATION" ? `Periodic calibration of ${a.name} with certified test weights.` :
        `Preventive service of ${a.name} as per schedule.`,
      assignedToEmployeeId: useVendor ? null : engEmp(a.orgCode).id,
      vendorId: useVendor ? pick(rng, vendors).id : null,
      slaDueAt: addDays(reportedAt, slaDays),
      chargeableToVendor: chance(rng, 0.08),
      status: "OPEN",
    };
    if (opts?.open) {
      base.status = opts.open;
      if (opts.open !== "OPEN") base.startedAt = addDays(reportedAt, randInt(rng, 0, 2));
      woRows.push(base);
      return;
    }
    // completed WO with costs
    const total = r2(costTarget!);
    const labour = r2(total * randFloat(rng, 0.35, 0.65));
    const parts = r2(total - labour);
    let startedAt = addDays(reportedAt, randInt(rng, 0, 3));
    let completedAt = addDays(startedAt, randInt(rng, 0, 5));
    if (completedAt > now) completedAt = addDays(now, -1);
    if (startedAt > completedAt) startedAt = completedAt;
    Object.assign(base, {
      status: "COMPLETED",
      startedAt,
      completedAt,
      scheduledDate: startedAt,
      labourCost: labour,
      partsCost: parts,
      totalCost: r2(labour + parts),
      downtimeHours: type === "BREAKDOWN" ? r2(randFloat(rng, 2, 120)) : r2(randFloat(rng, 0.5, 8)),
      rootCause: type === "BREAKDOWN" ? "Wear and tear / component failure" : null,
      resolution: type === "BREAKDOWN" ? pick(rng, resolutions) : "Serviced as per checklist",
    });
    spent.set(a.id, (spent.get(a.id) ?? 0) + total);
    woRows.push(base);
  }

  const monthStart = (i: number) => new Date(Date.UTC(2025, 1 + i, 1)); // Feb 2025 + i
  for (let i = 0; i < 18; i++) {
    const mFrom = monthStart(i);
    const mTo = i === 17 ? addDays(now, -2) : addDays(monthStart(i + 1), -1);
    const trend = 1 + 0.4 * (i / 17);
    const count = randInt(rng, 95, 112);
    for (let j = 0; j < count; j++) {
      const roll = rng();
      const reportedAt = randDate(rng, mFrom, mTo);
      if (roll < 0.6) {
        // preventive
        for (let tries = 0; tries < 25; tries++) {
          const a = pick(rng, pmWoPool);
          const left = budgetLeft(a);
          if (left < 500 || a.purchaseDate > reportedAt) continue;
          const cost = Math.min(randFloat(rng, 500, 15000) * trend, left);
          makeWo(a, "PREVENTIVE", reportedAt, cost, { scheduleId: pmScheduleByAsset.get(a.id)?.id });
          break;
        }
      } else if (roll < 0.95) {
        // breakdown
        for (let tries = 0; tries < 25; tries++) {
          const a = pick(rng, breakdownPool);
          const left = budgetLeft(a);
          if (left < 1000 || a.purchaseDate > reportedAt) continue;
          const cost = Math.min(randFloat(rng, 1000, 80000) * trend, 80000, left);
          makeWo(a, "BREAKDOWN", reportedAt, cost);
          break;
        }
      } else {
        // calibration on a weighbridge
        const a = pick(rng, wbAssets);
        const left = budgetLeft(a);
        const cost = Math.min(randFloat(rng, 4000, 15000) * trend, Math.max(2500, left));
        makeWo(a, "CALIBRATION", reportedAt, cost, { scheduleId: calScheduleByAsset.get(a.id)?.id });
      }
    }
  }

  // hog work orders: cumulative completed cost lands at 65–85% of book value
  for (const a of hogs) {
    const total = a.currentBookValue * randFloat(rng, 0.68, 0.85);
    const n = randInt(rng, 4, 6);
    const weights = Array.from({ length: n }, () => 0.5 + rng());
    const wSum = weights.reduce((s, w) => s + w, 0);
    const months = shuffle(rng, Array.from({ length: 18 }, (_, i) => i)).slice(0, n).sort((x, y) => x - y);
    for (let k = 0; k < n; k++) {
      const mFrom = monthStart(months[k]);
      const mTo = months[k] === 17 ? addDays(now, -2) : addDays(monthStart(months[k] + 1), -1);
      makeWo(a, "BREAKDOWN", randDate(rng, mFrom, mTo), (total * weights[k]) / wSum);
    }
  }

  // ~25 currently open breakdowns
  for (let i = 0; i < 25; i++) {
    const a = pick(rng, breakdownPool.filter((x) => x.purchaseDate < addDays(now, -30)));
    makeWo(a, "BREAKDOWN", addDays(now, -randInt(rng, 0, 20)), null, {
      open: pick(rng, ["OPEN", "ASSIGNED", "IN_PROGRESS"]),
    });
  }

  for (let i = 0; i < woRows.length; i += 500) {
    await prisma.workOrder.createMany({ data: woRows.slice(i, i + 500) });
  }
  console.log(`  ${woRows.length} work orders`);

  // ── 5. assignments (~800 returned + ~400 active, 8 overdue) ──────────
  const assignmentRows: any[] = [];
  const assignableCats = new Set(["OTB", "CHR", "ALM", "FCB", "CNF", "DSK", "LAP", "PRN", "SCN", "UPS", "MMT", "PWS", "HPT", "SPR", "MDT"]);
  const returnedPool = ctx.assets.filter((a) => assignableCats.has(a.catCode));
  for (let i = 0; i < 800; i++) {
    const a = pick(rng, returnedPool);
    const issuedAt = randDate(rng, addDays(now, -1095), addDays(now, -200));
    let returnedAt = addDays(issuedAt, randInt(rng, 30, 400));
    if (returnedAt > addDays(now, -10)) returnedAt = addDays(now, -randInt(rng, 10, 60));
    const year = issuedAt.getUTCFullYear();
    assignmentRows.push({
      id: randomUUID(),
      assetId: a.id,
      assigneeType: "EMPLOYEE",
      employeeId: anyEmp(a.orgCode).id,
      issuedAt,
      returnedAt,
      issueCondition: pick(rng, ["GOOD", "GOOD", "NEW", "FAIR"]),
      returnCondition: pickWeighted(rng, [["GOOD", 70], ["FAIR", 25], ["POOR", 5]] as const),
      memoNo: `IM/${a.orgCode}/${year}/${String(nextNo(`IM|${a.orgCode}|${year}`)).padStart(4, "0")}`,
      createdAt: issuedAt,
    });
  }
  // every ASSIGNED-status asset gets a live assignment (custodian visible in UI)
  const activeTargets = shuffle(rng, ctx.assets.filter((a) => a.status === "ASSIGNED"));
  if (activeTargets.length < 400) {
    activeTargets.push(...shuffle(rng, ctx.assets.filter((a) => a.status === "IN_USE" && assignableCats.has(a.catCode)))
      .slice(0, 400 - activeTargets.length));
  }
  activeTargets.forEach((a, idx) => {
    const issuedAt = randDate(rng, addDays(now, -1095), addDays(now, -5));
    const year = issuedAt.getUTCFullYear();
    const overdue = idx < 8; // a handful overdue
    assignmentRows.push({
      id: randomUUID(),
      assetId: a.id,
      assigneeType: "EMPLOYEE",
      employeeId: anyEmp(a.orgCode).id,
      issuedAt,
      dueAt: overdue ? addDays(now, -randInt(rng, 5, 90)) : chance(rng, 0.15) ? addDays(now, randInt(rng, 30, 240)) : null,
      returnedAt: null,
      issueCondition: pick(rng, ["GOOD", "GOOD", "NEW"]),
      acknowledgement: chance(rng, 0.5) ? `OTP-${randInt(rng, 100000, 999999)}` : null,
      memoNo: `IM/${a.orgCode}/${year}/${String(nextNo(`IM|${a.orgCode}|${year}`)).padStart(4, "0")}`,
      createdAt: issuedAt,
    });
  });
  for (let i = 0; i < assignmentRows.length; i += 500) {
    await prisma.assignment.createMany({ data: assignmentRows.slice(i, i + 500) });
  }
  console.log(`  ${assignmentRows.length} assignments`);

  // ── 6. audit cycles ──────────────────────────────────────────────────
  const secretaryUser = userByName.get("secretary.pune")!;
  const pune = apmcByCode.get("PUN-GLT")!;
  const nashik = apmcByCode.get("NSK-APM")!;
  const auditLineRows: any[] = [];

  // Pune — CLOSED annual verification, ~90% coverage, 6 NOT_FOUND / 11 MISPLACED / 4 CONDITION_CHANGED
  const puneCycleId = randomUUID();
  await prisma.auditCycle.create({
    data: {
      id: puneCycleId,
      name: "Annual Physical Verification 2025-26",
      organisationId: pune.id,
      startDate: D(2026, 2, 10),
      endDate: D(2026, 3, 25),
      status: "CLOSED",
      closedById: secretaryUser.id,
      closedAt: D(2026, 3, 31),
    },
  });
  const puneEligible = shuffle(rng, (assetsByOrg.get("PUN-GLT") ?? []).filter(
    (a) => a.purchaseDate < D(2026, 2, 1) && a.status !== "DISPOSED",
  ));
  const puneLines = puneEligible.slice(0, Math.floor(puneEligible.length * 0.9));
  const smallFirst = [
    ...puneLines.filter((a) => ["FUR", "ITE"].includes(a.root)),
    ...puneLines.filter((a) => !["FUR", "ITE"].includes(a.root)),
  ];
  const notFoundSet = new Set(smallFirst.slice(0, 6).map((a) => a.id));
  const misplacedSet = new Set(smallFirst.slice(6, 17).map((a) => a.id));
  const condSet = new Set(smallFirst.slice(17, 21).map((a) => a.id));
  const puneLocs = ctx.locations.get("PUN-GLT")!;
  const foundIds: string[] = [];
  for (const a of puneLines) {
    const scannedAt = randDate(rng, D(2026, 2, 10), D(2026, 3, 25));
    const scanner = anyEmp("PUN-GLT");
    let result = "FOUND";
    let scannedLocationId: string | null = a.locationId;
    let remark: string | null = null;
    if (notFoundSet.has(a.id)) {
      result = "NOT_FOUND";
      scannedLocationId = null;
      remark = "Not traceable at recorded location during physical verification.";
    } else if (misplacedSet.has(a.id)) {
      result = "MISPLACED";
      const other = pick(rng, puneLocs.filter((l) => l.id !== a.locationId));
      scannedLocationId = other.id;
      remark = `Found at ${other.name} instead of recorded location.`;
    } else if (condSet.has(a.id)) {
      result = "CONDITION_CHANGED";
      remark = "Condition observed worse than recorded; downgraded.";
    } else {
      foundIds.push(a.id);
    }
    auditLineRows.push({
      id: randomUUID(),
      auditCycleId: puneCycleId,
      assetId: a.id,
      expectedLocationId: a.locationId,
      scannedLocationId,
      scannedById: scanner.id,
      scannedAt,
      result,
      remark,
      createdAt: D(2026, 2, 10),
    });
  }
  await prisma.asset.updateMany({
    where: { id: { in: [...foundIds, ...misplacedSet, ...condSet] } },
    data: { lastAuditedAt: D(2026, 3, 25) },
  });

  // Nashik — IN_PROGRESS, ~40% scanned FOUND
  const nashikCycleId = randomUUID();
  await prisma.auditCycle.create({
    data: {
      id: nashikCycleId,
      name: "Half-yearly Verification Jul 2026",
      organisationId: nashik.id,
      startDate: addDays(now, -10),
      endDate: addDays(now, 20),
      status: "IN_PROGRESS",
    },
  });
  const nashikEligible = shuffle(rng, (assetsByOrg.get("NSK-APM") ?? []).filter((a) => a.status !== "DISPOSED"));
  const scannedCount = Math.floor(nashikEligible.length * 0.4);
  nashikEligible.forEach((a, idx) => {
    const scanned = idx < scannedCount;
    auditLineRows.push({
      id: randomUUID(),
      auditCycleId: nashikCycleId,
      assetId: a.id,
      expectedLocationId: a.locationId,
      scannedLocationId: scanned ? a.locationId : null,
      scannedById: scanned ? anyEmp("NSK-APM").id : null,
      scannedAt: scanned ? randDate(rng, addDays(now, -10), now) : null,
      result: scanned ? "FOUND" : null,
      createdAt: addDays(now, -10),
    });
  });
  for (let i = 0; i < auditLineRows.length; i += 500) {
    await prisma.auditLine.createMany({ data: auditLineRows.slice(i, i + 500) });
  }
  console.log(`  2 audit cycles, ${auditLineRows.length} audit lines`);

  // ── 7. procurement intents (incl. the planted DG-set pair) ───────────
  const dgsCat = ctx.categories.get("DGS")!;
  const latur = apmcByCode.get("LAT-APM")!;
  await prisma.procurementIntent.create({
    data: {
      intentNo: "PI/LAT/2026/001",
      organisationId: latur.id,
      requestedItem: "DG Set 125 kVA",
      categoryId: dgsCat.id,
      quantity: 1,
      estimatedUnitCost: 950000,
      justification: null,
      status: "AVAILABILITY_CHECKED",
      matchedIdleAssetIds: ctx.plants.idleDgIds,
      createdAt: addDays(now, -12),
    },
  });
  await prisma.procurementIntent.create({
    data: {
      intentNo: "PI/PUN/2026/001",
      organisationId: pune.id,
      requestedItem: "DG Set 125 kVA",
      categoryId: dgsCat.id,
      quantity: 1,
      estimatedUnitCost: 950000,
      status: "CONVERTED_TO_TRANSFER",
      suppressedPurchaseValue: 950000,
      outcomeNote: "Idle DG set transferred from Nashik APMC instead of new purchase",
      createdAt: addDays(now, -60),
    },
  });
  await prisma.procurementIntent.createMany({
    data: [
      {
        id: randomUUID(), intentNo: "PI/SAM/2026/001", organisationId: apmcByCode.get("SAM-APM")!.id,
        requestedItem: "Desktop Computers for e-NAM cell", categoryId: ctx.categories.get("DSK")!.id,
        quantity: 6, estimatedUnitCost: 55000, status: "DRAFT", createdAt: addDays(now, -5),
      },
      {
        id: randomUUID(), intentNo: "PI/JAL/2026/001", organisationId: apmcByCode.get("JAL-APM")!.id,
        requestedItem: "Platform Weighing Scale", categoryId: ctx.categories.get("PWS")!.id,
        quantity: 2, estimatedUnitCost: 45000, status: "APPROVED",
        justification: "No idle platform scales available within the division.", createdAt: addDays(now, -40),
      },
      {
        id: randomUUID(), intentNo: "PI/KOP/2026/001", organisationId: apmcByCode.get("KOP-APM")!.id,
        requestedItem: "CCTV Cameras for market yard", categoryId: ctx.categories.get("CCT")!.id,
        quantity: 8, estimatedUnitCost: 12000, status: "JUSTIFIED",
        justification: "Existing idle cameras are obsolete analog models.", createdAt: addDays(now, -25),
      },
    ],
  });

  // ── 8. asset status history (planted assets + a broad sample) ────────
  for (const id of ctx.plants.idleDgIds) {
    const a = ctx.assets.find((x) => x.id === id)!;
    pushHistory(a.id, null, "IN_STORE", a.purchaseDate, "Asset capitalised");
    pushHistory(a.id, "IN_STORE", "IN_USE", addDays(a.purchaseDate, randInt(rng, 7, 45)));
    pushHistory(a.id, "IN_USE", "IDLE", addDays(now, -randInt(rng, 200, 320)), "Kept as standby after grid supply augmentation");
  }
  const sampled = shuffle(rng, ctx.assets.filter((a) => !takenDisposal.has(a.id) && !ctx.plants.idleDgIds.includes(a.id))).slice(0, 900);
  for (const a of sampled) {
    pushHistory(a.id, null, "IN_STORE", a.purchaseDate, "Asset capitalised");
    if (a.status !== "IN_STORE") {
      pushHistory(a.id, "IN_STORE", a.status, addDays(a.purchaseDate, randInt(rng, 5, 60)));
    }
  }
  for (let i = 0; i < statusHistoryRows.length; i += 500) {
    await prisma.assetStatusHistory.createMany({ data: statusHistoryRows.slice(i, i + 500) });
  }
  console.log(`  ${statusHistoryRows.length} status history rows`);

  // ── 9. audit log — recent activity feed ──────────────────────────────
  const logRows: any[] = [];
  const entityPick = (): [string, string, string] => {
    const roll = rng();
    if (roll < 0.45) return ["Asset", pick(rng, ctx.assets).id, pick(rng, ["CREATE", "UPDATE", "UPDATE", "EXPORT"])];
    if (roll < 0.65) return ["WorkOrder", pick(rng, woRows).id, pick(rng, ["CREATE", "UPDATE"])];
    if (roll < 0.8) return ["Assignment", pick(rng, assignmentRows).id, "CREATE"];
    if (roll < 0.92) return ["DisposalRequest", pick(rng, requestRows).id, pick(rng, ["UPDATE", "APPROVE"])];
    return ["AuditCycle", pick(rng, [puneCycleId, nashikCycleId]), "UPDATE"];
  };
  for (let i = 0; i < 170; i++) {
    const u = pick(rng, ctx.users);
    const [entityType, entityId, action] = entityPick();
    logRows.push({
      id: randomUUID(),
      timestamp: randDate(rng, addDays(now, -30), now),
      actorId: u.id,
      actorName: u.username,
      action,
      entityType,
      entityId,
      ip: `10.20.${randInt(rng, 0, 30)}.${randInt(rng, 2, 250)}`,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      severity: "INFO",
    });
  }
  for (let i = 0; i < 30; i++) {
    const u = pick(rng, ctx.users);
    logRows.push({
      id: randomUUID(),
      timestamp: randDate(rng, addDays(now, -30), now),
      actorId: u.id,
      actorName: u.username,
      action: "LOGIN",
      entityType: "User",
      entityId: u.id,
      ip: `10.20.${randInt(rng, 0, 30)}.${randInt(rng, 2, 250)}`,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      severity: "INFO",
    });
  }
  await prisma.auditLog.createMany({ data: logRows });
  console.log(`  ${logRows.length} audit log rows`);
}

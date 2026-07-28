// AMS seed orchestrator. Run with: npx tsx prisma/seed/index.ts
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { mulberry32, type Rng } from "./rng";
import { seedOrganisations } from "./organisations";
import { seedCategories } from "./categories";
import { seedPeople } from "./people";
import { seedAssets } from "./assets";
import { seedHistory } from "./history";

// ─────────────────────── shared context types ───────────────────────

export interface OrgRec {
  id: string;
  code: string;
  name: string;
  nameMr: string;
  district: string | null;
  lat: number;
  lng: number;
}

export interface LocRec {
  id: string;
  name: string;
  nameMr: string;
  type: string;
  parentId: string | null;
}

export interface CatRec {
  id: string;
  code: string;
  name: string;
  nameMr: string;
  root: string; // root category code (equals own code for roots)
  life: number | null;
  method: "SLM" | "WDV";
  requiresCalibration: boolean;
}

export interface EmpRec {
  id: string;
  empCode: string;
  name: string;
  orgId: string;
  orgCode: string;
  designation: string;
  departmentId: string | null;
}

export interface VendorRec {
  id: string;
  name: string;
  category: string;
  isBlacklisted: boolean;
}

export interface UserRec {
  id: string;
  username: string;
  roleCode: string;
}

export interface AssetRec {
  id: string;
  assetCode: string;
  name: string;
  orgId: string;
  orgCode: string;
  catCode: string;
  root: string;
  locationId: string | null;
  departmentId: string | null;
  status: string;
  condition: string;
  criticality: string;
  purchaseDate: Date;
  purchaseYear: number;
  purchaseCost: number;
  capitalisedValue: number;
  currentBookValue: number;
}

export interface Ctx {
  now: Date;
  rng: Rng;
  msamb: OrgRec;
  divisions: OrgRec[];
  apmcs: OrgRec[];
  /** apmcCode -> location nodes for that APMC */
  locations: Map<string, LocRec[]>;
  /** department code -> id */
  departments: Map<string, string>;
  /** category code -> record */
  categories: Map<string, CatRec>;
  employees: EmpRec[];
  vendors: VendorRec[];
  users: UserRec[];
  assets: AssetRec[];
  /** `${orgId}|${catCode}` -> highest seeded sequence number for year 2026 */
  assetSeq2026: Map<string, number>;
  plants: {
    idleDgIds: string[];
    calibOverdueWbIds: string[]; // [pune, kolhapur]
    warrantyWindowIds: string[];
    repairHogIds: string[];
  };
}

// ───────────────────────────── wipe ─────────────────────────────

async function wipe(prisma: PrismaClient) {
  // FK-safe order: children first. Self-FKs are ON DELETE SET NULL, so
  // wholesale deleteMany on those tables is safe.
  const steps: Array<[string, () => Promise<unknown>]> = [
    ["Notification", () => prisma.notification.deleteMany()],
    ["AuditLog", () => prisma.auditLog.deleteMany()],
    ["SparePartConsumption", () => prisma.sparePartConsumption.deleteMany()],
    ["WorkOrderChecklistItem", () => prisma.workOrderChecklistItem.deleteMany()],
    ["WorkOrder", () => prisma.workOrder.deleteMany()],
    ["SparePart", () => prisma.sparePart.deleteMany()],
    ["MaintenanceSchedule", () => prisma.maintenanceSchedule.deleteMany()],
    ["AuditLine", () => prisma.auditLine.deleteMany()],
    ["AuditCycle", () => prisma.auditCycle.deleteMany()],
    ["DisposalRealisation", () => prisma.disposalRealisation.deleteMany()],
    ["DisposalApproval", () => prisma.disposalApproval.deleteMany()],
    ["DisposalItem", () => prisma.disposalItem.deleteMany()],
    ["DisposalRequest", () => prisma.disposalRequest.deleteMany()],
    ["ProcurementIntent", () => prisma.procurementIntent.deleteMany()],
    ["DepreciationEntry", () => prisma.depreciationEntry.deleteMany()],
    ["GatePass", () => prisma.gatePass.deleteMany()],
    ["Transfer", () => prisma.transfer.deleteMany()],
    ["Assignment", () => prisma.assignment.deleteMany()],
    ["AssetStatusHistory", () => prisma.assetStatusHistory.deleteMany()],
    ["AssetAttachment", () => prisma.assetAttachment.deleteMany()],
    ["Asset", () => prisma.asset.deleteMany()],
    ["User", () => prisma.user.deleteMany()],
    ["RolePermission", () => prisma.rolePermission.deleteMany()],
    ["Permission", () => prisma.permission.deleteMany()],
    ["Role", () => prisma.role.deleteMany()],
    ["Employee", () => prisma.employee.deleteMany()],
    ["Vendor", () => prisma.vendor.deleteMany()],
    ["AssetCategory", () => prisma.assetCategory.deleteMany()],
    ["LocationNode", () => prisma.locationNode.deleteMany()],
    ["Department", () => prisma.department.deleteMany()],
    ["Organisation", () => prisma.organisation.deleteMany()],
    ["FinancialYear", () => prisma.financialYear.deleteMany()],
    ["NumberSeries", () => prisma.numberSeries.deleteMany()],
    ["Setting", () => prisma.setting.deleteMany()],
  ];
  for (const [name, fn] of steps) {
    await fn().catch((e: unknown) => {
      throw new Error(`Wipe failed at ${name}: ${e}`);
    });
  }
  console.log("  all tables emptied");
}

// ─────────────────────────── verification ───────────────────────────

async function verify(prisma: PrismaClient, ctx: Ctx) {
  const now = new Date();
  const in5 = new Date(now.getTime() + 5 * 86_400_000);
  const in45 = new Date(now.getTime() + 45 * 86_400_000);

  const [assets, employees, workOrders, auditLines, disposals, vendors, users, schedules, assignments] =
    await Promise.all([
      prisma.asset.count(),
      prisma.employee.count(),
      prisma.workOrder.count(),
      prisma.auditLine.count(),
      prisma.disposalRequest.count(),
      prisma.vendor.count(),
      prisma.user.count(),
      prisma.maintenanceSchedule.count(),
      prisma.assignment.count(),
    ]);

  const idleDg = await prisma.asset.count({
    where: { status: "IDLE", category: { code: "DGS" } },
  });
  const overduePm = await prisma.maintenanceSchedule.count({
    where: { type: "PREVENTIVE", isActive: true, nextDueDate: { lt: now } },
  });
  const overdueCal = await prisma.maintenanceSchedule.count({
    where: { type: "CALIBRATION", isActive: true, nextDueDate: { lt: now } },
  });
  const notFound = await prisma.auditLine.count({
    where: { result: "NOT_FOUND", auditCycle: { status: "CLOSED" } },
  });
  const warranty45 = await prisma.asset.count({
    where: { warrantyEnd: { gte: in5, lte: in45 } },
  });
  const hogs: Array<{ n: bigint }> = await prisma.$queryRaw`
    SELECT COUNT(*) AS n FROM (
      SELECT w.assetId, SUM(w.totalCost) AS s
      FROM WorkOrder w WHERE w.status = 'COMPLETED' AND w.totalCost IS NOT NULL
      GROUP BY w.assetId
    ) t JOIN Asset a ON a.id = t.assetId
    WHERE a.currentBookValue IS NOT NULL AND t.s > 0.6 * a.currentBookValue`;
  const hogCount = Number(hogs[0]?.n ?? 0);
  const fyRealised: Array<{ total: number | null }> = await prisma.$queryRaw`
    SELECT SUM(realisedAmount) AS total FROM DisposalRealisation
    WHERE saleDate >= '2026-04-01' AND saleDate < '2027-04-01'`;

  console.log("\n── Verification ──────────────────────────────");
  console.log(`  assets:            ${assets}`);
  console.log(`  employees:         ${employees}`);
  console.log(`  vendors:           ${vendors}`);
  console.log(`  users:             ${users}`);
  console.log(`  workOrders:        ${workOrders}`);
  console.log(`  schedules:         ${schedules}`);
  console.log(`  assignments:       ${assignments}`);
  console.log(`  auditLines:        ${auditLines}`);
  console.log(`  disposalRequests:  ${disposals}`);
  console.log(`  scrap realised FY 2026-27: ₹${Number(fyRealised[0]?.total ?? 0).toLocaleString("en-IN")}`);

  const checks: Array<[string, number, number]> = [
    ["idle DG sets", idleDg, 3],
    ["overdue PREVENTIVE schedules", overduePm, 12],
    ["overdue CALIBRATION schedules", overdueCal, 2],
    ["NOT_FOUND lines in closed cycle", notFound, 6],
    ["warranties expiring in 5-45 days", warranty45, 15],
    ["repair cost > 60% of book value", hogCount, 8],
  ];
  let failed = false;
  for (const [label, got, want] of checks) {
    const ok = got === want;
    if (!ok) failed = true;
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}: ${got} (expected ${want})`);
  }
  if (failed) throw new Error("Planted-number verification failed — see FAIL lines above.");
  console.log("  all planted numbers exact ✔");
}

// ───────────────────────────── main ─────────────────────────────

const prisma = new PrismaClient();

async function main() {
  const t0 = Date.now();
  const ctx: Ctx = {
    now: new Date(),
    rng: mulberry32(20260728),
    msamb: null as unknown as OrgRec,
    divisions: [],
    apmcs: [],
    locations: new Map(),
    departments: new Map(),
    categories: new Map(),
    employees: [],
    vendors: [],
    users: [],
    assets: [],
    assetSeq2026: new Map(),
    plants: { idleDgIds: [], calibOverdueWbIds: [], warrantyWindowIds: [], repairHogIds: [] },
  };

  console.log("Wiping existing data…");
  await wipe(prisma);

  console.log("Seeding organisations, locations, departments…");
  await seedOrganisations(prisma, ctx);
  console.log(`  ${1 + ctx.divisions.length + ctx.apmcs.length} organisations, ` +
    `${[...ctx.locations.values()].reduce((s, l) => s + l.length, 0)} locations, ${ctx.departments.size} departments`);

  console.log("Seeding asset categories…");
  await seedCategories(prisma, ctx);
  console.log(`  ${ctx.categories.size} categories`);

  console.log("Seeding employees, vendors, roles, users…");
  await seedPeople(prisma, ctx);
  console.log(`  ${ctx.employees.length} employees, ${ctx.vendors.length} vendors, ${ctx.users.length} users`);

  console.log("Seeding assets…");
  await seedAssets(prisma, ctx);
  console.log(`  ${ctx.assets.length} assets`);

  console.log("Seeding history (assignments, WOs, schedules, audits, disposals, FYs)…");
  await seedHistory(prisma, ctx);

  await verify(prisma, ctx);
  console.log(`\nSeed completed in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

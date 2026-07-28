import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAssetCode } from "@/lib/numbering";
import { newShortId, assetShortUrl } from "@/lib/qr";
import { writeAuditLog } from "@/lib/audit";
import { getWorkDate, validateTransactionDate } from "@/lib/period";

const MAX_ROWS = 2000;
const STATUSES = ["IN_STORE", "ASSIGNED", "IN_USE", "UNDER_MAINTENANCE", "IDLE"];
const CONDITIONS = ["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"];
const CRITICALITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];
const FUNDING = ["STATE_PLAN", "CENTRAL_SCHEME", "APMC_OWN_FUND", "RKVY", "AMRUT", "CSR", "OTHER"];

type ParsedRow = {
  rowNo: number;
  errors: string[];
  data: Record<string, unknown>;
};

function cellStr(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && "text" in (v as object)) return String((v as { text: string }).text).trim();
  if (v instanceof Date) return v.toISOString();
  return String(v).trim();
}

function parseDDMMYYYY(s: string): Date | null {
  if (!s) return null;
  const iso = new Date(s);
  if (s.includes("T") && !Number.isNaN(iso.getTime())) return iso;
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return Number.isNaN(d.getTime()) ? null : d;
}

// Excel import with dry-run and commit (§5.1). mode=dryrun returns row-level
// errors; mode=commit creates assets only when every row is valid.
export async function POST(req: NextRequest) {
  const auth = await requireAuth("asset.import");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const mode = req.nextUrl.searchParams.get("mode") === "commit" ? "commit" : "dryrun";

  const workDate = await getWorkDate(user.id);
  const dateCheck = await validateTransactionDate(workDate);
  if (!dateCheck.ok) {
    return NextResponse.json(
      dateCheck.code === "FY_LOCKED"
        ? { error: "FY_LOCKED", fy: dateCheck.fy }
        : { error: "DATE_LOCKED", date: dateCheck.date.toISOString() },
      { status: 422 }
    );
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large (max 10 MB)" }, { status: 400 });
  }

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ error: "Not a valid .xlsx file" }, { status: 400 });
  }
  const ws = wb.getWorksheet("Assets") ?? wb.worksheets[0];
  if (!ws) return NextResponse.json({ error: "Empty workbook" }, { status: 400 });

  const [categories, orgs, departments, vendors] = await Promise.all([
    db.assetCategory.findMany({ where: { deletedAt: null }, select: { id: true, code: true, defaultUsefulLifeYears: true, defaultDepreciationMethod: true } }),
    db.organisation.findMany({
      where: { deletedAt: null, type: "APMC", ...(orgIds ? { id: { in: orgIds } } : {}) },
      select: { id: true, code: true },
    }),
    db.department.findMany({ where: { deletedAt: null }, select: { id: true, code: true } }),
    db.vendor.findMany({ where: { deletedAt: null }, select: { id: true, name: true } }),
  ]);
  const catByCode = new Map(categories.map((c) => [c.code.toUpperCase(), c]));
  const orgByCode = new Map(orgs.map((o) => [o.code.toUpperCase(), o]));
  const deptByCode = new Map(departments.map((d) => [d.code.toUpperCase(), d]));
  const vendorByName = new Map(vendors.map((v) => [v.name.toLowerCase(), v]));

  // Locations per org, matched by name
  const locations = await db.locationNode.findMany({
    where: { deletedAt: null, ...(orgIds ? { organisationId: { in: orgIds } } : {}) },
    select: { id: true, name: true, organisationId: true },
  });
  const locByOrgAndName = new Map(
    locations.map((l) => [`${l.organisationId}|${l.name.toLowerCase()}`, l])
  );

  const rows: ParsedRow[] = [];
  ws.eachRow((row, rowNo) => {
    if (rowNo === 1) return; // header
    if (rows.length >= MAX_ROWS) return;
    const get = (col: number) => cellStr(row.getCell(col).value);
    const allEmpty = Array.from({ length: 20 }, (_, i) => get(i + 1)).every((v) => !v);
    if (allEmpty) return;

    const errors: string[] = [];
    const name = get(1);
    const nameMr = get(2);
    const categoryCode = get(3).toUpperCase();
    const apmcCode = get(4).toUpperCase();
    const locationName = get(5);
    const departmentCode = get(6).toUpperCase();
    const status = (get(7) || "IN_STORE").toUpperCase();
    const condition = (get(8) || "GOOD").toUpperCase();
    const criticality = (get(9) || "MEDIUM").toUpperCase();
    const serialNo = get(10) || null;
    const model = get(11) || null;
    const manufacturer = get(12) || null;
    const purchaseDateStr = get(13);
    const purchaseCostStr = get(14);
    const gstStr = get(15);
    const vendorName = get(16);
    const fundingSource = (get(17) || "APMC_OWN_FUND").toUpperCase();
    const warrantyEndStr = get(18);
    const usefulLifeStr = get(19);
    const depMethod = (get(20) || "").toUpperCase();

    if (!name || name.length < 2) errors.push("Name is required");
    if (!nameMr) errors.push("NameMarathi is required");
    const cat = catByCode.get(categoryCode);
    if (!cat) errors.push(`Unknown CategoryCode "${categoryCode}"`);
    const org = orgByCode.get(apmcCode);
    if (!org) errors.push(`Unknown or out-of-scope APMCCode "${apmcCode}"`);
    const dept = departmentCode ? deptByCode.get(departmentCode) : null;
    if (departmentCode && !dept) errors.push(`Unknown DepartmentCode "${departmentCode}"`);
    if (!STATUSES.includes(status)) errors.push(`Invalid Status "${status}"`);
    if (!CONDITIONS.includes(condition)) errors.push(`Invalid Condition "${condition}"`);
    if (!CRITICALITIES.includes(criticality)) errors.push(`Invalid Criticality "${criticality}"`);
    if (!FUNDING.includes(fundingSource)) errors.push(`Invalid FundingSource "${fundingSource}"`);
    const purchaseDate = purchaseDateStr ? parseDDMMYYYY(purchaseDateStr) : null;
    if (purchaseDateStr && !purchaseDate) errors.push(`Invalid PurchaseDate "${purchaseDateStr}" (use DD/MM/YYYY)`);
    const warrantyEnd = warrantyEndStr ? parseDDMMYYYY(warrantyEndStr) : null;
    if (warrantyEndStr && !warrantyEnd) errors.push(`Invalid WarrantyEnd "${warrantyEndStr}"`);
    const purchaseCost = purchaseCostStr ? Number(purchaseCostStr) : null;
    if (purchaseCostStr && (Number.isNaN(purchaseCost) || purchaseCost! < 0)) errors.push("Invalid PurchaseCost");
    const gstAmount = gstStr ? Number(gstStr) : null;
    if (gstStr && Number.isNaN(gstAmount)) errors.push("Invalid GSTAmount");
    const usefulLife = usefulLifeStr ? parseInt(usefulLifeStr, 10) : null;
    if (usefulLifeStr && (Number.isNaN(usefulLife) || usefulLife! < 1)) errors.push("Invalid UsefulLifeYears");
    if (depMethod && !["SLM", "WDV"].includes(depMethod)) errors.push(`Invalid DepreciationMethod "${depMethod}"`);
    const vendor = vendorName ? vendorByName.get(vendorName.toLowerCase()) : null;
    if (vendorName && !vendor) errors.push(`Unknown VendorName "${vendorName}"`);
    const location =
      org && locationName ? locByOrgAndName.get(`${org.id}|${locationName.toLowerCase()}`) : null;
    if (locationName && org && !location) errors.push(`Unknown LocationName "${locationName}" in ${apmcCode}`);

    rows.push({
      rowNo,
      errors,
      data: {
        name, nameMr,
        categoryId: cat?.id, categoryCode,
        organisationId: org?.id, apmcCode,
        locationId: location?.id ?? null,
        departmentId: dept?.id ?? null,
        status, condition, criticality,
        serialNo, model, manufacturer,
        purchaseDate, purchaseCost, gstAmount,
        vendorId: vendor?.id ?? null,
        fundingSource,
        warrantyEnd,
        usefulLifeYears: usefulLife ?? cat?.defaultUsefulLifeYears ?? null,
        depreciationMethod: depMethod || cat?.defaultDepreciationMethod || "SLM",
      },
    });
  });

  const errorRows = rows.filter((r) => r.errors.length > 0);
  const summary = {
    totalRows: rows.length,
    validRows: rows.length - errorRows.length,
    errorRows: errorRows.map((r) => ({ rowNo: r.rowNo, errors: r.errors })),
  };

  if (mode === "dryrun") {
    return NextResponse.json({ mode, ...summary });
  }

  if (errorRows.length > 0) {
    return NextResponse.json(
      { error: "Cannot commit with row errors — run dry-run and fix the file", ...summary },
      { status: 422 }
    );
  }
  if (rows.length === 0) {
    return NextResponse.json({ error: "No data rows found" }, { status: 400 });
  }

  const created: string[] = [];
  for (const row of rows) {
    const d = row.data as any;
    const year = (d.purchaseDate ?? workDate).getFullYear();
    const assetCode = await nextAssetCode(d.apmcCode, d.categoryCode, d.organisationId, year);
    const shortId = newShortId();
    const asset = await db.asset.create({
      data: {
        assetCode,
        shortId,
        qrPayload: assetShortUrl(shortId),
        name: d.name,
        nameMr: d.nameMr,
        categoryId: d.categoryId,
        organisationId: d.organisationId,
        locationId: d.locationId,
        departmentId: d.departmentId,
        status: d.status,
        condition: d.condition,
        criticality: d.criticality,
        serialNo: d.serialNo,
        model: d.model,
        manufacturer: d.manufacturer,
        purchaseDate: d.purchaseDate,
        purchaseCost: d.purchaseCost,
        gstAmount: d.gstAmount,
        capitalisedValue:
          d.purchaseCost != null ? d.purchaseCost + (d.gstAmount ?? 0) : null,
        currentBookValue: d.purchaseCost != null ? d.purchaseCost + (d.gstAmount ?? 0) : null,
        vendorId: d.vendorId,
        fundingSource: d.fundingSource,
        warrantyEnd: d.warrantyEnd,
        usefulLifeYears: d.usefulLifeYears,
        depreciationMethod: d.depreciationMethod,
        createdById: user.id,
        lastMovementAt: workDate,
      },
    });
    created.push(asset.id);
  }

  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "IMPORT",
    entityType: "Asset",
    entityId: "bulk",
    after: { count: created.length, fileName: file.name },
  });

  return NextResponse.json({ mode, imported: created.length, ids: created });
}

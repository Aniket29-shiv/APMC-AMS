import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { assetListQuerySchema, parseSort } from "@/lib/validators/asset";
import { assetListWhere } from "@/lib/asset-query";
import { writeAuditLog } from "@/lib/audit";
import { formatDateIN } from "@/lib/format";

const EXPORT_CAP = 10_000;

export async function GET(req: NextRequest) {
  const auth = await requireAuth("asset.export");
  if (auth instanceof NextResponse) return auth;

  const parsed = assetListQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid query" }, { status: 400 });

  const where = assetListWhere(parsed.data, auth.orgIds);
  const rows = await db.asset.findMany({
    where,
    orderBy: parseSort(parsed.data.sort),
    take: EXPORT_CAP,
    include: {
      category: { select: { name: true } },
      organisation: { select: { name: true, code: true } },
      location: { select: { name: true } },
      department: { select: { name: true } },
      vendor: { select: { name: true } },
    },
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "AMS — MSAMB";
  const ws = wb.addWorksheet("Asset Register", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  ws.columns = [
    { header: "Asset Code", key: "code", width: 26 },
    { header: "Name", key: "name", width: 32 },
    { header: "Name (Marathi)", key: "nameMr", width: 32 },
    { header: "Category", key: "category", width: 24 },
    { header: "APMC", key: "apmc", width: 30 },
    { header: "Location", key: "location", width: 24 },
    { header: "Department", key: "department", width: 16 },
    { header: "Status", key: "status", width: 18 },
    { header: "Condition", key: "condition", width: 14 },
    { header: "Serial No.", key: "serialNo", width: 20 },
    { header: "Model", key: "model", width: 18 },
    { header: "Manufacturer", key: "manufacturer", width: 18 },
    { header: "Purchase Date", key: "purchaseDate", width: 14 },
    { header: "Purchase Cost (₹)", key: "purchaseCost", width: 16 },
    { header: "Capitalised Value (₹)", key: "capitalisedValue", width: 18 },
    { header: "Book Value (₹)", key: "bookValue", width: 16 },
    { header: "Vendor", key: "vendor", width: 28 },
    { header: "Warranty End", key: "warrantyEnd", width: 14 },
    { header: "Funding Source", key: "fundingSource", width: 16 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1B3A6B" },
  };
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

  for (const a of rows) {
    ws.addRow({
      code: a.assetCode,
      name: a.name,
      nameMr: a.nameMr,
      category: a.category.name,
      apmc: a.organisation.name,
      location: a.location?.name ?? "",
      department: a.department?.name ?? "",
      status: a.status,
      condition: a.condition,
      serialNo: a.serialNo ?? "",
      model: a.model ?? "",
      manufacturer: a.manufacturer ?? "",
      purchaseDate: a.purchaseDate ? formatDateIN(a.purchaseDate) : "",
      purchaseCost: a.purchaseCost ? Number(a.purchaseCost) : null,
      capitalisedValue: a.capitalisedValue ? Number(a.capitalisedValue) : null,
      bookValue: a.currentBookValue ? Number(a.currentBookValue) : null,
      vendor: a.vendor?.name ?? "",
      warrantyEnd: a.warrantyEnd ? formatDateIN(a.warrantyEnd) : "",
      fundingSource: a.fundingSource,
    });
  }
  (["purchaseCost", "capitalisedValue", "bookValue"] as const).forEach((key) => {
    ws.getColumn(key).numFmt = "#,##,##0";
  });

  const buffer = await wb.xlsx.writeBuffer();

  await writeAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.name,
    action: "EXPORT",
    entityType: "AssetRegister",
    entityId: "xlsx",
    after: { rows: rows.length, filters: parsed.data },
  });

  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="asset-register-${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}

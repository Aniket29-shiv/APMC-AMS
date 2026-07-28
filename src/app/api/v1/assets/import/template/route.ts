import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";

export async function GET() {
  const auth = await requireAuth("asset.import");
  if (auth instanceof NextResponse) return auth;

  const [categories, orgs, departments] = await Promise.all([
    db.assetCategory.findMany({ where: { deletedAt: null }, select: { code: true, name: true, parentId: true } }),
    db.organisation.findMany({
      where: { deletedAt: null, type: "APMC", ...(auth.orgIds ? { id: { in: auth.orgIds } } : {}) },
      select: { code: true, name: true },
    }),
    db.department.findMany({ where: { deletedAt: null }, select: { code: true, name: true } }),
  ]);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Assets");
  ws.columns = [
    { header: "Name*", key: "name", width: 30 },
    { header: "NameMarathi*", key: "nameMr", width: 30 },
    { header: "CategoryCode*", key: "categoryCode", width: 14 },
    { header: "APMCCode*", key: "apmcCode", width: 12 },
    { header: "LocationName", key: "locationName", width: 22 },
    { header: "DepartmentCode", key: "departmentCode", width: 14 },
    { header: "Status", key: "status", width: 14 },
    { header: "Condition", key: "condition", width: 12 },
    { header: "Criticality", key: "criticality", width: 12 },
    { header: "SerialNo", key: "serialNo", width: 18 },
    { header: "Model", key: "model", width: 16 },
    { header: "Manufacturer", key: "manufacturer", width: 16 },
    { header: "PurchaseDate (DD/MM/YYYY)", key: "purchaseDate", width: 22 },
    { header: "PurchaseCost", key: "purchaseCost", width: 14 },
    { header: "GSTAmount", key: "gstAmount", width: 12 },
    { header: "VendorName", key: "vendorName", width: 26 },
    { header: "FundingSource", key: "fundingSource", width: 16 },
    { header: "WarrantyEnd (DD/MM/YYYY)", key: "warrantyEnd", width: 22 },
    { header: "UsefulLifeYears", key: "usefulLifeYears", width: 14 },
    { header: "DepreciationMethod", key: "depreciationMethod", width: 16 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.addRow({
    name: "Platform Weighing Scale 500kg",
    nameMr: "प्लॅटफॉर्म वजन काटा ५०० किलो",
    categoryCode: categories.find((c) => c.parentId)?.code ?? "PWS",
    apmcCode: orgs[0]?.code ?? "PUN-GLT",
    locationName: "Main Auction Hall",
    departmentCode: "WBR",
    status: "IN_USE",
    condition: "GOOD",
    criticality: "MEDIUM",
    serialNo: "EX-0001",
    model: "DS-450",
    manufacturer: "Essae",
    purchaseDate: "15/06/2024",
    purchaseCost: 42000,
    gstAmount: 7560,
    vendorName: "",
    fundingSource: "APMC_OWN_FUND",
    warrantyEnd: "14/06/2026",
    usefulLifeYears: 10,
    depreciationMethod: "WDV",
  });

  const ref = wb.addWorksheet("Reference");
  ref.addRow(["Category codes"]).font = { bold: true };
  categories.filter((c) => c.parentId).forEach((c) => ref.addRow([c.code, c.name]));
  ref.addRow([]);
  ref.addRow(["APMC codes"]).font = { bold: true };
  orgs.forEach((o) => ref.addRow([o.code, o.name]));
  ref.addRow([]);
  ref.addRow(["Department codes"]).font = { bold: true };
  departments.forEach((d) => ref.addRow([d.code, d.name]));
  ref.addRow([]);
  ref.addRow(["Status values", "IN_STORE, ASSIGNED, IN_USE, UNDER_MAINTENANCE, IDLE"]);
  ref.addRow(["Condition values", "NEW, GOOD, FAIR, POOR, UNSERVICEABLE"]);
  ref.addRow(["Criticality values", "CRITICAL, HIGH, MEDIUM, LOW"]);
  ref.addRow(["FundingSource values", "STATE_PLAN, CENTRAL_SCHEME, APMC_OWN_FUND, RKVY, AMRUT, CSR, OTHER"]);
  ref.addRow(["DepreciationMethod", "SLM, WDV"]);

  const buffer = await wb.xlsx.writeBuffer();
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="ams-asset-import-template.xlsx"',
    },
  });
}

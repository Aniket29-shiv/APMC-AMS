import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireAuth } from "@/lib/auth/tenant";
import { computeFar } from "@/lib/far";
import { writeAuditLog } from "@/lib/audit";
import { financialYearOf } from "@/lib/format";

// Fixed Asset Register export in the auditor format (§5.8)
export async function GET(req: NextRequest) {
  const auth = await requireAuth("report.export");
  if (auth instanceof NextResponse) return auth;

  const fy = req.nextUrl.searchParams.get("fy") ?? financialYearOf(new Date());
  const orgFilter = req.nextUrl.searchParams.get("orgId") ?? undefined;
  const { rows, totals } = await computeFar({ fyCode: fy, orgIds: auth.orgIds, orgFilter });

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`FAR ${fy}`);
  ws.columns = [
    { header: "Category", key: "category", width: 30 },
    { header: "Opening Gross Block", key: "openingGross", width: 20 },
    { header: "Additions", key: "additions", width: 16 },
    { header: "Deletions", key: "deletions", width: 16 },
    { header: "Closing Gross Block", key: "closingGross", width: 20 },
    { header: "Opening Acc. Dep.", key: "openingDep", width: 18 },
    { header: "Dep. for the Year", key: "depYear", width: 18 },
    { header: "Closing Acc. Dep.", key: "closingDep", width: 18 },
    { header: "Net Block", key: "netBlock", width: 18 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1B3A6B" } };
  for (const row of rows) ws.addRow(row);
  const totalRow = ws.addRow({ ...totals, category: "TOTAL" });
  totalRow.font = { bold: true };
  for (let col = 2; col <= 9; col++) ws.getColumn(col).numFmt = "#,##,##0";

  const buffer = await wb.xlsx.writeBuffer();
  await writeAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.name,
    action: "EXPORT",
    entityType: "FAR",
    entityId: fy,
  });
  return new NextResponse(buffer as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="fixed-asset-register-${fy}.xlsx"`,
    },
  });
}

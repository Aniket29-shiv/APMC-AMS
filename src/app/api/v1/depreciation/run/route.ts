import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { computeSchedule } from "@/lib/depreciation";
import { getActiveFy } from "@/lib/period";
import { writeAuditLog } from "@/lib/audit";

// Depreciation run (§5.8): recompute current book values and write the
// active-FY DepreciationEntry per asset.
export async function POST() {
  const auth = await requireAuth("fy.lock");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const fy = await getActiveFy();
  const assets = await db.asset.findMany({
    where: {
      deletedAt: null,
      status: { notIn: ["DISPOSED", "WRITTEN_OFF"] },
      purchaseDate: { not: null },
      usefulLifeYears: { not: null },
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    select: {
      id: true,
      purchaseDate: true,
      purchaseCost: true,
      capitalisedValue: true,
      salvageValue: true,
      usefulLifeYears: true,
      depreciationMethod: true,
    },
  });

  let updated = 0;
  for (const asset of assets) {
    const cost = Number(asset.capitalisedValue ?? asset.purchaseCost ?? 0);
    if (cost <= 0) continue;
    const schedule = computeSchedule({
      cost,
      salvage: Number(asset.salvageValue ?? 0),
      method: asset.depreciationMethod,
      usefulLifeYears: asset.usefulLifeYears!,
      purchaseDate: asset.purchaseDate!,
    });
    if (!schedule.length) continue;
    const last = schedule[schedule.length - 1];
    await db.asset.update({
      where: { id: asset.id },
      data: { currentBookValue: last.closing, updatedById: user.id },
    });
    const fyRow = schedule.find((s) => s.fy === fy.code);
    if (fyRow) {
      await db.depreciationEntry.upsert({
        where: { assetId_periodMonth: { assetId: asset.id, periodMonth: fy.startDate } },
        create: {
          assetId: asset.id,
          financialYear: fy.code,
          periodMonth: fy.startDate,
          openingValue: fyRow.opening,
          depreciation: fyRow.depreciation,
          closingValue: fyRow.closing,
          method: asset.depreciationMethod,
        },
        update: {
          openingValue: fyRow.opening,
          depreciation: fyRow.depreciation,
          closingValue: fyRow.closing,
        },
      });
    }
    updated++;
  }

  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "UPDATE",
    entityType: "DepreciationRun",
    entityId: fy.code,
    after: { updated },
  });
  return NextResponse.json({ ok: true, updated });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAvailableNumber } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";
import { getWorkDate, validateTransactionDate } from "@/lib/period";

const returnSchema = z.object({
  returnCondition: z.enum(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"]),
  remarks: z.string().max(1000).nullish(),
});

// Condition triggering an automatic breakdown work order on return (§5.2)
const AUTO_WO_CONDITIONS = ["POOR", "UNSERVICEABLE"];

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("assignment.return");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = returnSchema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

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

  const assignment = await db.assignment.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      returnedAt: null,
      ...(orgIds ? { asset: { organisationId: { in: orgIds } } } : {}),
    },
    include: { asset: { include: { organisation: { select: { code: true } } } } },
  });
  if (!assignment) return NextResponse.json({ error: "Active assignment not found" }, { status: 404 });

  const { returnCondition, remarks } = body.data;
  const asset = assignment.asset;

  await db.assignment.update({
    where: { id: assignment.id },
    data: {
      returnedAt: workDate,
      returnCondition,
      remarks: remarks ?? assignment.remarks,
      updatedById: user.id,
    },
  });

  // Auto-raise a breakdown WO when the asset comes back in bad shape (§5.2)
  let woNumber: string | null = null;
  const raiseWo = AUTO_WO_CONDITIONS.includes(returnCondition);
  if (raiseWo) {
    const year = workDate.getFullYear();
    woNumber = await nextAvailableNumber(
      `WO:${year}`,
      { organisationId: asset.organisationId, padding: 4 },
      (n) => `WO/${asset.organisation.code}/${year}/${n}`,
      async (full) => !(await db.workOrder.findUnique({ where: { woNumber: full } }))
    );
    // Warranty/AMC awareness (§5.4): if covered, cost is chargeable to the vendor
    const underCover =
      (asset.warrantyEnd && asset.warrantyEnd > workDate) ||
      (asset.amcEnd && asset.amcEnd > workDate);
    await db.workOrder.create({
      data: {
        woNumber,
        assetId: asset.id,
        type: "BREAKDOWN",
        priority: asset.criticality === "CRITICAL" ? "CRITICAL" : "HIGH",
        reportedById: user.id,
        reportedAt: workDate,
        description: `Auto-raised on return in ${returnCondition} condition (memo ${assignment.memoNo ?? "—"})`,
        vendorId: underCover ? asset.vendorId : null,
        chargeableToVendor: !!underCover,
        status: "OPEN",
        createdById: user.id,
      },
    });
  }

  const newStatus = raiseWo ? "UNDER_MAINTENANCE" : "IN_STORE";
  await db.asset.update({
    where: { id: asset.id },
    data: {
      status: newStatus,
      condition: returnCondition,
      lastMovementAt: workDate,
      updatedById: user.id,
    },
  });
  await db.assetStatusHistory.create({
    data: {
      assetId: asset.id,
      fromStatus: asset.status,
      toStatus: newStatus,
      reason: `Returned in ${returnCondition} condition${woNumber ? ` — ${woNumber} raised` : ""}`,
      actorId: user.id,
    },
  });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "RETURN",
    entityType: "Assignment",
    entityId: assignment.id,
    after: { returnCondition, woNumber },
  });

  return NextResponse.json({ ok: true, woNumber });
}

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { writeAuditLog } from "@/lib/audit";

// Close a cycle (§5.5): unscanned → NOT_FOUND, misplaced assets get their
// location updated (closing the cycle is the approval), reconciliation ready.
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("audit.close");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const cycle = await db.auditCycle.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      status: "IN_PROGRESS",
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
  });
  if (!cycle) return NextResponse.json({ error: "Cycle not found or not in progress" }, { status: 404 });

  const notFound = await db.auditLine.updateMany({
    where: { auditCycleId: cycle.id, scannedAt: null },
    data: { result: "NOT_FOUND" },
  });

  const misplaced = await db.auditLine.findMany({
    where: { auditCycleId: cycle.id, result: "MISPLACED", scannedLocationId: { not: null } },
    select: { assetId: true, scannedLocationId: true },
  });
  for (const line of misplaced) {
    await db.asset.update({
      where: { id: line.assetId },
      data: { locationId: line.scannedLocationId, updatedById: user.id },
    });
  }

  await db.auditCycle.update({
    where: { id: cycle.id },
    data: { status: "CLOSED", closedById: user.id, closedAt: new Date() },
  });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "UPDATE",
    entityType: "AuditCycle",
    entityId: cycle.id,
    after: { closed: true, markedNotFound: notFound.count, relocated: misplaced.length },
    severity: notFound.count > 0 ? "WARNING" : "INFO",
  });

  return NextResponse.json({ ok: true, markedNotFound: notFound.count, relocated: misplaced.length });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAvailableNumber } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";
import { getWorkDate, validateTransactionDate } from "@/lib/period";
import {
  TRANSFER_ACTIONS,
  canTransition,
  needsDiscrepancyNote,
  type TransferAction,
} from "@/lib/transfer-flow";

const actionSchema = z.object({
  action: z.enum(["approve", "reject", "dispatch", "receive"]),
  condition: z.enum(["NEW", "GOOD", "FAIR", "POOR", "UNSERVICEABLE"]).nullish(),
  toLocationId: z.string().uuid().nullish(),
  discrepancyNote: z.string().max(1000).nullish(),
  remarks: z.string().max(1000).nullish(),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = actionSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const { action, condition, toLocationId, discrepancyNote } = body.data;
  const meta = TRANSFER_ACTIONS[action as TransferAction];

  if (!user.permissions.includes(meta.permission)) {
    return NextResponse.json({ error: "Forbidden", permission: meta.permission }, { status: 403 });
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

  const transfer = await db.transfer.findFirst({
    where: { id: params.id, deletedAt: null },
    include: {
      asset: { include: { organisation: { select: { code: true } } } },
      gatePass: true,
    },
  });
  if (!transfer) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Side-of-transfer scoping: approvers/dispatchers act for the sending org,
  // receivers for the receiving org (state scope covers both).
  const sideOrg = meta.side === "from" ? transfer.fromOrgId : transfer.toOrgId;
  if (orgIds !== null && !orgIds.includes(sideOrg)) {
    return NextResponse.json({ error: "Out of scope for this action" }, { status: 403 });
  }
  if (!canTransition(transfer.status, action as TransferAction)) {
    return NextResponse.json({ error: "INVALID_STATE", status: transfer.status }, { status: 422 });
  }

  const asset = transfer.asset;

  if (action === "approve" || action === "reject") {
    await db.transfer.update({
      where: { id: transfer.id },
      data: { status: meta.to as any, approvedById: user.id, updatedById: user.id },
    });
  }

  let gatePassNo: string | null = transfer.gatePass?.gatePassNo ?? null;
  if (action === "dispatch") {
    const year = workDate.getFullYear();
    gatePassNo = await nextAvailableNumber(
      `GATEPASS:${year}`,
      { organisationId: transfer.fromOrgId, padding: 4 },
      (n) => `GP/${asset.organisation.code}/${year}/${n}`,
      async (full) => !(await db.gatePass.findUnique({ where: { gatePassNo: full } }))
    );
    const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    await db.transfer.update({
      where: { id: transfer.id },
      data: {
        status: "IN_TRANSIT",
        dispatchedAt: workDate,
        dispatchCondition: condition ?? asset.condition,
        updatedById: user.id,
        gatePass: {
          create: {
            gatePassNo,
            issuedById: user.id,
            validUntil: new Date(workDate.getTime() + 7 * 86_400_000),
            qrPayload: `${base}/gp/${encodeURIComponent(gatePassNo)}`,
          },
        },
      },
    });
    await db.asset.update({
      where: { id: asset.id },
      data: { status: "IN_TRANSIT", lastMovementAt: workDate, updatedById: user.id },
    });
    await db.assetStatusHistory.create({
      data: {
        assetId: asset.id,
        fromStatus: asset.status,
        toStatus: "IN_TRANSIT",
        reason: `Dispatched under gate pass ${gatePassNo}`,
        actorId: user.id,
      },
    });
  }

  if (action === "receive") {
    const receivedCondition = condition ?? transfer.dispatchCondition ?? asset.condition;
    if (
      needsDiscrepancyNote(transfer.dispatchCondition, receivedCondition) &&
      !discrepancyNote?.trim()
    ) {
      return NextResponse.json({ error: "DISCREPANCY_NOTE_REQUIRED" }, { status: 422 });
    }
    if (toLocationId) {
      const loc = await db.locationNode.findFirst({
        where: { id: toLocationId, deletedAt: null, organisationId: transfer.toOrgId },
      });
      if (!loc) return NextResponse.json({ error: "Invalid put-away location" }, { status: 400 });
    }
    await db.transfer.update({
      where: { id: transfer.id },
      data: {
        status: "RECEIVED",
        receivedAt: workDate,
        receivedCondition,
        toLocationId: toLocationId ?? null,
        discrepancyNote: discrepancyNote ?? null,
        updatedById: user.id,
      },
    });
    await db.asset.update({
      where: { id: asset.id },
      data: {
        organisationId: transfer.toOrgId,
        locationId: toLocationId ?? null,
        status: "IN_STORE",
        condition: receivedCondition as any,
        lastMovementAt: workDate,
        updatedById: user.id,
      },
    });
    await db.assetStatusHistory.create({
      data: {
        assetId: asset.id,
        fromStatus: "IN_TRANSIT",
        toStatus: "IN_STORE",
        reason: `Received at destination${discrepancyNote ? " with discrepancy" : ""}`,
        actorId: user.id,
      },
    });
  }

  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: action === "reject" ? "REJECT" : action === "approve" ? "APPROVE" : "TRANSFER",
    entityType: "Transfer",
    entityId: transfer.id,
    after: { action, transferNo: transfer.transferNo, gatePassNo, condition, discrepancyNote },
  });

  return NextResponse.json({ ok: true, status: meta.to, gatePassNo });
}

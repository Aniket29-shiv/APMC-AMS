import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { writeAuditLog } from "@/lib/audit";

const actionSchema = z.object({
  action: z.enum(["approve", "reject"]),
  remark: z.string().max(1000).nullish(),
});

// Approve or reject the current step of a disposal request (§5.6).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = actionSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const { action, remark } = body.data;

  const request = await db.disposalRequest.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      status: "PENDING_APPROVAL",
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: { approvals: { orderBy: { stepNo: "asc" } }, items: true },
  });
  if (!request) return NextResponse.json({ error: "Pending request not found" }, { status: 404 });

  const currentStep = request.approvals.find((a) => a.action === "PENDING");
  if (!currentStep) return NextResponse.json({ error: "No pending step" }, { status: 422 });

  const permission = `disposal.approve.l${currentStep.stepNo}`;
  if (!user.permissions.includes(permission)) {
    return NextResponse.json({ error: "Forbidden", permission }, { status: 403 });
  }

  await db.disposalApproval.update({
    where: { id: currentStep.id },
    data: {
      action: action === "approve" ? "APPROVED" : "REJECTED",
      approverId: user.id,
      remark,
      actedAt: new Date(),
    },
  });

  if (action === "reject") {
    await db.disposalRequest.update({
      where: { id: request.id },
      data: { status: "REJECTED", updatedById: user.id },
    });
    // Return the proposed assets to store
    for (const item of request.items) {
      await db.asset.update({
        where: { id: item.assetId },
        data: { status: "IN_STORE", updatedById: user.id },
      });
      await db.assetStatusHistory.create({
        data: {
          assetId: item.assetId,
          fromStatus: "SCRAP_PROPOSED",
          toStatus: "IN_STORE",
          reason: `Disposal ${request.requestNo} rejected at step ${currentStep.stepNo}`,
          actorId: user.id,
        },
      });
    }
  } else {
    const remaining = request.approvals.filter(
      (a) => a.action === "PENDING" && a.id !== currentStep.id
    );
    await db.disposalRequest.update({
      where: { id: request.id },
      data: remaining.length
        ? { currentApprovalStep: remaining[0].stepNo, updatedById: user.id }
        : { status: "APPROVED", updatedById: user.id },
    });
  }

  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: action === "approve" ? "APPROVE" : "REJECT",
    entityType: "DisposalRequest",
    entityId: request.id,
    after: { requestNo: request.requestNo, step: currentStep.stepNo, remark },
  });

  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { writeAuditLog } from "@/lib/audit";

const realiseSchema = z.object({
  saleDate: z.coerce.date(),
  buyerName: z.string().min(2).max(200),
  buyerGstin: z.string().max(20).nullish(),
  realisedAmount: z.coerce.number().min(0),
  receiptNo: z.string().max(60).nullish(),
});

// Record realisation (§5.6): assets become DISPOSED but stay in history forever.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("disposal.create");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = realiseSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });

  const request = await db.disposalRequest.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      status: "APPROVED",
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: { items: true, realisation: true },
  });
  if (!request) return NextResponse.json({ error: "Approved request not found" }, { status: 404 });
  if (request.realisation) {
    return NextResponse.json({ error: "Already realised" }, { status: 422 });
  }

  await db.disposalRealisation.create({
    data: { disposalRequestId: request.id, ...body.data },
  });
  await db.disposalRequest.update({
    where: { id: request.id },
    data: { status: "COMPLETED", updatedById: user.id },
  });
  for (const item of request.items) {
    await db.asset.update({
      where: { id: item.assetId },
      data: { status: "DISPOSED", updatedById: user.id },
    });
    await db.assetStatusHistory.create({
      data: {
        assetId: item.assetId,
        fromStatus: "SCRAP_PROPOSED",
        toStatus: "DISPOSED",
        reason: `Disposed — ${request.requestNo}, receipt ${body.data.receiptNo ?? "—"}`,
        actorId: user.id,
      },
    });
  }
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "UPDATE",
    entityType: "DisposalRequest",
    entityId: request.id,
    after: { requestNo: request.requestNo, realisedAmount: body.data.realisedAmount, buyer: body.data.buyerName },
  });

  return NextResponse.json({ ok: true });
}

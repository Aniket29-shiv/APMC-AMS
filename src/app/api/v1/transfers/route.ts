import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAvailableNumber } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";
import { getWorkDate, validateTransactionDate } from "@/lib/period";

const createSchema = z.object({
  assetId: z.string().uuid(),
  toOrgId: z.string().uuid(),
  reason: z.string().max(1000).nullish(),
});

// Request an inter/intra-APMC transfer (§5.3)
export async function POST(req: NextRequest) {
  const auth = await requireAuth("transfer.create");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = createSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const data = body.data;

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

  const asset = await db.asset.findFirst({
    where: {
      id: data.assetId,
      deletedAt: null,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: { organisation: { select: { code: true } } },
  });
  if (!asset) return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  if (["IN_TRANSIT", "DISPOSED", "WRITTEN_OFF", "LOST"].includes(asset.status)) {
    return NextResponse.json({ error: "NOT_TRANSFERABLE", status: asset.status }, { status: 422 });
  }
  if (asset.organisationId === data.toOrgId) {
    return NextResponse.json({ error: "SAME_ORG" }, { status: 422 });
  }
  const toOrg = await db.organisation.findFirst({
    where: { id: data.toOrgId, deletedAt: null, type: "APMC" },
  });
  if (!toOrg) return NextResponse.json({ error: "Receiving APMC not found" }, { status: 404 });

  const openTransfer = await db.transfer.findFirst({
    where: {
      assetId: asset.id,
      deletedAt: null,
      status: { in: ["REQUESTED", "APPROVED", "IN_TRANSIT"] },
    },
  });
  if (openTransfer) {
    return NextResponse.json({ error: "TRANSFER_OPEN", transferNo: openTransfer.transferNo }, { status: 422 });
  }

  const year = workDate.getFullYear();
  const transferNo = await nextAvailableNumber(
    `TRANSFER:${year}`,
    { organisationId: asset.organisationId, padding: 4 },
    (n) => `TR/${asset.organisation.code}/${year}/${n}`,
    async (full) => !(await db.transfer.findUnique({ where: { transferNo: full } }))
  );

  const transfer = await db.transfer.create({
    data: {
      transferNo,
      assetId: asset.id,
      fromOrgId: asset.organisationId,
      toOrgId: toOrg.id,
      fromLocationId: asset.locationId,
      requestedById: user.id,
      status: "REQUESTED",
      reason: data.reason,
      createdById: user.id,
    },
  });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "TRANSFER",
    entityType: "Transfer",
    entityId: transfer.id,
    after: { transferNo, assetCode: asset.assetCode, toOrg: toOrg.code },
  });

  return NextResponse.json({ id: transfer.id, transferNo }, { status: 201 });
}

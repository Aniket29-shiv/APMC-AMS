import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAvailableNumber } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";
import { getWorkDate, validateTransactionDate } from "@/lib/period";

const createSchema = z.object({
  assetIds: z.array(z.string().uuid()).min(1).max(50),
  reason: z.enum(["OBSOLETE", "BEYOND_ECONOMIC_REPAIR", "DAMAGED", "LOST", "SURPLUS"]),
  method: z.enum(["AUCTION", "E_AUCTION", "BUYBACK", "SCRAP_SALE", "TRANSFER", "WRITE_OFF"]),
  reservePrice: z.coerce.number().min(0).nullish(),
  committeeRemark: z.string().max(1000).nullish(),
});

// Approval chain (§5.6): Section Officer → APMC Secretary → Technical Committee
// → Board; the Board step applies above the value slab (default ₹5,00,000).
const CHAIN = ["ASSET_MANAGER", "APMC_SECRETARY", "DIVISION_OFFICER", "STATE_OFFICER"];
const DEFAULT_BOARD_SLAB = 500_000;

export async function POST(req: NextRequest) {
  const auth = await requireAuth("disposal.create");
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

  const assets = await db.asset.findMany({
    where: {
      id: { in: data.assetIds },
      deletedAt: null,
      status: { notIn: ["DISPOSED", "WRITTEN_OFF", "IN_TRANSIT"] },
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
    include: { organisation: { select: { code: true } } },
  });
  if (assets.length !== data.assetIds.length) {
    return NextResponse.json({ error: "Some assets are unavailable for disposal" }, { status: 422 });
  }
  const orgId = assets[0].organisationId;
  if (!assets.every((a) => a.organisationId === orgId)) {
    return NextResponse.json({ error: "All assets must belong to one APMC" }, { status: 422 });
  }

  const totalBookValue = assets.reduce((s, a) => s + Number(a.currentBookValue ?? 0), 0);
  const slabSetting = await db.setting.findFirst({
    where: { organisationId: null, key: "disposal.boardSlabValue" },
  });
  const slab = slabSetting ? Number(slabSetting.value) : DEFAULT_BOARD_SLAB;
  const steps = totalBookValue > slab ? CHAIN : CHAIN.slice(0, 3);

  const year = workDate.getFullYear();
  const requestNo = await nextAvailableNumber(
    `DISPOSAL:${year}`,
    { organisationId: orgId, padding: 3 },
    (n) => `DR/${assets[0].organisation.code}/${year}/${n}`,
    async (full) => !(await db.disposalRequest.findUnique({ where: { requestNo: full } }))
  );

  const request = await db.disposalRequest.create({
    data: {
      requestNo,
      organisationId: orgId,
      proposedById: user.id,
      reason: data.reason,
      method: data.method,
      reservePrice: data.reservePrice,
      technicalCommitteeRemark: data.committeeRemark,
      status: "PENDING_APPROVAL",
      currentApprovalStep: 1,
      createdById: user.id,
      items: {
        create: assets.map((a) => ({
          assetId: a.id,
          bookValueAtProposal: a.currentBookValue,
        })),
      },
      approvals: {
        create: steps.map((role, i) => ({ stepNo: i + 1, approverRole: role })),
      },
    },
  });

  for (const asset of assets) {
    await db.asset.update({
      where: { id: asset.id },
      data: { status: "SCRAP_PROPOSED", updatedById: user.id },
    });
    await db.assetStatusHistory.create({
      data: {
        assetId: asset.id,
        fromStatus: asset.status,
        toStatus: "SCRAP_PROPOSED",
        reason: `Disposal proposed — ${requestNo}`,
        actorId: user.id,
      },
    });
  }
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "CREATE",
    entityType: "DisposalRequest",
    entityId: request.id,
    after: { requestNo, assets: assets.length, totalBookValue, steps: steps.length },
  });

  return NextResponse.json({ id: request.id, requestNo }, { status: 201 });
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { nextAvailableNumber } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

const actionSchema = z.object({
  action: z.enum(["convert", "justify"]),
  assetId: z.string().uuid().nullish(),
  justification: z.string().max(1000).nullish(),
});

// Resolve an availability check (§5.7): transfer an idle asset instead of
// buying (logs the avoided spend → ROI tile), or record a justification.
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("procurement.create");
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  const body = actionSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const { action, assetId, justification } = body.data;

  const intent = await db.procurementIntent.findFirst({
    where: { id: params.id, deletedAt: null, status: "AVAILABILITY_CHECKED" },
  });
  if (!intent) return NextResponse.json({ error: "Open intent not found" }, { status: 404 });
  if (intent.organisationId !== user.organisationId && user.orgType !== "STATE") {
    return NextResponse.json({ error: "Out of scope" }, { status: 403 });
  }

  if (action === "justify") {
    if (!justification || justification.trim().length < 10) {
      return NextResponse.json({ error: "Justification of at least 10 characters required" }, { status: 400 });
    }
    await db.procurementIntent.update({
      where: { id: intent.id },
      data: { status: "JUSTIFIED", justification, updatedById: user.id },
    });
    await writeAuditLog({
      actorId: user.id, actorName: user.name, action: "UPDATE",
      entityType: "ProcurementIntent", entityId: intent.id,
      after: { intentNo: intent.intentNo, justified: true },
    });
    return NextResponse.json({ ok: true, status: "JUSTIFIED" });
  }

  // convert → transfer request from the idle asset's APMC to ours
  const matched = (intent.matchedIdleAssetIds as string[] | null) ?? [];
  if (!assetId || !matched.includes(assetId)) {
    return NextResponse.json({ error: "Asset is not among the matched idle assets" }, { status: 400 });
  }
  const asset = await db.asset.findFirst({
    where: { id: assetId, deletedAt: null },
    include: { organisation: { select: { code: true } } },
  });
  if (!asset) return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  if (asset.organisationId === intent.organisationId) {
    return NextResponse.json({ error: "Asset already belongs to the requesting APMC" }, { status: 422 });
  }

  const year = new Date().getFullYear();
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
      toOrgId: intent.organisationId,
      fromLocationId: asset.locationId,
      requestedById: user.id,
      status: "REQUESTED",
      reason: `Procurement Guard: transfer instead of new purchase (${intent.intentNo} — ${intent.requestedItem})`,
      createdById: user.id,
    },
  });

  const suppressed =
    Number(intent.estimatedUnitCost ?? 0) * intent.quantity ||
    Number(asset.currentBookValue ?? 0);
  await db.procurementIntent.update({
    where: { id: intent.id },
    data: {
      status: "CONVERTED_TO_TRANSFER",
      suppressedPurchaseValue: suppressed,
      outcomeNote: `Idle asset ${asset.assetCode} requested via transfer ${transferNo} instead of new purchase`,
      updatedById: user.id,
    },
  });
  await writeAuditLog({
    actorId: user.id, actorName: user.name, action: "UPDATE",
    entityType: "ProcurementIntent", entityId: intent.id,
    after: { intentNo: intent.intentNo, transferNo, suppressed },
  });

  return NextResponse.json({ ok: true, status: "CONVERTED_TO_TRANSFER", transferNo, suppressed, transferId: transfer.id });
}

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { assetInputSchema } from "@/lib/validators/asset";
import { writeAuditLog } from "@/lib/audit";

async function findScopedAsset(id: string, orgIds: string[] | null) {
  const asset = await db.asset.findFirst({
    where: {
      id,
      deletedAt: null,
      ...(orgIds ? { organisationId: { in: orgIds } } : {}),
    },
  });
  return asset;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("asset.view");
  if (auth instanceof NextResponse) return auth;
  const asset = await db.asset.findFirst({
    where: {
      id: params.id,
      deletedAt: null,
      ...(auth.orgIds ? { organisationId: { in: auth.orgIds } } : {}),
    },
    include: {
      category: true,
      organisation: true,
      location: true,
      department: true,
      vendor: true,
      attachments: { where: { deletedAt: null } },
    },
  });
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(JSON.parse(JSON.stringify(asset)));
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("asset.update");
  if (auth instanceof NextResponse) return auth;
  const before = await findScopedAsset(params.id, auth.orgIds);
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = assetInputSchema.partial().safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed", details: body.error.flatten() }, { status: 400 });
  }
  if (
    body.data.organisationId &&
    auth.orgIds !== null &&
    !auth.orgIds.includes(body.data.organisationId)
  ) {
    return NextResponse.json({ error: "Forbidden organisation" }, { status: 403 });
  }

  const after = await db.asset.update({
    where: { id: before.id },
    data: { ...body.data, updatedById: auth.user.id },
  });

  if (body.data.status && body.data.status !== before.status) {
    await db.assetStatusHistory.create({
      data: {
        assetId: before.id,
        fromStatus: before.status,
        toStatus: body.data.status,
        reason: "Manual update",
        actorId: auth.user.id,
      },
    });
  }
  await writeAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.name,
    action: "UPDATE",
    entityType: "Asset",
    entityId: before.id,
    before,
    after,
  });
  return NextResponse.json({ id: after.id });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const auth = await requireAuth("asset.delete");
  if (auth instanceof NextResponse) return auth;
  const before = await findScopedAsset(params.id, auth.orgIds);
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.asset.update({
    where: { id: before.id },
    data: { deletedAt: new Date(), updatedById: auth.user.id },
  });
  await writeAuditLog({
    actorId: auth.user.id,
    actorName: auth.user.name,
    action: "DELETE",
    entityType: "Asset",
    entityId: before.id,
    before,
    severity: "WARNING",
  });
  return NextResponse.json({ ok: true });
}

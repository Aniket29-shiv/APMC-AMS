import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { assetInputSchema, assetListQuerySchema } from "@/lib/validators/asset";
import { queryAssets } from "@/lib/asset-query";
import { nextAssetCode } from "@/lib/numbering";
import { newShortId, assetShortUrl } from "@/lib/qr";
import { writeAuditLog } from "@/lib/audit";
import { getWorkDate, validateTransactionDate } from "@/lib/period";

export async function GET(req: NextRequest) {
  const auth = await requireAuth("asset.view");
  if (auth instanceof NextResponse) return auth;

  const parsed = assetListQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query", details: parsed.error.flatten() }, { status: 400 });
  }
  const result = await queryAssets(parsed.data, auth.orgIds);
  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth("asset.create");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = assetInputSchema.safeParse(await req.json());
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed", details: body.error.flatten() }, { status: 400 });
  }
  const data = body.data;

  // Tenant scoping: creating into an org outside your scope is forbidden
  if (orgIds !== null && !orgIds.includes(data.organisationId)) {
    return NextResponse.json({ error: "Forbidden organisation" }, { status: 403 });
  }

  // Period control (§5.12): the session work date must fall in an open period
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

  const [org, category] = await Promise.all([
    db.organisation.findUnique({ where: { id: data.organisationId } }),
    db.assetCategory.findUnique({ where: { id: data.categoryId } }),
  ]);
  if (!org || !category) {
    return NextResponse.json({ error: "Unknown organisation or category" }, { status: 400 });
  }

  const year = (data.purchaseDate ?? workDate).getFullYear();
  const assetCode = await nextAssetCode(org.code, category.code, org.id, year);
  const shortId = newShortId();

  const asset = await db.asset.create({
    data: {
      ...data,
      assetCode,
      shortId,
      qrPayload: assetShortUrl(shortId),
      capitalisedValue:
        data.capitalisedValue ?? ((data.purchaseCost ?? 0) + (data.gstAmount ?? 0) || null),
      currentBookValue: data.capitalisedValue ?? data.purchaseCost ?? null,
      usefulLifeYears: data.usefulLifeYears ?? category.defaultUsefulLifeYears,
      createdById: user.id,
      lastMovementAt: workDate,
    },
  });

  await db.assetStatusHistory.create({
    data: { assetId: asset.id, toStatus: asset.status, reason: "Asset created", actorId: user.id },
  });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "CREATE",
    entityType: "Asset",
    entityId: asset.id,
    after: { assetCode: asset.assetCode, name: asset.name, organisationId: asset.organisationId },
  });

  return NextResponse.json({ id: asset.id, assetCode: asset.assetCode }, { status: 201 });
}

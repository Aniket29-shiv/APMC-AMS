import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/tenant";
import { writeAuditLog } from "@/lib/audit";

const createSchema = z.object({
  name: z.string().min(3).max(120),
  organisationId: z.string().uuid(),
  scopeLocationId: z.string().uuid().nullish(),
  scopeCategoryId: z.string().uuid().nullish(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
});

// Create an audit cycle and pre-create its expected lines (§5.5)
export async function POST(req: NextRequest) {
  const auth = await requireAuth("audit.execute");
  if (auth instanceof NextResponse) return auth;
  const { user, orgIds } = auth;

  const body = createSchema.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const data = body.data;

  if (orgIds !== null && !orgIds.includes(data.organisationId)) {
    return NextResponse.json({ error: "Forbidden organisation" }, { status: 403 });
  }

  // Location scope covers the node and its children
  let locationIds: string[] | null = null;
  if (data.scopeLocationId) {
    const locs = await db.locationNode.findMany({
      where: { organisationId: data.organisationId, deletedAt: null },
      select: { id: true, parentId: true },
    });
    locationIds = [data.scopeLocationId];
    locationIds.push(...locs.filter((l) => l.parentId === data.scopeLocationId).map((l) => l.id));
  }
  let categoryIds: string[] | null = null;
  if (data.scopeCategoryId) {
    const cats = await db.assetCategory.findMany({
      where: { deletedAt: null },
      select: { id: true, parentId: true },
    });
    categoryIds = [data.scopeCategoryId];
    categoryIds.push(...cats.filter((c) => c.parentId === data.scopeCategoryId).map((c) => c.id));
  }

  const assets = await db.asset.findMany({
    where: {
      deletedAt: null,
      organisationId: data.organisationId,
      status: { notIn: ["DISPOSED", "WRITTEN_OFF"] },
      ...(locationIds ? { locationId: { in: locationIds } } : {}),
      ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
    },
    select: { id: true, locationId: true },
  });
  if (!assets.length) {
    return NextResponse.json({ error: "No assets in the chosen scope" }, { status: 422 });
  }

  const cycle = await db.auditCycle.create({
    data: {
      name: data.name,
      organisationId: data.organisationId,
      scopeLocationId: data.scopeLocationId ?? null,
      scopeCategoryId: data.scopeCategoryId ?? null,
      startDate: data.startDate,
      endDate: data.endDate,
      status: "IN_PROGRESS",
      createdById: user.id,
    },
  });
  await db.auditLine.createMany({
    data: assets.map((a) => ({
      auditCycleId: cycle.id,
      assetId: a.id,
      expectedLocationId: a.locationId,
    })),
  });
  await writeAuditLog({
    actorId: user.id,
    actorName: user.name,
    action: "CREATE",
    entityType: "AuditCycle",
    entityId: cycle.id,
    after: { name: cycle.name, assets: assets.length },
  });

  return NextResponse.json({ id: cycle.id, lines: assets.length }, { status: 201 });
}

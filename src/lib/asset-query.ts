import { db } from "@/lib/db";
import { orgScopeFilter } from "@/lib/auth/tenant";
import { parseSort, type AssetListQuery } from "@/lib/validators/asset";
import type { Prisma } from "@prisma/client";

export function assetListWhere(
  query: AssetListQuery,
  orgIds: string[] | null
): Prisma.AssetWhereInput {
  const where: Prisma.AssetWhereInput = {
    deletedAt: null,
    ...orgScopeFilter(orgIds),
  };
  if (query.q) {
    where.OR = [
      { name: { contains: query.q } },
      { nameMr: { contains: query.q } },
      { assetCode: { contains: query.q } },
      { serialNo: { contains: query.q } },
      { model: { contains: query.q } },
    ];
  }
  if (query.status) where.status = query.status as any;
  if (query.condition) where.condition = query.condition as any;
  if (query.categoryId) {
    // include child categories
    where.category = {
      OR: [{ id: query.categoryId }, { parentId: query.categoryId }],
    };
  }
  if (query.orgId) {
    // intersect explicit filter with tenant scope
    if (orgIds === null || orgIds.includes(query.orgId)) {
      where.organisationId = query.orgId;
    }
  }
  return where;
}

export async function queryAssets(query: AssetListQuery, orgIds: string[] | null) {
  const where = assetListWhere(query, orgIds);
  const [total, rows] = await Promise.all([
    db.asset.count({ where }),
    db.asset.findMany({
      where,
      orderBy: parseSort(query.sort),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        assetCode: true,
        name: true,
        nameMr: true,
        organisationId: true,
        status: true,
        condition: true,
        purchaseDate: true,
        purchaseCost: true,
        currentBookValue: true,
        serialNo: true,
        lastMovementAt: true,
        category: { select: { name: true, nameMr: true } },
        organisation: { select: { name: true, nameMr: true, code: true } },
        location: { select: { name: true, nameMr: true } },
      },
    }),
  ]);
  return {
    total,
    rows: rows.map((r) => ({
      id: r.id,
      assetCode: r.assetCode,
      name: r.name,
      nameMr: r.nameMr,
      orgId: r.organisationId,
      status: r.status,
      condition: r.condition,
      purchaseDate: r.purchaseDate?.toISOString() ?? null,
      purchaseCost: r.purchaseCost ? Number(r.purchaseCost) : null,
      currentBookValue: r.currentBookValue ? Number(r.currentBookValue) : null,
      serialNo: r.serialNo,
      lastMovementAt: r.lastMovementAt?.toISOString() ?? null,
      category: r.category.name,
      categoryMr: r.category.nameMr,
      apmc: r.organisation.name,
      apmcMr: r.organisation.nameMr,
      location: r.location?.name ?? null,
      locationMr: r.location?.nameMr ?? null,
    })),
  };
}

export type AssetRow = Awaited<ReturnType<typeof queryAssets>>["rows"][number];

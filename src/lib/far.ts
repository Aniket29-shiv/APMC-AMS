import { db } from "@/lib/db";
import { computeSchedule } from "@/lib/depreciation";

// Fixed Asset Register (§5.8): opening/additions/deletions/depreciation/closing
// per root category, in the format auditors expect. Computed from asset data.

export type FarRow = {
  categoryId: string;
  category: string;
  categoryMr: string;
  openingGross: number;
  additions: number;
  deletions: number;
  closingGross: number;
  openingDep: number;
  depYear: number;
  closingDep: number;
  netBlock: number;
};

export async function computeFar(params: {
  fyCode: string; // e.g. 2026-27
  orgIds: string[] | null; // tenant scope
  orgFilter?: string; // explicit APMC
}): Promise<{ rows: FarRow[]; totals: FarRow }> {
  const startYear = parseInt(params.fyCode.slice(0, 4), 10);
  const fyStart = new Date(Date.UTC(startYear, 3, 1));
  const fyEnd = new Date(Date.UTC(startYear + 1, 2, 31, 23, 59, 59));

  const orgWhere =
    params.orgFilter && (params.orgIds === null || params.orgIds.includes(params.orgFilter))
      ? { organisationId: params.orgFilter }
      : params.orgIds
        ? { organisationId: { in: params.orgIds } }
        : {};

  const [assets, categories, realisations] = await Promise.all([
    db.asset.findMany({
      where: { deletedAt: null, purchaseDate: { not: null }, ...orgWhere },
      select: {
        id: true,
        categoryId: true,
        status: true,
        purchaseDate: true,
        purchaseCost: true,
        capitalisedValue: true,
        salvageValue: true,
        usefulLifeYears: true,
        depreciationMethod: true,
      },
    }),
    db.assetCategory.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true, parentId: true },
    }),
    db.disposalRealisation.findMany({
      select: {
        saleDate: true,
        disposalRequest: { select: { items: { select: { assetId: true } } } },
      },
    }),
  ]);

  // Asset → disposal date (approximated by realisation sale date)
  const disposalDate = new Map<string, Date>();
  for (const r of realisations) {
    for (const item of r.disposalRequest.items) disposalDate.set(item.assetId, r.saleDate);
  }

  const catById = new Map(categories.map((c) => [c.id, c]));
  function rootOf(id: string) {
    let c = catById.get(id)!;
    while (c.parentId && catById.has(c.parentId)) c = catById.get(c.parentId)!;
    return c;
  }

  const rowsByRoot = new Map<string, FarRow>();
  function rowFor(categoryId: string): FarRow {
    const root = rootOf(categoryId);
    let row = rowsByRoot.get(root.id);
    if (!row) {
      row = {
        categoryId: root.id,
        category: root.name,
        categoryMr: root.nameMr,
        openingGross: 0, additions: 0, deletions: 0, closingGross: 0,
        openingDep: 0, depYear: 0, closingDep: 0, netBlock: 0,
      };
      rowsByRoot.set(root.id, row);
    }
    return row;
  }

  for (const asset of assets) {
    const gross = Number(asset.capitalisedValue ?? asset.purchaseCost ?? 0);
    if (gross <= 0) continue;
    const purchased = asset.purchaseDate!;
    const disposedAt =
      disposalDate.get(asset.id) ??
      (asset.status === "DISPOSED" || asset.status === "WRITTEN_OFF" ? fyStart : null);
    // Skip assets already out of the books before this FY
    if (disposedAt && disposedAt < fyStart) continue;
    if (purchased > fyEnd) continue;

    const row = rowFor(asset.categoryId);
    const isAddition = purchased >= fyStart;
    const isDeletion = !!disposedAt && disposedAt >= fyStart && disposedAt <= fyEnd;
    if (isAddition) row.additions += gross;
    else row.openingGross += gross;
    if (isDeletion) row.deletions += gross;

    // Depreciation — schedule to the end of this FY
    if (asset.usefulLifeYears && !isDeletion) {
      const schedule = computeSchedule({
        cost: gross,
        salvage: Number(asset.salvageValue ?? 0),
        method: asset.depreciationMethod,
        usefulLifeYears: asset.usefulLifeYears,
        purchaseDate: purchased,
        until: fyEnd,
      });
      for (const s of schedule) {
        if (s.fy === params.fyCode) row.depYear += s.depreciation;
        else if (parseInt(s.fy.slice(0, 4), 10) < startYear) row.openingDep += s.depreciation;
      }
    }
  }

  const rows = [...rowsByRoot.values()]
    .map((row) => ({
      ...row,
      closingGross: row.openingGross + row.additions - row.deletions,
      closingDep: row.openingDep + row.depYear,
    }))
    .map((row) => ({ ...row, netBlock: row.closingGross - row.closingDep }))
    .sort((a, b) => b.closingGross - a.closingGross);

  const totals = rows.reduce(
    (acc, row) => ({
      ...acc,
      openingGross: acc.openingGross + row.openingGross,
      additions: acc.additions + row.additions,
      deletions: acc.deletions + row.deletions,
      closingGross: acc.closingGross + row.closingGross,
      openingDep: acc.openingDep + row.openingDep,
      depYear: acc.depYear + row.depYear,
      closingDep: acc.closingDep + row.closingDep,
      netBlock: acc.netBlock + row.netBlock,
    }),
    {
      categoryId: "TOTAL", category: "Total", categoryMr: "एकूण",
      openingGross: 0, additions: 0, deletions: 0, closingGross: 0,
      openingDep: 0, depYear: 0, closingDep: 0, netBlock: 0,
    } as FarRow
  );

  return { rows, totals };
}

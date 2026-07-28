import { db } from "@/lib/db";

export type Option = { id: string; label: string; labelMr: string };

/** Select options for the asset form, fetched server-side. */
export async function getAssetFormOptions(orgIds: string[] | null) {
  const [orgs, cats, deps, vendors] = await Promise.all([
    db.organisation.findMany({
      where: { deletedAt: null, type: "APMC", ...(orgIds ? { id: { in: orgIds } } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameMr: true },
    }),
    db.assetCategory.findMany({
      where: { deletedAt: null },
      select: { id: true, name: true, nameMr: true, parentId: true },
      orderBy: { name: "asc" },
    }),
    db.department.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameMr: true },
    }),
    db.vendor.findMany({
      where: { deletedAt: null, isBlacklisted: false },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  const catById = new Map(cats.map((c) => [c.id, c]));
  const leaves = cats.filter((c) => !cats.some((x) => x.parentId === c.id));

  return {
    organisations: orgs.map((o) => ({ id: o.id, label: o.name, labelMr: o.nameMr })),
    categories: leaves.map((c) => ({
      id: c.id,
      label: c.parentId ? `${catById.get(c.parentId)?.name} › ${c.name}` : c.name,
      labelMr: c.parentId ? `${catById.get(c.parentId)?.nameMr} › ${c.nameMr}` : c.nameMr,
    })),
    departments: deps.map((d) => ({ id: d.id, label: d.name, labelMr: d.nameMr })),
    vendors: vendors.map((v) => ({ id: v.id, label: v.name, labelMr: v.name })),
  };
}

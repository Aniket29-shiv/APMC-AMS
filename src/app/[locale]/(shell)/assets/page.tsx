import { getTranslations } from "next-intl/server";
import { getSessionUser, getVisibleOrgIds } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { assetListQuerySchema } from "@/lib/validators/asset";
import { queryAssets } from "@/lib/asset-query";
import { AssetsTable } from "@/components/assets/assets-table";
import { AssetsToolbar } from "@/components/assets/assets-toolbar";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import { PackagePlus, FileSpreadsheet } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Record<string, string>;
}) {
  const t = await getTranslations();
  const user = (await getSessionUser())!;
  const orgIds = await getVisibleOrgIds(user);

  const query = assetListQuerySchema.parse(searchParams);
  const [{ rows, total }, categories, organisations] = await Promise.all([
    queryAssets(query, orgIds),
    db.assetCategory.findMany({
      where: { deletedAt: null, parentId: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameMr: true },
    }),
    db.organisation.findMany({
      where: { deletedAt: null, type: "APMC", ...(orgIds ? { id: { in: orgIds } } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nameMr: true },
    }),
  ]);

  const canCreate = user.permissions.includes("asset.create");
  const canImport = user.permissions.includes("asset.import");

  return (
    <div className="py-2">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-lg font-semibold">{t("assets.title")}</h1>
        <div className="flex items-center gap-2">
          {canImport && (
            <Button asChild variant="outline" size="sm">
              <Link href="/assets/import">
                <FileSpreadsheet className="mr-1.5 h-4 w-4" />
                {t("assets.importExcel")}
              </Link>
            </Button>
          )}
          {canCreate && (
            <Button asChild size="sm" className="bg-accent hover:bg-accent/90">
              <Link href="/assets/new">
                <PackagePlus className="mr-1.5 h-4 w-4" />
                {t("assets.newAsset")}
              </Link>
            </Button>
          )}
        </div>
      </div>

      <AssetsToolbar
        categories={categories.map((c) => ({ id: c.id, label: c.name, labelMr: c.nameMr }))}
        organisations={organisations.map((o) => ({ id: o.id, label: o.name, labelMr: o.nameMr }))}
      />

      <AssetsTable
        rows={rows}
        total={total}
        page={query.page}
        pageSize={query.pageSize}
        sort={query.sort}
      />
    </div>
  );
}

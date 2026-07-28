"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useTableUrl } from "@/components/data-table/use-table-url";
import { Button } from "@/components/ui/button";
import { Search, X, FileSpreadsheet } from "lucide-react";

type Option = { id: string; label: string; labelMr: string };

const STATUSES = [
  "IN_STORE", "ASSIGNED", "IN_USE", "UNDER_MAINTENANCE", "IDLE",
  "IN_TRANSIT", "LOST", "SCRAP_PROPOSED", "DISPOSED",
];

export function AssetsToolbar({
  categories,
  organisations,
}: {
  categories: Option[];
  organisations: Option[];
}) {
  const t = useTranslations();
  const locale = useLocale();
  const { searchParams, setParams } = useTableUrl();
  const [q, setQ] = useState(searchParams.get("q") ?? "");

  useEffect(() => setQ(searchParams.get("q") ?? ""), [searchParams]);

  const hasFilters = ["q", "status", "categoryId", "orgId", "condition"].some((k) =>
    searchParams.get(k)
  );

  const selectCls =
    "h-8 max-w-[180px] truncate rounded-md border border-input bg-card px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="flex flex-wrap items-center gap-2 py-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ q });
        }}
        className="relative"
        role="search"
      >
        <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("assets.filters.searchPlaceholder")}
          className="h-8 w-64 rounded-md border border-input bg-card pl-8 pr-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t("common.search")}
        />
      </form>

      <select
        className={selectCls}
        value={searchParams.get("status") ?? ""}
        onChange={(e) => setParams({ status: e.target.value })}
        aria-label={t("assets.filters.status")}
      >
        <option value="">{t("assets.filters.status")}: {t("common.all")}</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>{t(`enums.status.${s}`)}</option>
        ))}
      </select>

      <select
        className={selectCls}
        value={searchParams.get("categoryId") ?? ""}
        onChange={(e) => setParams({ categoryId: e.target.value })}
        aria-label={t("assets.filters.category")}
      >
        <option value="">{t("assets.filters.category")}: {t("common.all")}</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{locale === "mr" ? c.labelMr : c.label}</option>
        ))}
      </select>

      <select
        className={selectCls}
        value={searchParams.get("orgId") ?? ""}
        onChange={(e) => setParams({ orgId: e.target.value })}
        aria-label={t("assets.filters.apmc")}
      >
        <option value="">{t("assets.filters.apmc")}: {t("common.all")}</option>
        {organisations.map((o) => (
          <option key={o.id} value={o.id}>{locale === "mr" ? o.labelMr : o.label}</option>
        ))}
      </select>

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs"
          onClick={() => {
            setQ("");
            setParams({ q: null, status: null, categoryId: null, orgId: null, condition: null });
          }}
        >
          <X className="mr-1 h-3.5 w-3.5" />
          {t("common.clearFilters")}
        </Button>
      )}

      <div className="ml-auto flex items-center gap-2">
        <Button asChild variant="outline" size="sm" className="h-8 text-xs">
          <a href={`/api/v1/assets/export?${searchParams.toString()}`}>
            <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
            {t("common.exportExcel")}
          </a>
        </Button>
      </div>
    </div>
  );
}

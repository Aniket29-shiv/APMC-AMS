"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Eye, Pencil, QrCode, FileDown } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { StatusPill, ConditionPill } from "./status-pill";
import { formatDateIN, formatINR } from "@/lib/format";
import type { AssetRow } from "@/lib/asset-query";

export function AssetsTable({
  rows,
  total,
  page,
  pageSize,
  sort,
}: {
  rows: AssetRow[];
  total: number;
  page: number;
  pageSize: number;
  sort: string;
}) {
  const t = useTranslations("assets.columns");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const columns = useMemo<ColumnDef<AssetRow, any>[]>(
    () => [
      {
        id: "select",
        header: () => null,
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(!!v)}
            aria-label="Select row"
            onClick={(e) => e.stopPropagation()}
          />
        ),
      },
      {
        id: "assetCode",
        header: t("code"),
        meta: { sortable: true },
        cell: ({ row }) => (
          <Link
            href={`/assets/${row.original.id}` as any}
            className="font-mono text-xs font-medium text-primary hover:underline"
          >
            {row.original.assetCode}
          </Link>
        ),
      },
      {
        id: "name",
        header: t("name"),
        meta: { sortable: true },
        cell: ({ row }) => (
          <div className="max-w-[260px]">
            <div className="truncate font-medium">
              {locale === "mr" ? row.original.nameMr : row.original.name}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              {locale === "mr" ? row.original.name : row.original.nameMr}
            </div>
          </div>
        ),
      },
      {
        id: "category",
        header: t("category"),
        cell: ({ row }) => (locale === "mr" ? row.original.categoryMr : row.original.category),
      },
      {
        id: "apmc",
        header: t("apmc"),
        cell: ({ row }) => (
          <span className="max-w-[180px] truncate">
            {locale === "mr" ? row.original.apmcMr : row.original.apmc}
          </span>
        ),
      },
      {
        id: "location",
        header: t("location"),
        cell: ({ row }) =>
          (locale === "mr" ? row.original.locationMr : row.original.location) ?? "—",
      },
      {
        id: "status",
        header: t("status"),
        meta: { sortable: true },
        cell: ({ row }) => <StatusPill status={row.original.status} />,
      },
      {
        id: "condition",
        header: t("condition"),
        cell: ({ row }) => <ConditionPill condition={row.original.condition} />,
      },
      {
        id: "purchaseDate",
        header: t("purchaseDate"),
        meta: { sortable: true },
        cell: ({ row }) => formatDateIN(row.original.purchaseDate),
      },
      {
        id: "currentBookValue",
        header: t("bookValue"),
        meta: { sortable: true },
        cell: ({ row }) => (
          <span className="tabular-nums">{formatINR(row.original.currentBookValue)}</span>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">{tc("actions")}</span>,
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={tc("actions")}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/assets/${row.original.id}` as any)}>
                <Eye className="mr-2 h-4 w-4" /> {tc("view")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(`/assets/${row.original.id}/edit` as any)}>
                <Pencil className="mr-2 h-4 w-4" /> {tc("edit")}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => router.push(`/assets/labels?ids=${row.original.id}` as any)}
              >
                <QrCode className="mr-2 h-4 w-4" /> QR
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [t, tc, locale, router]
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={pageSize}
      sort={sort}
      selectionBar={(ids, clear) => (
        <div className="flex items-center gap-3 text-sm">
          <span className="font-medium">{ids.length} selected</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => router.push(`/assets/labels?ids=${ids.join(",")}` as any)}
          >
            <QrCode className="mr-1.5 h-3.5 w-3.5" /> QR Labels
          </Button>
          <Button size="sm" variant="ghost" onClick={clear}>
            {tc("close")}
          </Button>
        </div>
      )}
    />
  );
}

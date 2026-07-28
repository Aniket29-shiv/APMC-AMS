"use client";

import { useEffect, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
} from "@tanstack/react-table";
import { useTranslations } from "next-intl";
import { useTableUrl } from "./use-table-url";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight,
  ArrowUpDown, ArrowUp, ArrowDown, Rows3, Rows4,
} from "lucide-react";
import { formatNumberIN } from "@/lib/format";

export function DataTable<TData extends { id: string }>({
  columns,
  data,
  total,
  page,
  pageSize,
  sort,
  selectionBar,
  emptyState,
}: {
  columns: ColumnDef<TData, any>[];
  data: TData[];
  total: number;
  page: number;
  pageSize: number;
  sort: string;
  selectionBar?: (selectedIds: string[], clear: () => void) => React.ReactNode;
  emptyState?: React.ReactNode;
}) {
  const t = useTranslations("common");
  const { setParams } = useTableUrl();
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [dense, setDense] = useState(true);

  useEffect(() => {
    setDense(localStorage.getItem("ams.density") !== "comfortable");
  }, []);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
    getRowId: (row) => row.id,
    enableRowSelection: true,
  });

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const [sortField, sortDir] = sort.split(":");

  function toggleSort(columnId: string) {
    if (sortField === columnId) {
      setParams({ sort: `${columnId}:${sortDir === "asc" ? "desc" : "asc"}` }, false);
    } else {
      setParams({ sort: `${columnId}:asc` }, false);
    }
  }

  function toggleDensity() {
    setDense((d) => {
      localStorage.setItem("ams.density", d ? "comfortable" : "compact");
      return !d;
    });
  }

  const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);

  return (
    <div className="relative">
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-muted/80 backdrop-blur">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b">
                {hg.headers.map((header) => {
                  const canSort = (header.column.columnDef.meta as any)?.sortable;
                  const columnId = header.column.id;
                  return (
                    <th
                      key={header.id}
                      className={cn(
                        "whitespace-nowrap px-3 text-left font-medium text-muted-foreground",
                        dense ? "h-9" : "h-11"
                      )}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(columnId)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sortField === columnId ? (
                            sortDir === "asc" ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : (
                              <ArrowDown className="h-3 w-3" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-40" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-12 text-center text-muted-foreground">
                  {emptyState ?? t("noResults")}
                </td>
              </tr>
            )}
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                data-state={row.getIsSelected() ? "selected" : undefined}
                className={cn(
                  "border-b transition-colors last:border-0 hover:bg-muted/40 data-[state=selected]:bg-primary/5",
                  dense ? "h-9" : "h-11"
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="whitespace-nowrap px-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination + density */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm text-muted-foreground">
        <span>
          {formatNumberIN(total)} {t("rows")} · {t("page")} {page} {t("of")} {formatNumberIN(pageCount)}
        </span>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={toggleDensity} aria-label="Toggle density">
            {dense ? <Rows3 className="h-4 w-4" /> : <Rows4 className="h-4 w-4" />}
          </Button>
          <select
            className="h-7 rounded border border-input bg-card px-1 text-xs"
            value={pageSize}
            onChange={(e) => setParams({ pageSize: e.target.value })}
            aria-label="Rows per page"
          >
            {[25, 50, 100].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <Button variant="outline" size="icon" className="h-7 w-7" disabled={page <= 1} onClick={() => setParams({ page: 1 }, false)} aria-label="First page">
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-7 w-7" disabled={page <= 1} onClick={() => setParams({ page: page - 1 }, false)} aria-label={t("previous")}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-7 w-7" disabled={page >= pageCount} onClick={() => setParams({ page: page + 1 }, false)} aria-label={t("next")}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" className="h-7 w-7" disabled={page >= pageCount} onClick={() => setParams({ page: pageCount }, false)} aria-label="Last page">
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Floating bulk action bar */}
      {selectedIds.length > 0 && selectionBar && (
        <div className="fixed bottom-10 left-1/2 z-40 -translate-x-1/2 rounded-lg border bg-card px-4 py-2 shadow-lg">
          {selectionBar(selectedIds, () => setRowSelection({}))}
        </div>
      )}
    </div>
  );
}

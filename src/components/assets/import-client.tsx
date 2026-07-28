"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet, Upload, CheckCircle2, AlertTriangle, Download } from "lucide-react";
import { formatDateIN } from "@/lib/format";

type DryRunResult = {
  totalRows: number;
  validRows: number;
  errorRows: { rowNo: number; errors: string[] }[];
};

export function ImportClient() {
  const t = useTranslations("assets.import");
  const tp = useTranslations("period");
  const tc = useTranslations("common");
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<DryRunResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(mode: "dryrun" | "commit") {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/v1/assets/import?mode=${mode}`, { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) {
        if (body.error === "FY_LOCKED") toast.error(tp("fyLockedError", { fy: body.fy }));
        else if (body.error === "DATE_LOCKED") toast.error(tp("dateLockedError", { date: formatDateIN(body.date) }));
        else if (body.errorRows) setResult(body);
        else toast.error(body.error ?? tc("error"));
        return;
      }
      if (mode === "dryrun") {
        setResult(body);
      } else {
        toast.success(t("success", { count: body.imported }));
        router.push("/assets" as any);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-muted-foreground">{t("help")}</p>

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <a href="/api/v1/assets/import/template">
            <Download className="mr-1.5 h-4 w-4" />
            {t("downloadTemplate")}
          </a>
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setResult(null);
          }}
        />
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
          <FileSpreadsheet className="mr-1.5 h-4 w-4" />
          {file ? file.name : t("chooseFile")}
        </Button>
        <Button size="sm" disabled={!file || busy} onClick={() => run("dryrun")}>
          <Upload className="mr-1.5 h-4 w-4" />
          {t("dryRun")}
        </Button>
        {result && result.errorRows.length === 0 && result.validRows > 0 && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => run("commit")}
            className="bg-accent hover:bg-accent/90"
          >
            <CheckCircle2 className="mr-1.5 h-4 w-4" />
            {t("commit", { count: result.validRows })}
          </Button>
        )}
      </div>

      {result && (
        <div className="space-y-3">
          <div className="flex gap-6 rounded-md border bg-card p-4 text-sm">
            <div>
              <div className="text-xs text-muted-foreground">{t("totalRows")}</div>
              <div className="text-xl font-semibold tabular-nums">{result.totalRows}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">{t("validRows")}</div>
              <div className="text-xl font-semibold tabular-nums text-success">{result.validRows}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">{t("errorRows")}</div>
              <div className="text-xl font-semibold tabular-nums text-destructive">
                {result.errorRows.length}
              </div>
            </div>
          </div>

          {result.errorRows.length > 0 && (
            <div className="rounded-md border bg-card">
              <div className="flex items-center gap-2 border-b bg-red-50 px-4 py-2 text-sm font-medium text-red-900">
                <AlertTriangle className="h-4 w-4" aria-hidden />
                {t("fixErrors")}
              </div>
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/60">
                  <tr>
                    <th className="w-16 px-3 py-1.5 text-left text-xs font-medium text-muted-foreground">
                      {t("rowNo")}
                    </th>
                    <th className="px-3 py-1.5 text-left text-xs font-medium text-muted-foreground">
                      {t("errors")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.errorRows.slice(0, 100).map((row) => (
                    <tr key={row.rowNo} className="border-b last:border-0">
                      <td className="px-3 py-1.5 tabular-nums">{row.rowNo}</td>
                      <td className="px-3 py-1.5">{row.errors.join("; ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

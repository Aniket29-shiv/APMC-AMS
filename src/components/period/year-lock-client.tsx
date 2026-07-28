"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateIN } from "@/lib/format";
import { Lock, LockOpen } from "lucide-react";

type Fy = {
  code: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  isLocked: boolean;
  lockedAt: string | null;
  dateLockBefore: string | null;
};

export function YearLockClient({ years, canUnlock }: { years: Fy[]; canUnlock: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [unlockTarget, setUnlockTarget] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  async function act(action: "lock" | "unlock", code: string, reasonText?: string) {
    if (action === "lock" && !window.confirm(t("period.lockConfirm", { fy: code }))) return;
    setBusy(true);
    try {
      const res = await fetch("/api/v1/financial-years", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, code, reason: reasonText }),
      });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? t("common.error"));
        return;
      }
      toast.success(t("common.confirm"));
      setUnlockTarget(null);
      setReason("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overflow-x-auto rounded-md border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/60">
          <tr>
            <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">{t("statusBar.fy")}</th>
            <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">{t("common.from")}</th>
            <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">{t("common.to")}</th>
            <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">{t("period.dateLock")}</th>
            <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Status</th>
            <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">{t("common.actions")}</th>
          </tr>
        </thead>
        <tbody>
          {years.map((fy) => (
            <tr key={fy.code} className="border-b last:border-0">
              <td className="px-3 py-2 font-medium">
                {fy.code}
                {fy.isActive && (
                  <span className="pill pill-IN_USE ml-2">{t("period.open")}</span>
                )}
              </td>
              <td className="px-3 py-2">{formatDateIN(fy.startDate)}</td>
              <td className="px-3 py-2">{formatDateIN(fy.endDate)}</td>
              <td className="px-3 py-2">
                {fy.dateLockBefore ? formatDateIN(fy.dateLockBefore) : "—"}
              </td>
              <td className="px-3 py-2">
                {fy.isLocked ? (
                  <span className="pill pill-LOST">
                    <Lock className="mr-1 h-3 w-3" /> {t("period.locked")}
                  </span>
                ) : (
                  <span className="pill pill-IN_USE">
                    <LockOpen className="mr-1 h-3 w-3" /> {t("period.open")}
                  </span>
                )}
              </td>
              <td className="px-3 py-2 text-right">
                {fy.isLocked ? (
                  canUnlock &&
                  (unlockTarget === fy.code ? (
                    <span className="inline-flex items-center gap-1.5">
                      <input
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder={t("period.lockReason")}
                        className="h-7 w-56 rounded border border-input bg-card px-2 text-xs"
                      />
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-7 text-xs"
                        disabled={busy || reason.trim().length < 10}
                        onClick={() => act("unlock", fy.code, reason)}
                      >
                        {t("period.unlockFy")}
                      </Button>
                    </span>
                  ) : (
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setUnlockTarget(fy.code)}>
                      {t("period.unlockFy")}
                    </Button>
                  ))
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    disabled={busy}
                    onClick={() => act("lock", fy.code)}
                  >
                    <Lock className="mr-1 h-3 w-3" />
                    {t("period.lockFy")}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

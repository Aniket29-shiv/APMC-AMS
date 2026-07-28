"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Lock } from "lucide-react";

export function CloseCycleButton({ cycleId, pending }: { cycleId: string; pending: number }) {
  const t = useTranslations("verification");
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function close() {
    if (!window.confirm(t("closeConfirm", { pending }))) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/audits/${cycleId}/close`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) {
        toast.error(body.error ?? "Error");
        return;
      }
      toast.success(t("closed"));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size="sm" variant="destructive" disabled={busy} onClick={close}>
      <Lock className="mr-1.5 h-3.5 w-3.5" />
      {t("closeCycle")}
    </Button>
  );
}

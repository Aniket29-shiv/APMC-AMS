"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatDateIN } from "@/lib/format";
import { CalendarDays, Landmark, User, Lock } from "lucide-react";
import { Link } from "@/i18n/routing";

/** Bottom status bar mirroring the reference software (§5.11):
 *  logged-in user · current APMC · Work Date · active FY · shortcut legend. */
export function StatusBar({
  userName,
  userNameMr,
  orgName,
  workDate,
  fyCode,
  fyLocked,
}: {
  userName: string;
  userNameMr: string;
  orgName: string;
  workDate: string; // ISO
  fyCode: string;
  fyLocked: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();

  return (
    <footer className="no-print fixed bottom-0 left-0 right-0 z-30 flex h-7 items-center gap-4 border-t bg-primary px-3 text-[11px] text-white">
      <span className="flex items-center gap-1">
        <User className="h-3 w-3" aria-hidden />
        {locale === "mr" ? userNameMr || userName : userName}
      </span>
      <span className="flex items-center gap-1">
        <Landmark className="h-3 w-3" aria-hidden />
        {orgName}
      </span>
      <Link href="/utilities/work-date" className="flex items-center gap-1 hover:underline">
        <CalendarDays className="h-3 w-3" aria-hidden />
        {t("statusBar.workDate")}: {formatDateIN(workDate)}
      </Link>
      <span className="flex items-center gap-1">
        {fyLocked && <Lock className="h-3 w-3 text-amber-300" aria-hidden />}
        {t("statusBar.fy")}: {fyCode}
      </span>
      <span className="ml-auto hidden truncate text-white/70 lg:block">
        {t("common.shortcuts")}
      </span>
    </footer>
  );
}

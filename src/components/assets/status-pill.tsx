"use client";

import { useTranslations } from "next-intl";

export function StatusPill({ status }: { status: string }) {
  const t = useTranslations("enums.status");
  return <span className={`pill pill-${status}`}>{t(status as any)}</span>;
}

export function ConditionPill({ condition }: { condition: string }) {
  const t = useTranslations("enums.condition");
  return <span className={`pill pill-condition-${condition}`}>{t(condition as any)}</span>;
}

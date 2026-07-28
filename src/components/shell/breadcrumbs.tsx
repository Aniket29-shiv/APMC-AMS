"use client";

import { usePathname, Link } from "@/i18n/routing";
import { useMessages, useTranslations } from "next-intl";
import { ChevronRight, Home } from "lucide-react";
import { Fragment } from "react";

/** Breadcrumb under the top bar on every inner page (§2.3). */
export function Breadcrumbs() {
  const pathname = usePathname();
  const t = useTranslations();
  const messages = useMessages() as Record<string, any>;

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length <= 1 && (segments[0] === "menu" || segments[0] === "dashboard")) {
    return null;
  }

  function labelFor(seg: string): string {
    if (messages?.nav?.[seg]) return t(`nav.${seg}`);
    if (messages?.menu?.tiles?.[seg]) return t(`menu.tiles.${seg}`);
    if (seg === "new") return t("common.new");
    return decodeURIComponent(seg);
  }

  let href = "";
  return (
    <nav aria-label="Breadcrumb" className="no-print flex items-center gap-1 px-6 py-2 text-xs text-muted-foreground">
      <Link href="/" className="flex items-center hover:text-foreground">
        <Home className="h-3.5 w-3.5" aria-hidden />
      </Link>
      {segments.map((seg, i) => {
        href += `/${seg}`;
        const last = i === segments.length - 1;
        return (
          <Fragment key={href}>
            <ChevronRight className="h-3 w-3" aria-hidden />
            {last ? (
              <span className="font-medium text-foreground">{labelFor(seg)}</span>
            ) : (
              <Link href={href as any} className="hover:text-foreground">
                {labelFor(seg)}
              </Link>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}

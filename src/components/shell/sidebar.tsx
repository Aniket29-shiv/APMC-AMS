"use client";

import { usePathname, Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { SIDEBAR_NAV } from "@/lib/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

export function Sidebar({
  permissions,
  collapsed,
  onToggle,
}: {
  permissions: string[];
  collapsed: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "no-print fixed inset-y-0 left-0 z-40 flex flex-col bg-sidebar text-sidebar-foreground transition-all duration-200",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      <div className="flex h-14 items-center gap-2 border-b border-white/10 px-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-accent font-bold text-white">
          A
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{tc("appShort")} — MSAMB</div>
            <div className="truncate text-[11px] text-sidebar-muted">{tc("appName")}</div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-2" aria-label="Main navigation">
        {SIDEBAR_NAV.map((group) => {
          const items = group.items.filter(
            (i) => !i.permission || permissions.includes(i.permission)
          );
          if (!items.length) return null;
          return (
            <div key={group.group} className="mb-2">
              {!collapsed && (
                <div className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">
                  {t(`groups.${group.group}`)}
                </div>
              )}
              {items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(item.href + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    title={collapsed ? t(item.id) : undefined}
                    className={cn(
                      "flex items-center gap-3 border-l-2 px-4 py-2 text-sm transition-colors",
                      active
                        ? "border-accent bg-sidebar-active font-medium text-white"
                        : "border-transparent text-sidebar-muted hover:bg-sidebar-active/60 hover:text-white",
                      collapsed && "justify-center px-0"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    {!collapsed && <span className="truncate">{t(item.id)}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={onToggle}
        className="flex h-10 items-center justify-center border-t border-white/10 text-sidebar-muted hover:text-white"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
      </button>
    </aside>
  );
}

"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { Search, Bell, LogOut, Landmark } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export function Topbar({
  user,
  orgName,
  notificationCount,
}: {
  user: { name: string; nameMr: string; roleName: string };
  orgName: string;
  notificationCount: number;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState("");

  const otherLocale = locale === "en" ? "mr" : "en";
  const displayName = locale === "mr" ? user.nameMr || user.name : user.name;

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim()) router.push(`/assets?q=${encodeURIComponent(q.trim())}`);
  }

  function switchLocale() {
    const qs = searchParams.toString();
    router.replace((pathname + (qs ? `?${qs}` : "")) as any, { locale: otherLocale });
  }

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-card px-4">
      <form onSubmit={onSearch} className="relative w-full max-w-md" role="search">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("assets.filters.searchPlaceholder")}
          className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t("common.search")}
        />
      </form>

      <div className="ml-auto flex items-center gap-2">
        <div className="hidden items-center gap-1.5 rounded-md border bg-muted/50 px-2.5 py-1.5 text-xs font-medium md:flex">
          <Landmark className="h-3.5 w-3.5 text-primary" aria-hidden />
          <span className="max-w-[220px] truncate">{orgName}</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={switchLocale}
          aria-label={t("common.language")}
          className="font-medium"
        >
          {otherLocale === "mr" ? "मराठी" : "EN"}
        </Button>

        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {notificationCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
              {notificationCount > 99 ? "99+" : notificationCount}
            </span>
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t("auth.profile")}>
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                  {displayName.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="text-sm font-medium">{displayName}</div>
              <div className="text-xs font-normal text-muted-foreground">{user.roleName}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => signOut({ callbackUrl: `/${locale}/login` })}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-4 w-4" />
              {t("auth.signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

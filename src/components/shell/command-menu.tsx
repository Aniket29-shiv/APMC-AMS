"use client";

import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { visibleTiles } from "@/lib/navigation";

/** Ctrl+K fuzzy search across every tile, in either language (§5.11). */
export function CommandMenu({ permissions }: { permissions: string[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations("menu");
  const tEn = useTranslations("menu"); // current-locale label
  const tiles = visibleTiles(permissions);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder={t("searchPlaceholder")} />
      <CommandList>
        <CommandEmpty>{t("noTiles")}</CommandEmpty>
        {(["transactions", "reports", "verification", "masters", "utilities", "settings"] as const).map(
          (tab) => {
            const tabTiles = tiles.filter((tile) => tile.tab === tab);
            if (!tabTiles.length) return null;
            return (
              <CommandGroup key={tab} heading={t(`tabs.${tab}`)}>
                {tabTiles.map((tile) => {
                  const Icon = tile.icon;
                  return (
                    <CommandItem
                      key={tile.id}
                      value={`${tEn(`tiles.${tile.id}`)} ${tile.id}`}
                      onSelect={() => {
                        setOpen(false);
                        router.push(tile.href as any);
                      }}
                    >
                      <Icon className="mr-2 h-4 w-4" aria-hidden />
                      {t(`tiles.${tile.id}`)}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            );
          }
        )}
      </CommandList>
    </CommandDialog>
  );
}

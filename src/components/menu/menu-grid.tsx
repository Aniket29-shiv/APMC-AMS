"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/routing";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TILES, type MenuTab } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { Pin, Search } from "lucide-react";

export type TileData = {
  id: string;
  href: string;
  tab: MenuTab;
  labelEn: string;
  labelMr: string;
};

const TAB_ORDER: MenuTab[] = [
  "transactions",
  "reports",
  "verification",
  "masters",
  "utilities",
  "settings",
];

function iconFor(id: string) {
  return TILES.find((t) => t.id === id)?.icon;
}

function TileButton({
  tile,
  pinned,
  onTogglePin,
  onOpen,
}: {
  tile: TileData;
  pinned: boolean;
  onTogglePin: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const locale = useLocale();
  const Icon = iconFor(tile.id);
  const primary = locale === "mr" ? tile.labelMr : tile.labelEn;
  const secondary = locale === "mr" ? tile.labelEn : tile.labelMr;

  return (
    <div className="group relative">
      <Link
        href={tile.href as any}
        onClick={() => onOpen(tile.id)}
        className={cn(
          "flex h-[92px] w-full flex-col items-start justify-between rounded-md border bg-card p-3",
          "transition-colors hover:border-primary hover:bg-primary/5",
          "focus-visible:ring-2 focus-visible:ring-ring"
        )}
      >
        {Icon && <Icon className="h-5 w-5 text-primary" aria-hidden />}
        <div className="min-w-0 text-left">
          <div className="truncate text-[13px] font-medium leading-tight">{primary}</div>
          <div className="truncate text-[11px] leading-tight text-muted-foreground">
            {secondary}
          </div>
        </div>
      </Link>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          onTogglePin(tile.id);
        }}
        aria-label={pinned ? `Unpin ${tile.labelEn}` : `Pin ${tile.labelEn}`}
        className={cn(
          "absolute right-1.5 top-1.5 rounded p-1 text-muted-foreground hover:bg-muted",
          pinned ? "opacity-100 text-accent" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        )}
      >
        <Pin className={cn("h-3.5 w-3.5", pinned && "fill-current")} />
      </button>
    </div>
  );
}

export function MenuGrid({
  tiles,
  pinned: initialPinned,
  recent,
}: {
  tiles: TileData[];
  pinned: string[];
  recent: string[];
}) {
  const t = useTranslations("menu");
  const [query, setQuery] = useState("");
  const [pinned, setPinned] = useState<string[]>(initialPinned);

  const byId = useMemo(() => new Map(tiles.map((tile) => [tile.id, tile])), [tiles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tiles;
    return tiles.filter(
      (tile) =>
        tile.labelEn.toLowerCase().includes(q) || tile.labelMr.toLowerCase().includes(q)
    );
  }, [tiles, query]);

  async function togglePin(id: string) {
    const next = pinned.includes(id) ? pinned.filter((p) => p !== id) : [...pinned, id];
    setPinned(next);
    await fetch("/api/v1/me/tiles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: next }),
    });
  }

  function recordRecent(id: string) {
    // fire and forget — server keeps last 8
    fetch("/api/v1/me/tiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tileId: id }),
      keepalive: true,
    });
  }

  const pinnedTiles = pinned.map((id) => byId.get(id)).filter(Boolean) as TileData[];
  const recentTiles = recent
    .map((id) => byId.get(id))
    .filter((tile) => tile && !pinned.includes(tile.id)) as TileData[];

  const grid = "grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7";

  return (
    <div className="py-4">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-lg font-semibold">{t("title")}</h1>
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="h-9 w-full rounded-md border border-input bg-card pl-8 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t("searchPlaceholder")}
          />
        </div>
      </div>

      {!query && (pinnedTiles.length > 0 || recentTiles.length > 0) && (
        <div className="mb-5 space-y-4">
          {pinnedTiles.length > 0 && (
            <section aria-label={t("pinned")}>
              <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("pinned")}
              </h2>
              <div className={grid}>
                {pinnedTiles.map((tile) => (
                  <TileButton key={tile.id} tile={tile} pinned onTogglePin={togglePin} onOpen={recordRecent} />
                ))}
              </div>
            </section>
          )}
          {recentTiles.length > 0 && (
            <section aria-label={t("recent")}>
              <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("recent")}
              </h2>
              <div className={grid}>
                {recentTiles.slice(0, 7).map((tile) => (
                  <TileButton
                    key={tile.id}
                    tile={tile}
                    pinned={false}
                    onTogglePin={togglePin}
                    onOpen={recordRecent}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {query ? (
        <div className={grid}>
          {filtered.map((tile) => (
            <TileButton
              key={tile.id}
              tile={tile}
              pinned={pinned.includes(tile.id)}
              onTogglePin={togglePin}
              onOpen={recordRecent}
            />
          ))}
          {!filtered.length && (
            <p className="col-span-full py-8 text-center text-sm text-muted-foreground">
              {t("noTiles")}
            </p>
          )}
        </div>
      ) : (
        <Tabs defaultValue="transactions">
          <TabsList className="mb-3 h-9">
            {TAB_ORDER.map((tab) =>
              tiles.some((tile) => tile.tab === tab) ? (
                <TabsTrigger key={tab} value={tab} className="text-xs">
                  {t(`tabs.${tab}`)}
                </TabsTrigger>
              ) : null
            )}
          </TabsList>
          {TAB_ORDER.map((tab) => (
            <TabsContent key={tab} value={tab}>
              <div className={grid}>
                {tiles
                  .filter((tile) => tile.tab === tab)
                  .map((tile) => (
                    <TileButton
                      key={tile.id}
                      tile={tile}
                      pinned={pinned.includes(tile.id)}
                      onTogglePin={togglePin}
                      onOpen={recordRecent}
                    />
                  ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}

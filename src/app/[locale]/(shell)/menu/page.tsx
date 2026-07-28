import { getSessionUser } from "@/lib/auth/tenant";
import { db } from "@/lib/db";
import { MenuGrid, type TileData } from "@/components/menu/menu-grid";
import { visibleTiles } from "@/lib/navigation";
import enMessages from "@/messages/en.json";
import mrMessages from "@/messages/mr.json";

export default async function MenuPage() {
  const user = (await getSessionUser())!;
  const dbUser = await db.user.findUnique({
    where: { id: user.id },
    select: { pinnedTiles: true, recentTiles: true },
  });

  const enTiles = (enMessages as any).menu.tiles as Record<string, string>;
  const mrTiles = (mrMessages as any).menu.tiles as Record<string, string>;

  const tiles: TileData[] = visibleTiles(user.permissions).map((t) => ({
    id: t.id,
    href: t.href,
    tab: t.tab,
    labelEn: enTiles[t.id] ?? t.id,
    labelMr: mrTiles[t.id] ?? t.id,
  }));

  return (
    <MenuGrid
      tiles={tiles}
      pinned={(dbUser?.pinnedTiles as string[]) ?? []}
      recent={(dbUser?.recentTiles as string[]) ?? []}
    />
  );
}

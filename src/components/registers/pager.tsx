import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

/** Server-rendered pager for the read-only register pages: total count + Prev/Next links. */
export async function RegisterPager({
  page,
  total,
  pageSize,
  basePath,
  params = {},
}: {
  page: number;
  total: number;
  pageSize: number;
  basePath: string;
  params?: Record<string, string | undefined>;
}) {
  const t = await getTranslations();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) sp.set(key, value);
    }
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };
  const btn = "rounded border px-2.5 py-1 text-xs";

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-sm text-muted-foreground">
      <span>{t("registers.shared.records", { count: total })}</span>
      <div className="flex items-center gap-2">
        <span className="text-xs">{t("registers.shared.pageOf", { page, pages })}</span>
        {page > 1 ? (
          <Link href={href(page - 1) as any} className={`${btn} hover:bg-muted`}>
            {t("common.previous")}
          </Link>
        ) : (
          <span className={`${btn} opacity-40`}>{t("common.previous")}</span>
        )}
        {page < pages ? (
          <Link href={href(page + 1) as any} className={`${btn} hover:bg-muted`}>
            {t("common.next")}
          </Link>
        ) : (
          <span className={`${btn} opacity-40`}>{t("common.next")}</span>
        )}
      </div>
    </div>
  );
}

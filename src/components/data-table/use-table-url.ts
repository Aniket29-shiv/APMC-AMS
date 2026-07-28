"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "@/i18n/routing";
import { useSearchParams } from "next/navigation";

/** URL-driven table state: filters, sort and pagination live in searchParams,
 *  so the server component re-queries on every change (server-side pagination). */
export function useTableUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const setParams = useCallback(
    (updates: Record<string, string | number | null>, resetPage = true) => {
      const params = new URLSearchParams(searchParams.toString());
      if (resetPage) params.delete("page");
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "" || value === undefined) params.delete(key);
        else params.set(key, String(value));
      }
      router.replace(`${pathname}?${params.toString()}` as any, { scroll: false });
    },
    [router, pathname, searchParams]
  );

  return { searchParams, setParams };
}

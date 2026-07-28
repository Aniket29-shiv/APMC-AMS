"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";

export type AssetOption = {
  id: string;
  assetCode: string;
  name: string;
  nameMr: string;
  orgId: string;
  status: string;
};

/** Keyboard-first async asset lookup (the F2-style search field). */
export function AssetCombobox({
  value,
  onChange,
  autoFocus,
}: {
  value: AssetOption | null;
  onChange: (asset: AssetOption | null) => void;
  autoFocus?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<AssetOption[]>([]);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) return setOptions([]);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/assets?q=${encodeURIComponent(query.trim())}&pageSize=10`,
          { signal: controller.signal }
        );
        const data = await res.json();
        setOptions(
          (data.rows ?? []).map((r: any) => ({
            id: r.id,
            assetCode: r.assetCode,
            name: r.name,
            nameMr: r.nameMr,
            orgId: r.orgId,
            status: r.status,
          }))
        );
        setOpen(true);
        setHighlight(0);
      } catch {
        /* aborted */
      }
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function select(option: AssetOption) {
    onChange(option);
    setOpen(false);
    setQuery("");
  }

  if (value) {
    return (
      <div className="flex h-8 items-center justify-between gap-2 rounded-md border border-input bg-muted/40 px-2 text-sm">
        <span className="truncate">
          <span className="font-mono text-xs text-primary">{value.assetCode}</span>{" "}
          — {locale === "mr" ? value.nameMr : value.name}
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="text-xs text-muted-foreground hover:text-destructive"
        >
          ✕
        </button>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="relative">
      <Search className="absolute left-2 top-2 h-4 w-4 text-muted-foreground" aria-hidden />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (!open || !options.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setHighlight((h) => Math.min(h + 1, options.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setHighlight((h) => Math.max(h - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            select(options[highlight]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={t("movement.selectAsset")}
        autoFocus={autoFocus}
        className="h-8 w-full rounded-md border border-input bg-card pl-8 pr-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        role="combobox"
        aria-expanded={open}
        aria-label={t("movement.selectAsset")}
      />
      {open && options.length > 0 && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-md border bg-card shadow-md">
          {options.map((option, i) => (
            <li key={option.id}>
              <button
                type="button"
                onClick={() => select(option)}
                className={cn(
                  "flex w-full flex-col items-start px-2 py-1.5 text-left text-sm hover:bg-muted",
                  i === highlight && "bg-primary/10"
                )}
              >
                <span className="font-mono text-xs text-primary">{option.assetCode}</span>
                <span className="truncate">
                  {locale === "mr" ? option.nameMr : option.name}
                  <span className="ml-2 text-[11px] text-muted-foreground">{option.status}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

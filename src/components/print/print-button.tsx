"use client";

import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

export function PrintButton() {
  const t = useTranslations("common");
  return (
    <Button onClick={() => window.print()} size="sm" className="no-print bg-accent hover:bg-accent/90">
      <Printer className="mr-1.5 h-4 w-4" />
      {t("print")}
    </Button>
  );
}

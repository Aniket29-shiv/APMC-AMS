import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/components/auth/login-form";
import { Landmark } from "lucide-react";

export default async function LoginPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  const t = await getTranslations("auth");

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary/95 p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/10 ring-2 ring-white/30">
            <Landmark className="h-7 w-7" aria-hidden />
          </div>
          <h1 className="text-xl font-semibold">{t("title")}</h1>
          <p className="mt-1 text-sm text-white/70">{t("subtitle")}</p>
        </div>
        <div className="rounded-lg border bg-card p-6 shadow-lg">
          <LoginForm locale={locale} />
        </div>
        <p className="mt-4 text-center text-xs text-white/50">
          Government of Maharashtra · महाराष्ट्र शासन
        </p>
      </div>
    </div>
  );
}

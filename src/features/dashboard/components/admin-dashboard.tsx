"use client";

import {
  Boxes,
  CalendarDays,
  Store,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  formatDate,
  formatDateKey,
  formatNumber,
} from "@/lib/format";
import type { Locale } from "@/i18n/routing";
import { getDashboardData } from "../services/dashboard-service";
import { DashboardKpiCard } from "./dashboard-kpi-card";
import { InventorySummary, RecentActivity } from "./dashboard-sections";

type AdminDashboardProps = {
  locale: Locale;
};

export function AdminDashboard({
  locale,
}: AdminDashboardProps) {
  const [referenceDate, setReferenceDate] = useState("2026-11-13");
  const [currentDateLabel, setCurrentDateLabel] = useState<string | null>(null);
  const t = useTranslations("dashboard");
  const profile = useTranslations("profile");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const now = new Date();
      setReferenceDate(formatDateKey(now));
      setCurrentDateLabel(formatDate(now, locale, { dateStyle: "full" }));
    }, 0);

    return () => window.clearTimeout(timer);
  }, [locale]);

  const data = getDashboardData(
    "last7Days",
    new Date(`${referenceDate}T12:00:00.000Z`),
  );
  const currencyLocale = locale;

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-6 sm:space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p
            aria-label={t("todayLabel")}
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <CalendarDays aria-hidden="true" className="size-4" />
            {currentDateLabel ?? (
              <span
                aria-hidden="true"
                className="inline-block h-4 w-44 animate-pulse rounded-md bg-muted"
              />
            )}
          </p>
          <h1 className="type-page-title mt-2">
            {t("welcome", { name: profile("name") })}
          </h1>
          <p className="type-secondary mt-2">{t("overviewDescription")}</p>
        </div>
      </section>

      <section aria-label={t("kpis.sectionLabel")} className="grid gap-4 sm:grid-cols-2">
        <DashboardKpiCard
          title={t("kpis.branches")}
          value={formatNumber(data.branchCount, currencyLocale)}
          icon={Store}
          locale={currencyLocale}
        />
        <DashboardKpiCard
          title={t("kpis.products")}
          value={formatNumber(data.productCount, currencyLocale)}
          icon={Boxes}
          locale={currencyLocale}
        />
      </section>

      <section className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(19rem,1fr)]">
        <InventorySummary inventory={data.inventory} locale={currencyLocale} />
      </section>

      <section aria-label={t("activity.title")}>
        <RecentActivity activities={data.activities} locale={currencyLocale} />
      </section>
    </div>
  );
}

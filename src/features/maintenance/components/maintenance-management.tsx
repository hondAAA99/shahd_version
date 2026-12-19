"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { MaintenanceOrdersManagement } from "./maintenance-orders-management";
import { MaintenanceStatisticsPanel } from "./maintenance-statistics-panel";
import { SparesManagement } from "./spares-management";
import { MaintenanceCashierDashboard } from "./maintenance-cashier-dashboard";

const sections = ["orders", "cashier", "statistics", "spares"] as const;
type MaintenanceSection = (typeof sections)[number];

export function MaintenanceManagement() {
  const t = useTranslations("maintenanceSpares");
  const locale = useLocale();
  const [section, setSection] = useState<MaintenanceSection>("orders");

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div
        role="tablist"
        aria-label={t("tabs.label")}
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {sections.map((item, index) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={section === item}
            id={`maintenance-tab-${item}`}
            aria-controls={`maintenance-panel-${item}`}
            onClick={() => setSection(item)}
            onKeyDown={(event) => {
              const nextKey = locale === "ar" ? "ArrowLeft" : "ArrowRight";
              const previousKey = locale === "ar" ? "ArrowRight" : "ArrowLeft";
              const nextIndex =
                event.key === nextKey
                  ? (index + 1) % sections.length
                  : event.key === previousKey
                    ? (index - 1 + sections.length) % sections.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? sections.length - 1
                        : null;

              if (nextIndex !== null) {
                event.preventDefault();
                setSection(sections[nextIndex]);
                event.currentTarget.parentElement
                  ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                  [nextIndex]?.focus();
              }
            }}
            className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              section === item
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(`tabs.${item}`)}
          </button>
        ))}
      </div>

      <section
        role="tabpanel"
        id={`maintenance-panel-${section}`}
        aria-labelledby={`maintenance-tab-${section}`}
        tabIndex={0}
      >
        {section === "orders" ? (
          <MaintenanceOrdersManagement />
        ) : section === "cashier" ? (
          <MaintenanceCashierDashboard adminMode />
        ) : section === "statistics" ? (
          <MaintenanceStatisticsPanel />
        ) : (
          <SparesManagement />
        )}
      </section>
    </div>
  );
}

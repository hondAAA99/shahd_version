"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type KeyboardEvent } from "react";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { BranchSuppliesHistory } from "@/features/branches/components/branch-supplies-history";
import { BranchSafesPanel } from "@/features/branches/components/branch-safes-panel";
import { EmployeeBranchSupplyStatusPanel } from "./employee-branch-supply-status-panel";
import { EmployeeMaintenanceRecordsPanel } from "./employee-maintenance-records-panel";
import { EmployeeSalesRecordsPanel } from "./employee-sales-records-panel";
import { EmployeeOwnSessionPanel } from "./employee-session-sections";
import { EmployeeSessionHistoryPanel } from "./employee-session-history-panel";

const sections = ["ownSession", "sessionHistory", "records"] as const;
type Section = (typeof sections)[number];

export function EmployeeDashboard() {
  const t = useTranslations("employees.employeeDashboard");
  const locale = useLocale();
  const { token, user } = useAuth();
  const [section, setSection] = useState<Section>("ownSession");

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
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

    if (nextIndex === null) return;
    event.preventDefault();
    setSection(sections[nextIndex]);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]
      ?.focus();
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header>
        <h1 className="type-page-title">
          {user?.role === "cashier" ? t("cashierTitle") : t("title")}
        </h1>
        <p className="type-secondary mt-2">
          {user?.role === "cashier"
            ? t("cashierDescription")
            : t("description")}
        </p>
      </header>

      <div
        role="tablist"
        aria-label={
          user?.role === "cashier"
            ? t("cashierSectionsLabel")
            : t("sections.label")
        }
        className="flex gap-1 overflow-x-auto border-b border-border"
      >
        {sections.map((item, index) => (
          <button
            key={item}
            id={`employee-dashboard-tab-${item}`}
            type="button"
            role="tab"
            aria-selected={section === item}
            aria-controls={`employee-dashboard-panel-${item}`}
            onClick={() => setSection(item)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
            className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              section === item
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {item === "records" && user?.role === "cashier"
              ? t("sections.branchSupply")
              : t(`sections.${item}`)}
          </button>
        ))}
      </div>

      <section
        id={`employee-dashboard-panel-${section}`}
        role="tabpanel"
        aria-labelledby={`employee-dashboard-tab-${section}`}
        tabIndex={0}
        className="space-y-4"
      >
        {section === "ownSession" ? (
          <EmployeeOwnSessionPanel />
        ) : section === "sessionHistory" ? (
          <EmployeeSessionHistoryPanel />
        ) : user?.role === "cashier" ? (
          user.branchId ? (
            <>
              <EmployeeBranchSupplyStatusPanel branchId={user.branchId} />
              <BranchSafesPanel branchId={user.branchId} />
              <BranchSuppliesHistory
                branches={[]}
                canManage={false}
                token={token}
                refreshKey={0}
                branchId={user.branchId}
                title={t("branchSupply.title")}
                description={t("branchSupply.description")}
              />
            </>
          ) : (
            <Card className="gap-2 p-8 text-center">
              <h2 className="type-section-title">{t("branchSupply.title")}</h2>
              <p className="text-sm text-muted-foreground">
                {t("branchSupply.unassigned")}
              </p>
            </Card>
          )
        ) : user?.role === "salesman" ? (
          <EmployeeSalesRecordsPanel />
        ) : user?.role === "maintenance-worker" ? (
          <EmployeeMaintenanceRecordsPanel />
        ) : (
          <Card className="gap-2 p-8 text-center">
            <h2 className="type-section-title">{t(`sections.${section}`)}</h2>
            <p className="text-sm text-muted-foreground">
              {t("comingSoon")}
            </p>
          </Card>
        )}
      </section>
    </div>
  );
}

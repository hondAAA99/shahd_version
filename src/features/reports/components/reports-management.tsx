"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listBranchesFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { BranchSuppliesHistory } from "@/features/branches/components/branch-supplies-history";
import { BranchInventoryManagement } from "@/features/branches/components/branch-inventory-management";
import { EmployeesManagement } from "@/features/employees/components/employees-management";
import { StockHistoryManagement } from "@/features/inventory/components/stock-history-management";
import { MaintenanceSpareTransferHistory } from "@/features/maintenance/components/maintenance-spare-transfer-history";
import { MaintenanceStatisticsPanel } from "@/features/maintenance/components/maintenance-statistics-panel";
import { SupplierFinancialRecordsManagement } from "@/features/suppliers/components/supplier-financial-records-management";
import { TransfersManagement } from "@/features/transfers/components/transfers-management";
import { WalletsManagement } from "@/features/wallets/components/wallets-management";
import { SalesStatisticsPanel } from "@/features/dashboard/components/sales-statistics-panel";

type ReportGroup = "sales" | "maintenance" | "inventory" | "suppliers" | "branches" | "employees" | "wallets";
type ReportItem = "salesDashboard" | "maintenanceStatistics" | "stockHistory" | "stockTransfers" | "inventorySpareTransfers" | "supplierTransactions" | "supplyHistory" | "branchStockTransfers" | "sessionHistory" | "walletTransactions";

const itemsByGroup: Record<ReportGroup, readonly ReportItem[]> = {
  sales: ["salesDashboard"],
  maintenance: ["maintenanceStatistics"],
  inventory: ["stockHistory", "stockTransfers", "inventorySpareTransfers"],
  suppliers: ["supplierTransactions"],
  branches: ["supplyHistory", "branchStockTransfers"],
  employees: ["sessionHistory"],
  wallets: ["walletTransactions"],
};

export function ReportsManagement() {
  const t = useTranslations("reports");
  const { token, user } = useAuth();
  const allowedGroups = useMemo<ReportGroup[]>(() => {
    if (user?.role === "admin") return ["sales", "maintenance", "inventory", "suppliers", "branches", "employees", "wallets"];
    if (user?.role === "inventory-man") return ["inventory", "suppliers"];
    if (user?.role === "cashier") return ["branches"];
    return [];
  }, [user?.role]);
  const [selectedGroup, setSelectedGroup] = useState<ReportGroup>("sales");
  const [selectedItems, setSelectedItems] = useState<Partial<Record<ReportGroup, ReportItem>>>({});
  const [branches, setBranches] = useState<Branch[]>([]);
  const group = allowedGroups.includes(selectedGroup) ? selectedGroup : allowedGroups[0];
  const selectedItem = group
    ? (selectedItems[group] ?? itemsByGroup[group][0])
    : undefined;

  useEffect(() => {
    if (!token || user?.role !== "admin") return;
    let active = true;
    void listBranchesFromApi(token).then((result) => {
      if (active) setBranches(result);
    }).catch(() => {
      if (active) setBranches([]);
    });
    return () => { active = false; };
  }, [token, user?.role]);

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-6">
      <header>
        <h1 className="type-page-title">{t("title")}</h1>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>
      <nav role="tablist" aria-label={t("groupsLabel")} className="flex gap-1 overflow-x-auto border-b border-border">
        {allowedGroups.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={group === item} aria-controls={`reports-panel-${item}`} id={`reports-tab-${item}`} onClick={() => setSelectedGroup(item)} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium ${group === item ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t(`groups.${item}`)}
          </button>
        ))}
      </nav>
      {group && selectedItem && (
        <section id={`reports-panel-${group}`} role="tabpanel" aria-labelledby={`reports-tab-${group}`} tabIndex={0} className="space-y-5">
          <nav role="tablist" aria-label={t("itemsLabel")} className="flex gap-1 overflow-x-auto border-b border-border">
            {itemsByGroup[group].map((item) => (
              <button key={item} type="button" role="tab" aria-selected={selectedItem === item} aria-controls={`reports-content-${item}`} id={`reports-item-${item}`} onClick={() => setSelectedItems((current) => ({ ...current, [group]: item }))} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium ${selectedItem === item ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                {t(`items.${item}`)}
              </button>
            ))}
          </nav>
          <div id={`reports-content-${selectedItem}`} role="tabpanel" aria-labelledby={`reports-item-${selectedItem}`} tabIndex={0}>
            {selectedItem === "salesDashboard" && <SalesStatisticsPanel />}
            {selectedItem === "maintenanceStatistics" && <MaintenanceStatisticsPanel />}
            {selectedItem === "stockHistory" && <StockHistoryManagement />}
            {selectedItem === "stockTransfers" && <TransfersManagement showCreateButton={false} />}
            {selectedItem === "inventorySpareTransfers" && <MaintenanceSpareTransferHistory kind="inventory" />}
            {selectedItem === "supplierTransactions" && <SupplierFinancialRecordsManagement kind="transactions" showCreateButton={false} />}
            {selectedItem === "supplyHistory" && <BranchSuppliesHistory branches={branches} canManage={user?.role === "admin"} token={token} refreshKey={0} branchId={user?.role === "cashier" ? user.branchId : undefined} />}
            {selectedItem === "branchStockTransfers" && <BranchInventoryManagement initialSection="transferHistory" hideSectionNavigation />}
            {selectedItem === "sessionHistory" && <EmployeesManagement initialSection="sessionHistory" hideSectionNavigation />}
            {selectedItem === "walletTransactions" && <WalletsManagement initialSection="transactions" hideSectionNavigation />}
          </div>
        </section>
      )}
    </div>
  );
}

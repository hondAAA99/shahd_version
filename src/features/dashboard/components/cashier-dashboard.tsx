"use client";

import {
  Banknote,
  CalendarDays,
  ChartNoAxesCombined,
  Clock3,
  MapPin,
  ReceiptText,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  formatCurrency,
  formatDate,
  formatDateKey,
  formatNumber,
} from "@/lib/format";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { getBranchDetailsFromApi } from "@/features/branches/services/branches-api-service";
import type { Branch } from "@/features/branches/types/branch";
import { listBranchWorkers } from "@/features/employees/services/employees-api-service";
import type { BranchSalesman } from "@/features/employees/types/employee";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { ApiClientError } from "@/lib/api-client";
import {
  cancelReceipt,
  confirmSale,
  getReceiptDetails,
  listReceipts,
  type ReceiptApiDocument,
  type ReceiptPage,
} from "@/features/sales/services/sales-api-service";
import {
  mapReceiptApiRecord,
  mapReceiptDetails,
  type ReceiptPrintData,
} from "@/features/sales/services/receipt-adapter";
import { ReceiptPrintDocument } from "@/features/sales/components/receipt-print-document";
import { getCashierDashboardData } from "../services/cashier-dashboard-service";
import type {
  CashierDashboardData,
  CashierReceiptFilters,
  CashierReceipt,
} from "../types/cashier-dashboard";
import { DashboardKpiCard } from "./dashboard-kpi-card";
import { CashierReceiptDetailsSheet } from "./cashier-receipt-details-sheet";
import { CashierReceiptsTable } from "./cashier-receipts-table";
import { CreateSaleSheet } from "@/features/sales/components/create-sale-sheet";
import {
  CashierReceiptConfirmationDialog,
  type ReceiptConfirmationValues,
} from "./cashier-receipt-confirmation-dialog";
import { CashierReceiptCancellationDialog } from "./cashier-receipt-cancellation-dialog";
import { DeferredSalesSection } from "@/features/sales/components/deferred-sales-section";
import { SalesReceiptRefundSheet } from "@/features/sales/components/sales-receipt-refund-sheet";

type CashierDashboardProps = {
  locale: Locale;
};

type LoadState = "loading" | "ready" | "error";
type BranchLoadState = "loading" | "ready" | "error";
type ReceiptLoadState = "loading" | "ready" | "error";
type EmployeeFilterLoadState = "loading" | "ready" | "error";
type CashierSalesSection = "receipts" | "deferred";
type CashierReceiptPage = Omit<ReceiptPage, "data"> & {
  data: CashierReceipt[];
};

const initialReceiptFilters: CashierReceiptFilters = {
  receiptNumber: "",
  dateFrom: "",
  dateTo: "",
  status: "",
  paymentMethod: "",
  employeeId: "",
};
const receiptPageSize = 10;

export function CashierDashboard({ locale }: CashierDashboardProps) {
  const t = useTranslations("cashierDashboard");
  const salesManagement = useTranslations("salesManagement");
  const sales = useTranslations("saleWorkflow");
  const router = useRouter();
  const { token, user, isLoading: authLoading } = useAuth();
  const [dateKey, setDateKey] = useState("2026-11-14");
  const [dateLabel, setDateLabel] = useState<string | null>(null);
  const [activeSalesSection, setActiveSalesSection] =
    useState<CashierSalesSection>("receipts");
  const [createDeferredSaleOpen, setCreateDeferredSaleOpen] = useState(false);
  const [data, setData] = useState<CashierDashboardData | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [retryCount, setRetryCount] = useState(0);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [branchLoadState, setBranchLoadState] =
    useState<BranchLoadState>("loading");
  const [branchRetryCount, setBranchRetryCount] = useState(0);
  const [viewingReceipt, setViewingReceipt] = useState<CashierReceipt | null>(
    null,
  );
  const [refundingReceipt, setRefundingReceipt] =
    useState<ReceiptApiDocument | null>(null);
  const [receiptPage, setReceiptPage] = useState<CashierReceiptPage | null>(
    null,
  );
  const [receiptPageNumber, setReceiptPageNumber] = useState(1);
  const [receiptLoadState, setReceiptLoadState] =
    useState<ReceiptLoadState>("loading");
  const [receiptLoadError, setReceiptLoadError] = useState("");
  const [receiptRetryCount, setReceiptRetryCount] = useState(0);
  const [receiptFilters, setReceiptFilters] = useState<CashierReceiptFilters>(
    initialReceiptFilters,
  );
  const [debouncedReceiptFilters, setDebouncedReceiptFilters] =
    useState<CashierReceiptFilters>(initialReceiptFilters);
  const [receiptEmployees, setReceiptEmployees] = useState<BranchSalesman[]>(
    [],
  );
  const [employeeFilterLoadState, setEmployeeFilterLoadState] =
    useState<EmployeeFilterLoadState>("loading");
  const [employeeFilterLoadError, setEmployeeFilterLoadError] = useState("");
  const [employeeFilterRetryCount, setEmployeeFilterRetryCount] = useState(0);
  const [printingReceiptId, setPrintingReceiptId] = useState<string | null>(
    null,
  );
  const [printReceipt, setPrintReceipt] = useState<ReceiptPrintData | null>(
    null,
  );
  const [printError, setPrintError] = useState("");
  const [createSaleOpen, setCreateSaleOpen] = useState(false);
  const [saleFeedback, setSaleFeedback] = useState("");
  const [confirmingReceipt, setConfirmingReceipt] =
    useState<CashierReceipt | null>(null);
  const [cancelingReceipt, setCancelingReceipt] =
    useState<CashierReceipt | null>(null);
  const [confirmingReceiptId, setConfirmingReceiptId] = useState<string | null>(
    null,
  );
  const [cancelingReceiptId, setCancelingReceiptId] = useState<string | null>(
    null,
  );
  const [receiptActionError, setReceiptActionError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const now = new Date();
      setDateKey(formatDateKey(now));
      setDateLabel(formatDate(now, locale, { dateStyle: "full" }));
    }, 0);

    return () => window.clearTimeout(timer);
  }, [locale]);

  useEffect(() => {
    let active = true;

    void Promise.resolve()
      .then(() => {
        if (!user?.branchId || user.role !== "cashier") {
          throw new Error("The current cashier has no assigned branch.");
        }
        return getCashierDashboardData(dateKey, user.branchId, user.name);
      })
      .then((result) => {
        if (!active) return;
        setData(result);
        setLoadState("ready");
      })
      .catch(() => {
        if (active) setLoadState("error");
      });

    return () => {
      active = false;
    };
  }, [dateKey, retryCount, user]);

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(async () => {
      if (!active) return;
      setBranch(null);

      if (authLoading) return;

      if (!token || user?.role !== "cashier" || !user.branchId) {
        setBranchLoadState("error");
        return;
      }

      setBranchLoadState("loading");
      try {
        const details = await getBranchDetailsFromApi(token, user.branchId);
        if (!active) return;
        setBranch(details.branch);
        setBranchLoadState("ready");
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        setBranchLoadState("error");
      }
    });

    return () => {
      active = false;
    };
  }, [authLoading, branchRetryCount, router, t, token, user]);

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(async () => {
      if (!active || authLoading) return;
      setEmployeeFilterLoadState("loading");
      setEmployeeFilterLoadError("");

      if (!token || user?.role !== "cashier" || !user.branchId) {
        setReceiptEmployees([]);
        setEmployeeFilterLoadState("error");
        setEmployeeFilterLoadError(t("receipts.employeesLoadError"));
        return;
      }

      try {
        const employees = await listBranchWorkers(token, "salesMan");
        if (!active) return;
        setReceiptEmployees(employees);
        setEmployeeFilterLoadState("ready");
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        setEmployeeFilterLoadState("error");
        setEmployeeFilterLoadError(t("receipts.employeesLoadError"));
      }
    });

    return () => {
      active = false;
    };
  }, [
    authLoading,
    employeeFilterRetryCount,
    router,
    t,
    token,
    user?.branchId,
    user?.role,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedReceiptFilters(receiptFilters),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [receiptFilters]);

  useEffect(() => {
    let active = true;

    void Promise.resolve().then(async () => {
      if (!active) return;
      setReceiptLoadState("loading");
      setReceiptLoadError("");

      if (authLoading) return;

      if (!token || user?.role !== "cashier") {
        setReceiptPage(null);
        setReceiptLoadState("error");
        setReceiptLoadError(t("receipts.loadError"));
        return;
      }

      try {
        const result = await listReceipts(token, {
          role: "cashier",
          page: receiptPageNumber,
          limit: receiptPageSize,
          ...debouncedReceiptFilters,
        });
        const receipts = result.data.map(mapReceiptApiRecord);
        if (!active) return;
        setReceiptPage({ ...result, data: receipts });
        setReceiptPageNumber(result.page);
        setReceiptLoadState("ready");
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiClientError && error.status === 401) {
          router.replace("/access-denied");
        }
        setReceiptPage(null);
        setReceiptLoadState("error");
        setReceiptLoadError(t("receipts.loadError"));
      }
    });

    return () => {
      active = false;
    };
  }, [
    authLoading,
    receiptPageNumber,
    receiptRetryCount,
    router,
    t,
    token,
    user?.role,
    debouncedReceiptFilters,
  ]);

  useEffect(() => {
    if (!printReceipt) return;

    function handleAfterPrint() {
      setPrintReceipt(null);
    }

    window.addEventListener("afterprint", handleAfterPrint);
    const timer = window.setTimeout(() => window.print(), 100);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [printReceipt]);

  if (loadState === "loading") {
    return (
      <div className="mx-auto w-full max-w-[90rem] space-y-6">
        <Card
          aria-label={t("states.loading")}
          className="min-h-64 items-center justify-center"
        >
          <p role="status" className="text-sm text-muted-foreground">
            {t("states.loading")}
          </p>
        </Card>
      </div>
    );
  }

  if (loadState === "error" || !data) {
    return (
      <div className="mx-auto w-full max-w-[90rem]">
        <Card className="min-h-64 items-center justify-center gap-4 text-center">
          <p role="alert" className="text-sm text-destructive">
            {t("states.loadError")}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setLoadState("loading");
              setRetryCount((count) => count + 1);
            }}
          >
            {t("actions.retry")}
          </Button>
        </Card>
      </div>
    );
  }

  const branchName =
    branch?.name ??
    (branchLoadState === "loading"
      ? t("branchCard.loading")
      : branchLoadState === "error" && user?.branchId
        ? t("branchCard.loadError")
        : t("branchCard.unassigned"));

  async function handlePrintReceipt(receipt: CashierReceipt) {
    if (!token || printingReceiptId) return;

    setPrintError("");
    setPrintingReceiptId(receipt._id);
    try {
      const details = await getReceiptDetails(token, receipt._id);
      setPrintReceipt(mapReceiptDetails(details, receipt._id));
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setPrintError(t("receipts.printError"));
    } finally {
      setPrintingReceiptId(null);
    }
  }

  async function handleConfirmReceipt(values: ReceiptConfirmationValues) {
    if (!token || !confirmingReceipt || confirmingReceiptId) return;
    setConfirmingReceiptId(confirmingReceipt._id);
    setReceiptActionError("");
    try {
      await confirmSale(token, {
        receiptId: confirmingReceipt._id,
        safeId: values.safeId,
        paymentMethod: values.paymentMethod,
        desiredSalePercentage: values.discountPercentage,
        clientData: {
          name: values.clientName,
          phoneNumber: values.clientPhoneNumber,
        },
        ...(values.comments ? { comments: values.comments } : {}),
      });
      setConfirmingReceipt(null);
      setReceiptPageNumber(1);
      setReceiptRetryCount((count) => count + 1);
      setBranchRetryCount((count) => count + 1);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setReceiptActionError(
        error instanceof ApiClientError && error.message
          ? error.message
          : t("receipts.actionError"),
      );
    } finally {
      setConfirmingReceiptId(null);
    }
  }

  async function handleCancelReceipt() {
    if (!token || !cancelingReceipt || cancelingReceiptId) return;
    setCancelingReceiptId(cancelingReceipt._id);
    setReceiptActionError("");
    try {
      await cancelReceipt(token, cancelingReceipt._id);
      setCancelingReceipt(null);
      setReceiptPageNumber(1);
      setReceiptRetryCount((count) => count + 1);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
      setReceiptActionError(
        error instanceof ApiClientError && error.message
          ? error.message
          : t("receipts.actionError"),
      );
    } finally {
      setCancelingReceiptId(null);
    }
  }

  function handleReceiptFiltersChange(filters: CashierReceiptFilters) {
    setReceiptFilters(filters);
    setReceiptPageNumber(1);
  }

  function clearReceiptFilters() {
    setReceiptFilters(initialReceiptFilters);
    setReceiptPageNumber(1);
  }

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-6">
      <section className="flex items-end justify-between gap-6">
        <div>
          <p
            aria-label={t("todayLabel")}
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <CalendarDays aria-hidden="true" className="size-4" />
            {dateLabel}
          </p>
          <h1 className="type-page-title mt-2">
            {t("welcome", { name: data.cashierName })}
          </h1>
          <p className="type-secondary mt-2 flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-4 shrink-0" />
            {branchName}
          </p>
          {branchLoadState === "error" && user?.branchId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => setBranchRetryCount((count) => count + 1)}
            >
              {t("actions.retry")}
            </Button>
          )}
        </div>
      </section>

      {activeSalesSection === "receipts" && saleFeedback && (
        <p role="status" className="text-sm text-success">
          {saleFeedback}
        </p>
      )}
      {activeSalesSection === "receipts" &&
        receiptActionError &&
        !confirmingReceipt &&
        !cancelingReceipt && (
          <p role="alert" className="text-sm text-destructive">
            {receiptActionError}
          </p>
        )}

      <section
        aria-label={t("kpis.sectionLabel")}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <DashboardKpiCard
          title={t("kpis.sales")}
          value={formatCurrency(data.totalSales, locale)}
          icon={Banknote}
          locale={locale}
        />
        <DashboardKpiCard
          title={t("kpis.receipts")}
          value={formatNumber(data.receiptCount, locale)}
          icon={ReceiptText}
          locale={locale}
        />
        <DashboardKpiCard
          title={t("kpis.completedSales")}
          value={formatNumber(data.completedSales, locale)}
          icon={ChartNoAxesCombined}
          locale={locale}
        />
        <DashboardKpiCard
          title={t("kpis.averageReceipt")}
          value={formatCurrency(data.averageReceipt, locale)}
          icon={ReceiptText}
          locale={locale}
        />
      </section>

      <section aria-label={salesManagement("actions.label")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-24 w-full flex-col gap-2 text-base"
            disabled={authLoading || !token}
            onClick={() => {
              setCreateDeferredSaleOpen(false);
              setActiveSalesSection("receipts");
              setCreateSaleOpen(true);
            }}
          >
            <Banknote aria-hidden="true" className="size-5" />
            {salesManagement("actions.cashed")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-24 w-full flex-col gap-2 text-base"
            disabled={authLoading || !token}
            onClick={() => {
              setCreateSaleOpen(false);
              setActiveSalesSection("deferred");
              setCreateDeferredSaleOpen(true);
            }}
          >
            <Clock3 aria-hidden="true" className="size-5" />
            {salesManagement("actions.deferred")}
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <div
          role="tablist"
          aria-label={t("sections.label")}
          className="flex flex-wrap gap-2 border-b border-border"
        >
          {(["receipts", "deferred"] as const).map((section) => (
            <Button
              key={section}
              type="button"
              role="tab"
              aria-selected={activeSalesSection === section}
              aria-controls={`cashier-sales-panel-${section}`}
              id={`cashier-sales-tab-${section}`}
              variant={activeSalesSection === section ? "default" : "ghost"}
              className="rounded-b-none"
              onClick={() => {
                if (section === "deferred") {
                  setCreateSaleOpen(false);
                } else {
                  setCreateDeferredSaleOpen(false);
                }
                setActiveSalesSection(section);
              }}
            >
              {t(`sections.${section}`)}
            </Button>
          ))}
        </div>
        {activeSalesSection === "receipts" ? (
          <section
            id="cashier-sales-panel-receipts"
            role="tabpanel"
            aria-labelledby="cashier-sales-tab-receipts"
            className="space-y-3"
          >
            {printError && (
              <p role="alert" className="text-sm text-destructive">
                {printError}
              </p>
            )}
            <CashierReceiptsTable
              receipts={receiptPage?.data ?? []}
              total={receiptPage?.total ?? 0}
              page={receiptPage?.page ?? receiptPageNumber}
              totalPages={receiptPage?.totalPages ?? 0}
              loadState={receiptLoadState}
              error={receiptLoadError}
              printingReceiptId={printingReceiptId}
              confirmingReceiptId={
                confirmingReceiptId ?? confirmingReceipt?._id ?? null
              }
              cancelingReceiptId={
                cancelingReceiptId ?? cancelingReceipt?._id ?? null
              }
              refundingReceiptId={refundingReceipt?._id ?? null}
              locale={locale}
              filterValues={receiptFilters}
              employees={receiptEmployees}
              employeeLoadState={employeeFilterLoadState}
              employeeLoadError={employeeFilterLoadError}
              onView={setViewingReceipt}
              onPrint={handlePrintReceipt}
              onFiltersChange={handleReceiptFiltersChange}
              onClearFilters={clearReceiptFilters}
              onRetryEmployees={() =>
                setEmployeeFilterRetryCount((count) => count + 1)
              }
              onConfirm={(receipt) => {
                setReceiptActionError("");
                setConfirmingReceipt(receipt);
              }}
              onCancel={(receipt) => {
                setReceiptActionError("");
                setCancelingReceipt(receipt);
              }}
              onRefund={(receipt) => {
                setRefundingReceipt({
                  _id: receipt._id,
                  receiptNumber: receipt.referenceNumber,
                  ...(receipt.branchId ? { branchId: receipt.branchId } : {}),
                });
              }}
              onRetry={() => setReceiptRetryCount((count) => count + 1)}
              onPageChange={setReceiptPageNumber}
            />
          </section>
        ) : (
          <section
            id="cashier-sales-panel-deferred"
            role="tabpanel"
            aria-labelledby="cashier-sales-tab-deferred"
          >
            <DeferredSalesSection
              createSaleOpen={createDeferredSaleOpen}
              onCreateSaleOpenChange={setCreateDeferredSaleOpen}
              showCreateSaleButton={false}
            />
          </section>
        )}
      </section>

      <CashierReceiptDetailsSheet
        receipt={viewingReceipt}
        branchName={branchName}
        cashierName={data.cashierName}
        locale={locale}
        onOpenChange={(open) => {
          if (!open) setViewingReceipt(null);
        }}
      />
      <CashierReceiptConfirmationDialog
        key={confirmingReceipt?._id ?? "no-receipt"}
        receipt={confirmingReceipt}
        error={receiptActionError}
        isSubmitting={confirmingReceiptId !== null}
        locale={locale}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmingReceipt(null);
            setReceiptActionError("");
          }
        }}
        onConfirm={handleConfirmReceipt}
      />
      <CashierReceiptCancellationDialog
        receipt={cancelingReceipt}
        error={receiptActionError}
        isSubmitting={cancelingReceiptId !== null}
        locale={locale}
        onOpenChange={(open) => {
          if (!open) {
            setCancelingReceipt(null);
            setReceiptActionError("");
          }
        }}
        onConfirm={handleCancelReceipt}
      />
      <SalesReceiptRefundSheet
        key={refundingReceipt?._id ?? "no-refund-receipt"}
        receipt={refundingReceipt}
        locale={locale}
        onOpenChange={(open) => {
          if (!open) setRefundingReceipt(null);
        }}
        onRefundComplete={() => {
          setReceiptRetryCount((count) => count + 1);
          setRetryCount((count) => count + 1);
          setBranchRetryCount((count) => count + 1);
        }}
      />
      {activeSalesSection === "receipts" && createSaleOpen && (
        <CreateSaleSheet
          key={createSaleOpen ? "open" : "closed"}
          open={createSaleOpen}
          locale={locale}
          onOpenChange={setCreateSaleOpen}
          onSaleComplete={(receiptNumber, outcome) => {
            setSaleFeedback(
              outcome === "canceled"
                ? t("receipts.canceledFeedback", { reference: receiptNumber })
                : sales("feedback.completed", { reference: receiptNumber }),
            );
            setCreateSaleOpen(false);
            setReceiptPageNumber(1);
            setReceiptRetryCount((count) => count + 1);
            setBranchRetryCount((count) => count + 1);
          }}
        />
      )}
      {printReceipt && (
        <ReceiptPrintDocument receipt={printReceipt} locale={locale} />
      )}
    </div>
  );
}

"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { listProducts } from "@/features/products/services/products-service";
import type { ProductDetail } from "@/features/products/types/product";
import { listSupplierOptionsFromApi } from "@/features/suppliers/services/suppliers-service";
import type { SupplierListItem } from "@/features/suppliers/types/supplier";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  getStockHistoryItem,
  listStockHistory,
  resolveStockHistoryProduct,
} from "../services/stock-history-service";
import { printStockHistoryRecord } from "../services/stock-history-print";
import type {
  StockHistoryItem,
  StockHistoryPage,
} from "../types/stock-history";
import { StockHistoryDetailsSheet } from "./stock-history-details-sheet";
import { StockHistoryTable } from "./stock-history-table";

const pageSizes = [50] as const;
const lookupPageSize = 100;

async function listAllCatalogueProducts(token: string): Promise<ProductDetail[]> {
  const firstPage = await listProducts(token, {
    page: 1,
    limit: lookupPageSize,
  });
  const products = [...firstPage.items];

  for (let page = 2; page <= firstPage.totalPages; page += 1) {
    const response = await listProducts(token, {
      page,
      limit: lookupPageSize,
    });
    products.push(...response.items);
  }

  return products;
}

export function StockHistoryManagement() {
  const t = useTranslations("stockHistory");
  const commonT = useTranslations("common");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const router = useRouter();
  const { token } = useAuth();
  const [products, setProducts] = useState<ProductDetail[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierListItem[]>([]);
  const [history, setHistory] = useState<StockHistoryPage>({
    items: [],
    page: 1,
    pageSize: 50,
    totalItems: 0,
    totalPages: 0,
  });
  const [productId, setProductId] = useState("all");
  const [supplierId, setSupplierId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<(typeof pageSizes)[number]>(50);
  const [viewingRecord, setViewingRecord] = useState<StockHistoryItem | null>(
    null,
  );
  const [feedback, setFeedback] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isProductsLoading, setIsProductsLoading] = useState(true);
  const [isProductsReady, setIsProductsReady] = useState(false);
  const [isSuppliersLoading, setIsSuppliersLoading] = useState(true);
  const [hasSupplierLoadError, setHasSupplierLoadError] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [hasLoadError, setHasLoadError] = useState(false);
  const historyRequestId = useRef(0);

  const handleApiError = useCallback(
    (error: unknown, fallback: string) => {
      setFeedback(
        error instanceof ApiClientError && error.status === 401
          ? t("feedback.unauthorized")
          : fallback,
      );
      if (error instanceof ApiClientError && error.status === 401) {
        router.replace("/access-denied");
      }
    },
    [router, t],
  );

  const loadProducts = useCallback(async () => {
    if (!token) {
      setProducts([]);
      setIsProductsReady(false);
      setIsProductsLoading(false);
      return;
    }

    try {
      setIsProductsLoading(true);
      setProducts(await listAllCatalogueProducts(token));
      setIsProductsReady(true);
    } catch (error) {
      setIsProductsReady(false);
      handleApiError(error, t("feedback.productsError"));
    } finally {
      setIsProductsLoading(false);
    }
  }, [handleApiError, t, token]);

  const loadSuppliers = useCallback(async () => {
    if (!token) {
      setSuppliers([]);
      setIsSuppliersLoading(false);
      setHasSupplierLoadError(false);
      return;
    }

    try {
      setIsSuppliersLoading(true);
      setHasSupplierLoadError(false);
      setSuppliers(await listSupplierOptionsFromApi(token));
    } catch (error) {
      setSuppliers([]);
      setHasSupplierLoadError(true);
      handleApiError(error, t("feedback.suppliersError"));
    } finally {
      setIsSuppliersLoading(false);
    }
  }, [handleApiError, t, token]);

  const loadHistoryPage = useCallback(
    async (
      nextPage = page,
      nextPageSize = pageSize,
      nextProductId = productId,
      nextSupplierId = supplierId,
      nextDateFrom = dateFrom,
      nextDateTo = dateTo,
    ) => {
      const requestId = ++historyRequestId.current;
      if (!token) {
        setHistory({
          items: [],
          page: 1,
          pageSize: nextPageSize,
          totalItems: 0,
          totalPages: 0,
        });
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setHasLoadError(false);
        const nextHistory = await listStockHistory(token, {
          page: nextPage,
          limit: nextPageSize,
          ...(nextProductId !== "all" ? { productId: nextProductId } : {}),
          ...(nextSupplierId ? { supplierId: nextSupplierId } : {}),
          ...(nextDateFrom ? { DateFrom: nextDateFrom } : {}),
          ...(nextDateTo ? { DateTo: nextDateTo } : {}),
        });
        if (requestId !== historyRequestId.current) return;
        setHistory(nextHistory);
        const lastAvailablePage = Math.max(1, nextHistory.totalPages);
        if (nextPage > lastAvailablePage) {
          setPage(lastAvailablePage);
        }
      } catch (error) {
        if (requestId !== historyRequestId.current) return;
        setHasLoadError(true);
        handleApiError(error, t("feedback.loadError"));
      } finally {
        if (requestId === historyRequestId.current) setIsLoading(false);
      }
    },
    [
      dateFrom,
      dateTo,
      handleApiError,
      page,
      pageSize,
      productId,
      supplierId,
      t,
      token,
    ],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSuppliers();
  }, [loadSuppliers]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadHistoryPage(page, pageSize, productId, supplierId, dateFrom, dateTo);
  }, [dateFrom, dateTo, loadHistoryPage, page, pageSize, productId, supplierId]);

  const visibleHistory = useMemo(
    () => ({
      ...history,
      items: history.items.map((record) =>
        resolveStockHistoryProduct(record, products),
      ),
    }),
    [history, products],
  );

  async function handleView(record: StockHistoryItem) {
    if (!token) return;

    try {
      setIsDetailLoading(true);
      setFeedback("");
      const details = await getStockHistoryItem(token, record._id);
      const resolvedDetails = resolveStockHistoryProduct(details, products);
      setViewingRecord({
        ...resolvedDetails,
        supplierId: resolvedDetails.supplierId ?? record.supplierId,
      });
    } catch (error) {
      handleApiError(error, t("feedback.detailsError"));
    } finally {
      setIsDetailLoading(false);
    }
  }

  function handlePrint(record: StockHistoryItem) {
    setFeedback("");
    const opened = printStockHistoryRecord(record, locale, {
      appTitle: commonT("appTitle"),
      title: t("print.title"),
      product: t("table.product"),
      productNumber: commonT("productNumber"),
      supplier: t("table.supplier"),
      supplierPhone: t("details.supplierPhone"),
      date: t("table.date"),
      quantity: t("table.quantity"),
      purchasePrice: t("table.batchPurchasePrice"),
      unavailable: t("details.notAvailable"),
    });
    if (!opened) setFeedback(t("feedback.printPopupBlocked"));
  }

  function clearFilters() {
    setProductId("all");
    setSupplierId("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-[90rem] space-y-6">
      <header>
        <h1 className="type-page-title">{t("title")}</h1>
        <p className="type-secondary mt-2">{t("description")}</p>
      </header>

      {isProductsLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loadingProducts")}
        </p>
      )}
      {!isProductsLoading && !isProductsReady && (
        <Button
          type="button"
          variant="outline"
          onClick={() => void loadProducts()}
        >
          {t("actions.retry")}
        </Button>
      )}
      {hasSupplierLoadError && !isSuppliersLoading && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFeedback("");
              void loadSuppliers();
            }}
          >
            {t("actions.retry")}
          </Button>
        </div>
      )}
      {feedback && (
        <p role="alert" className="text-sm text-destructive">
          {feedback}
        </p>
      )}

      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loading")}
        </p>
      ) : hasLoadError ? (
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            void loadHistoryPage(
              page,
              pageSize,
              productId,
              supplierId,
              dateFrom,
              dateTo,
            )
          }
        >
          {t("actions.retry")}
        </Button>
      ) : (
        <StockHistoryTable
          history={visibleHistory}
          products={products}
          productId={productId}
          suppliers={suppliers}
          supplierId={supplierId}
          dateFrom={dateFrom}
          dateTo={dateTo}
          isSuppliersLoading={isSuppliersLoading}
          hasSupplierLoadError={hasSupplierLoadError}
          hasHistory={
            history.totalItems > 0 ||
            productId !== "all" ||
            Boolean(supplierId) ||
            Boolean(dateFrom) ||
            Boolean(dateTo)
          }
          onProductChange={(id) => {
            setProductId(id);
            setPage(1);
            setFeedback("");
          }}
          onSupplierChange={(id) => {
            setSupplierId(id);
            setPage(1);
            setFeedback("");
          }}
          onDateFromChange={(value) => {
            setDateFrom(value);
            setPage(1);
            setFeedback("");
          }}
          onDateToChange={(value) => {
            setDateTo(value);
            setPage(1);
            setFeedback("");
          }}
          onClearFilters={clearFilters}
          onPageChange={setPage}
          onPageSizeChange={(value) => {
            const nextPageSize = pageSizes.find((size) => size === value);
            if (nextPageSize !== undefined) {
              setPageSize(nextPageSize);
              setPage(1);
            }
          }}
          onView={handleView}
          onPrint={handlePrint}
        />
      )}

      {isDetailLoading && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("feedback.loadingDetails")}
        </p>
      )}
      <StockHistoryDetailsSheet
        record={viewingRecord}
        onOpenChange={(open) => {
          if (!open) setViewingRecord(null);
        }}
      />
    </div>
  );
}

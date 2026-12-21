"use client";

import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import type { ReceiptSaleStatus } from "@/features/dashboard/types/cashier-dashboard";
import { getReceiptStatusTranslationKey } from "@/features/dashboard/utils/receipt-labels";

export type ReceiptPrintDocumentData = {
  referenceNumber: string;
  timestamp?: string;
  status?: ReceiptSaleStatus;
  salesmanName?: string;
  cashierName?: string;
  branchName?: string;
  clientName?: string;
  clientPhoneNumber?: string;
  safeName?: string;
  paymentMethod?: string;
  comments?: string;
  subtotal?: number;
  discount?: number;
  salePercentage?: number;
  allowedSalePercentage?: number;
  totalAmount?: number;
  items: Array<{
    productId?: string;
    productName?: string;
    productNumber?: number;
    serialNumber?: string;
    quantity?: number;
    unitPrice?: number;
    lineTotal?: number;
  }>;
};

type ReceiptPrintDocumentProps = {
  receipt: ReceiptPrintDocumentData;
  locale: Locale;
};

export function ReceiptPrintDocument({
  receipt,
  locale,
}: ReceiptPrintDocumentProps) {
  const common = useTranslations("common");
  const t = useTranslations("cashierDashboard");
  const commonT = useTranslations("common");
  const workflow = useTranslations("saleWorkflow");
  const paymentMethodLabels: Record<string, string> = {
    cash: t("paymentMethods.cash"),
    card: t("paymentMethods.card"),
    mobileWallet: t("paymentMethods.mobileWallet"),
    wallet: t("paymentMethods.wallet"),
  };
  const paymentMethodLabel = receipt.paymentMethod
    ? paymentMethodLabels[receipt.paymentMethod] ?? receipt.paymentMethod
    : undefined;
  const statusKey = receipt.status
    ? getReceiptStatusTranslationKey(receipt.status)
    : undefined;

  return (
    <article
      className="receipt-print-root hidden print:block"
      dir={locale === "ar" ? "rtl" : "ltr"}
      lang={locale}
    >
      <header className="receipt-print-header">
        <h1>{common("appTitle")}</h1>
        <p>{t("receipts.printTitle")}</p>
      </header>
      <section className="receipt-print-meta">
        <ReceiptField
          label={t("receipts.reference")}
          value={receipt.referenceNumber}
          direction="ltr"
        />
        {receipt.timestamp && (
          <ReceiptField
            label={t("receipts.dateTime")}
            value={formatDate(receipt.timestamp, locale, {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          />
        )}
        {receipt.status && (
          <ReceiptField
            label={t("receipts.status")}
            value={statusKey ? t(statusKey) : receipt.status}
          />
        )}
        {receipt.salesmanName && (
          <ReceiptField
            label={workflow("salesman")}
            value={receipt.salesmanName}
          />
        )}
        {receipt.cashierName && (
          <ReceiptField
            label={t("receipts.cashier")}
            value={receipt.cashierName}
          />
        )}
        {receipt.branchName && (
          <ReceiptField
            label={t("receipts.branch")}
            value={receipt.branchName}
          />
        )}
        {receipt.clientName && (
          <ReceiptField
            label={workflow("clientName")}
            value={receipt.clientName}
          />
        )}
        {receipt.clientPhoneNumber && (
          <ReceiptField
            label={workflow("clientPhone")}
            value={receipt.clientPhoneNumber}
            direction="ltr"
          />
        )}
        {receipt.safeName && (
          <ReceiptField label={workflow("safe")} value={receipt.safeName} />
        )}
        {paymentMethodLabel && (
          <ReceiptField
            label={t("receipts.paymentMethod")}
            value={paymentMethodLabel}
          />
        )}
      </section>

      <section className="receipt-print-items">
        <h2>{t("receipts.itemsTitle")}</h2>
        {receipt.items.map((item, index) => (
          <div
            className="receipt-print-item"
            key={item.productId ?? item.serialNumber ?? index}
          >
            <div className="receipt-print-item-main">
              <span className="receipt-print-product">
                {item.productName}
              </span>
              {item.productNumber !== undefined && <span className="receipt-print-product-number">{commonT("productNumber")}: {item.productNumber}</span>}
              {item.lineTotal !== undefined && (
                <span dir="ltr">{formatCurrency(item.lineTotal, locale)}</span>
              )}
            </div>
            {(item.quantity !== undefined ||
              item.unitPrice !== undefined ||
              item.serialNumber) && (
              <div className="receipt-print-item-details">
                {item.serialNumber && (
                  <span dir="ltr">{item.serialNumber}</span>
                )}
                {item.quantity !== undefined && (
                  <span>
                    {t("receipts.quantity")}: {item.quantity}
                  </span>
                )}
                {item.unitPrice !== undefined && (
                  <span dir="ltr">
                    {t("receipts.unitPrice")}:{" "}
                    {formatCurrency(item.unitPrice, locale)}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </section>

      {(receipt.subtotal !== undefined ||
        receipt.discount !== undefined ||
        receipt.totalAmount !== undefined) && (
        <section className="receipt-print-total">
          {receipt.subtotal !== undefined && (
            <ReceiptField
              label={
                receipt.discount !== undefined ||
                receipt.totalAmount !== undefined
                  ? t("receipts.subtotal")
                  : workflow("receipt.receiptPrice")
              }
              value={formatCurrency(receipt.subtotal, locale)}
              direction="ltr"
            />
          )}
          {receipt.discount !== undefined && (
            <ReceiptField
              label={t("receipts.discount")}
              value={formatCurrency(receipt.discount, locale)}
              direction="ltr"
            />
          )}
          {receipt.salePercentage !== undefined && (
            <ReceiptField
              label={t("receipts.salePercentage")}
              value={`${formatNumber(receipt.salePercentage, locale)}%`}
            />
          )}
          {receipt.allowedSalePercentage !== undefined && (
            <ReceiptField
              label={t("receipts.allowedSalePercentage")}
              value={`${formatNumber(receipt.allowedSalePercentage, locale)}%`}
            />
          )}
          {receipt.totalAmount !== undefined && (
            <ReceiptField
              label={t("receipts.total")}
              value={formatCurrency(receipt.totalAmount, locale)}
              direction="ltr"
            />
          )}
        </section>
      )}

      {receipt.comments && (
        <section className="receipt-print-comments">
          <h2>{t("receipts.comments")}</h2>
          <p>{receipt.comments}</p>
        </section>
      )}
    </article>
  );
}

function ReceiptField({
  label,
  value,
  direction,
}: {
  label: string;
  value: string;
  direction?: "ltr";
}) {
  return (
    <div className="receipt-print-field">
      <span>{label}</span>
      <span dir={direction}>{value}</span>
    </div>
  );
}

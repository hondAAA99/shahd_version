import { formatCurrency, formatDate } from "@/lib/format";
import type { Locale } from "@/i18n/routing";

export type ExpensePrintRecord = {
  name: string;
  detail?: string;
  amount: number;
  date: string;
  statusLabel?: string;
};

export type ExpensePrintLabels = {
  appTitle: string;
  title: string;
  name: string;
  detail: string;
  amount: string;
  date: string;
  status: string;
  unavailable: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function printExpenseRecord(
  record: ExpensePrintRecord,
  locale: Locale,
  labels: ExpensePrintLabels,
): boolean {
  const printWindow = window.open("", "_blank", "popup,width=820,height=720");
  if (!printWindow) return false;

  const timestamp = Number.isFinite(new Date(record.date).getTime())
    ? formatDate(record.date, locale, { dateStyle: "medium", timeStyle: "short" })
    : "—";
  const fields = [
    [labels.name, record.name],
    [labels.detail, record.detail || labels.unavailable],
    [labels.date, timestamp],
    ...(record.statusLabel ? [[labels.status, record.statusLabel]] : []),
  ];
  const rows = fields
    .map(([label, value]) => `<div class="receipt-field"><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`)
    .join("");
  const direction = locale === "ar" ? "rtl" : "ltr";
  const amount = formatCurrency(record.amount, locale);

  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
<html lang="${locale}" dir="${direction}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(labels.title)}</title>
    <style>
      @page { margin: 3mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; color: #111; background: #fff; }
      body { width: 80mm; max-width: 100%; font: 9pt/1.35 Tahoma, Arial, "Segoe UI", sans-serif; }
      main { width: 100%; color: #000; }
      header { margin-bottom: 3mm; padding-bottom: 2mm; border-bottom: 1px solid #000; text-align: center; }
      h1 { margin: 0; font-size: 13pt; font-weight: 700; }
      header p { margin: 1mm 0 0; }
      section { margin-top: 3mm; }
      .receipt-fields { margin-top: 3mm; }
      .receipt-field, .receipt-total { display: flex; justify-content: space-between; gap: 2mm; padding: 1mm 0; }
      .receipt-field > :last-child, .receipt-total > :last-child { min-width: 0; text-align: end; overflow-wrap: anywhere; }
      .receipt-total { margin-top: 2mm; padding-top: 2mm; border-top: 1px solid #000; font-weight: 700; }
      [dir="ltr"] { unicode-bidi: isolate; }
      @media print { body { width: 80mm; } }
      @media (max-width: 62mm) { body { width: 58mm; } }
    </style>
  </head>
  <body>
    <main>
      <header><h1>${escapeHtml(labels.appTitle)}</h1><p>${escapeHtml(labels.title)}</p></header>
      <section class="receipt-fields"><div>${rows}</div></section>
      <section class="receipt-total"><span>${escapeHtml(labels.amount)}</span><span dir="ltr">${escapeHtml(amount)}</span></section>
    </main>
  </body>
</html>`);
  printWindow.document.close();

  const closeAfterPrint = () => printWindow.close();
  printWindow.addEventListener("afterprint", closeAfterPrint, { once: true });
  printWindow.focus();
  printWindow.setTimeout(() => printWindow.print(), 250);
  return true;
}

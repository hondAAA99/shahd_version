import { notFound } from "next/navigation";
import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { ReportsManagement } from "@/features/reports/components/reports-management";
import { isLocale } from "@/i18n/routing";

type ReportsPageProps = { params: Promise<{ locale: string }> };

export default async function ReportsPage({ params }: ReportsPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  return <Suspense fallback={null}><ReportsManagement /></Suspense>;
}

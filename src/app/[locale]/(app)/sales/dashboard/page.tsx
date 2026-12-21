import { notFound, redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { isLocale } from "@/i18n/routing";

type SalesDashboardPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function SalesDashboardPage({
  params,
}: SalesDashboardPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  setRequestLocale(locale);
  redirect(`/${locale}/reports`);
}

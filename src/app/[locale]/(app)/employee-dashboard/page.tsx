import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { EmployeeDashboard } from "@/features/employees/components/employee-dashboard";
import { isLocale } from "@/i18n/routing";

type EmployeeDashboardPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function EmployeeDashboardPage({
  params,
}: EmployeeDashboardPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  setRequestLocale(locale);
  return <EmployeeDashboard />;
}

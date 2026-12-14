import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { MaintenanceCashierDashboard } from "@/features/maintenance/components/maintenance-cashier-dashboard";
import { isLocale } from "@/i18n/routing";

type MaintenanceCashierPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function MaintenanceCashierPage({
  params,
}: MaintenanceCashierPageProps) {
  const { locale: routeLocale } = await params;

  if (!isLocale(routeLocale)) {
    notFound();
  }

  setRequestLocale(routeLocale);

  return <MaintenanceCashierDashboard />;
}

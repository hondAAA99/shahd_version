import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { MaintenanceManagement } from "@/features/maintenance/components/maintenance-management";
import { isLocale } from "@/i18n/routing";

type MaintenancePageProps = {
  params: Promise<{ locale: string }>;
};

export default async function MaintenancePage({ params }: MaintenancePageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  setRequestLocale(locale);
  return <MaintenanceManagement />;
}

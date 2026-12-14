import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ClientsManagement } from "@/features/clients/components/clients-management";
import { isLocale } from "@/i18n/routing";

type ClientsPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function ClientsPage({ params }: ClientsPageProps) {
  const { locale } = await params;

  if (!isLocale(locale)) {
    notFound();
  }

  setRequestLocale(locale);
  return <ClientsManagement />;
}

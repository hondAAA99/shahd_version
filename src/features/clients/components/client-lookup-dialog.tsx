"use client";

import { CheckCircle2, LoaderCircle, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/providers/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import {
  createClientOnApi,
  getClientByPhoneNumberFromApi,
} from "../services/clients-api-service";

type ClientLookupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type LookupStatus = "idle" | "missing" | "found" | "created";

export function ClientLookupDialog({
  open,
  onOpenChange,
}: ClientLookupDialogProps) {
  const t = useTranslations("clientsDashboard");
  const sale = useTranslations("saleWorkflow");
  const cashier = useTranslations("cashierDashboard");
  const locale = useLocale();
  const router = useRouter();
  const { token } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [clientName, setClientName] = useState("");
  const [lookupStatus, setLookupStatus] = useState<LookupStatus>("idle");
  const [operationError, setOperationError] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const requestInFlight = useRef(false);

  const isPending = isLookingUp || isCreatingClient;

  function reset() {
    setPhoneNumber("");
    setClientName("");
    setLookupStatus("idle");
    setOperationError("");
  }

  function handleOpenChange(nextOpen: boolean) {
    if (requestInFlight.current) return;
    if (!nextOpen) reset();
    onOpenChange(nextOpen);
  }

  function getRequestError(error: unknown, fallback: string) {
    if (error instanceof ApiClientError && error.status === 401) {
      router.replace("/access-denied");
      return t("lookup.errors.sessionExpired");
    }

    return error instanceof ApiClientError && error.message
      ? error.message
      : fallback;
  }

  async function lookupClient() {
    if (requestInFlight.current) return;
    if (!token) {
      setOperationError(t("lookup.errors.sessionExpired"));
      return;
    }

    const phone = phoneNumber.trim();
    if (!phone) {
      setOperationError(t("lookup.errors.phoneRequired"));
      return;
    }

    requestInFlight.current = true;
    setIsLookingUp(true);
    setOperationError("");
    setClientName("");
    try {
      const client = await getClientByPhoneNumberFromApi(token, phone);
      if (client?.name?.trim()) {
        setClientName(client.name.trim());
        setLookupStatus("found");
      } else {
        setLookupStatus("missing");
      }
    } catch (error) {
      setOperationError(getRequestError(error, t("lookup.errors.lookupFailed")));
    } finally {
      requestInFlight.current = false;
      setIsLookingUp(false);
    }
  }

  async function createClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestInFlight.current) return;
    if (!token) {
      setOperationError(t("lookup.errors.sessionExpired"));
      return;
    }

    const name = clientName.trim();
    const phone = phoneNumber.trim();
    if (!phone) {
      setOperationError(t("lookup.errors.phoneRequired"));
      return;
    }
    if (!name) {
      setOperationError(t("lookup.errors.nameRequired"));
      return;
    }

    requestInFlight.current = true;
    setIsCreatingClient(true);
    setOperationError("");
    try {
      await createClientOnApi(token, { name, phone_number: phone });
      setClientName(name);
      setLookupStatus("created");
    } catch (error) {
      setOperationError(getRequestError(error, t("lookup.errors.createFailed")));
    } finally {
      requestInFlight.current = false;
      setIsCreatingClient(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookupStatus === "missing") {
      void createClient(event);
      return;
    }
    if (lookupStatus === "idle") {
      void lookupClient();
    }
  }

  function updatePhoneNumber(value: string) {
    setPhoneNumber(value);
    setClientName("");
    setLookupStatus("idle");
    setOperationError("");
  }

  const isClientResolved =
    lookupStatus === "found" || lookupStatus === "created";

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup
          dir={locale === "ar" ? "rtl" : "ltr"}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]"
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={cashier("actions.close")}
                title={cashier("actions.close")}
                onClick={() => handleOpenChange(false)}
                disabled={isPending}
                className="absolute end-3 top-3"
              >
                <X aria-hidden="true" />
              </Button>
              <Dialog.Title className="font-heading text-lg font-semibold text-foreground">
                {t("lookup.title")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                {t("lookup.description")}
              </Dialog.Description>
            </header>

            <ol
              aria-label={t("lookup.steps.label")}
              className="grid shrink-0 grid-cols-2 gap-3 border-b border-border px-5 py-4 sm:px-6"
            >
              {(["details", "confirm"] as const).map((step, index) => {
                const isComplete = isClientResolved || lookupStatus === "missing";
                const isCurrent = !isComplete ? index === 0 : index === 1;
                return (
                  <li
                    key={step}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`flex min-w-0 items-center gap-2 text-sm ${
                      isCurrent
                        ? "font-semibold text-primary"
                        : isComplete
                          ? "font-medium text-foreground"
                          : "text-muted-foreground"
                    }`}
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current text-xs">
                      {isComplete && index === 0 ? (
                        <CheckCircle2 aria-hidden="true" className="size-4" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="truncate">{t(`lookup.steps.${step}`)}</span>
                  </li>
                );
              })}
            </ol>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
              <p className="rounded-md border border-primary/30 bg-primary/10 p-3 text-sm text-muted-foreground">
                {t("lookup.saleFieldsNotice")}
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="client-lookup-salesman" className="text-sm font-medium">
                    {sale("salesman")}
                  </label>
                  <select
                    id="client-lookup-salesman"
                    disabled
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground opacity-60"
                  >
                    <option value="">{sale("selectSalesman")}</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="client-lookup-phone" className="text-sm font-medium">
                    {sale("clientPhone")}
                  </label>
                  <Input
                    id="client-lookup-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phoneNumber}
                    required
                    disabled={isPending || isClientResolved}
                    onChange={(event) => updatePhoneNumber(event.currentTarget.value)}
                  />
                </div>
              </div>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold">{sale("productSelect")}</h2>
                <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                  <div className="space-y-2">
                    <label htmlFor="client-lookup-product-search" className="text-sm font-medium">
                      {sale("productSearch")}
                    </label>
                    <Input
                      id="client-lookup-product-search"
                      disabled
                      placeholder={sale("productSearchPlaceholder")}
                    />
                    <label htmlFor="client-lookup-product-select" className="sr-only">
                      {sale("productSelect")}
                    </label>
                    <select
                      id="client-lookup-product-select"
                      disabled
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground opacity-60"
                    >
                      <option value="">{sale("selectProduct")}</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="client-lookup-quantity" className="text-sm font-medium">
                      {sale("productQuantity")}
                    </label>
                    <Input
                      id="client-lookup-quantity"
                      type="number"
                      min="1"
                      step="1"
                      value="1"
                      disabled
                    />
                  </div>
                  <Button type="button" disabled>
                    {sale("addLineItem")}
                  </Button>
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold">{sale("cartTitle")}</h2>
                  <span className="text-xs text-muted-foreground">
                    {sale("cartCount", { count: 0 })}
                  </span>
                </div>
                <div className="flex min-h-28 flex-col items-center justify-center rounded-lg border border-dashed border-border px-5 text-center">
                  <p className="text-sm font-medium">{sale("empty.cartTitle")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {sale("empty.cartDescription")}
                  </p>
                </div>
              </section>

              {lookupStatus === "missing" && (
                <section className="space-y-4 rounded-lg border border-border p-4">
                  <h2 className="text-sm font-semibold">
                    {t("lookup.clientDataTitle")}
                  </h2>
                  <p className="rounded-md border border-warning/30 bg-warning/10 p-3 text-sm">
                    {t("lookup.states.missing")}
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label htmlFor="client-lookup-name" className="text-sm font-medium">
                        {sale("clientName")}
                      </label>
                      <Input
                        id="client-lookup-name"
                        autoComplete="name"
                        value={clientName}
                        required
                        disabled={isPending}
                        onChange={(event) => {
                          setClientName(event.currentTarget.value);
                          setOperationError("");
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <label
                        htmlFor="client-lookup-confirm-phone"
                        className="text-sm font-medium"
                      >
                        {sale("clientPhone")}
                      </label>
                      <Input
                        id="client-lookup-confirm-phone"
                        type="tel"
                        value={phoneNumber}
                        readOnly
                        dir="ltr"
                      />
                    </div>
                  </div>
                </section>
              )}

              {isClientResolved && (
                <div className="flex items-start gap-3 rounded-md border border-success/30 bg-success/5 p-3">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 text-success"
                  />
                  <div>
                    <p className="font-medium">
                      {lookupStatus === "created"
                        ? t("lookup.states.created")
                        : t("lookup.states.found")}
                    </p>
                  </div>
                </div>
              )}

              <section className="space-y-4 rounded-lg border border-border p-4">
                <h2 className="text-sm font-semibold">
                  {t("lookup.saleDetailsTitle")}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <label htmlFor="client-lookup-discount" className="text-sm font-medium">
                      {sale("desiredDiscount")}
                    </label>
                    <Input
                      id="client-lookup-discount"
                      type="number"
                      min="0"
                      value="0"
                      disabled
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="client-lookup-payment" className="text-sm font-medium">
                      {sale("paymentMethod")}
                    </label>
                    <select
                      id="client-lookup-payment"
                      disabled
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground opacity-60"
                    >
                      <option value="">{sale("selectPaymentMethod")}</option>
                      <option value="cash">{cashier("paymentMethods.cash")}</option>
                      <option value="wallet">{cashier("paymentMethods.wallet")}</option>
                    </select>
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <label htmlFor="client-lookup-comments" className="text-sm font-medium">
                      {sale("comments")}
                    </label>
                    <textarea
                      id="client-lookup-comments"
                      rows={3}
                      disabled
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground opacity-60"
                    />
                  </div>
                </div>
              </section>

              {operationError && (
                <p role="alert" className="text-sm text-destructive">
                  {operationError}
                </p>
              )}
            </div>

            <footer className="flex flex-col-reverse gap-3 border-t border-border bg-popover p-4 sm:flex-row sm:items-center sm:justify-end sm:p-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isPending}
              >
                {sale("actions.cancel")}
              </Button>
              {isClientResolved ? (
                <Button type="button" onClick={() => handleOpenChange(false)}>
                  {t("lookup.actions.done")}
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={isPending || (lookupStatus === "missing" && !clientName.trim())}
                  aria-busy={isPending}
                >
                  {isLookingUp || isCreatingClient ? (
                    <>
                      <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                      {isLookingUp
                        ? t("lookup.actions.checking")
                        : t("lookup.actions.creating")}
                    </>
                  ) : lookupStatus === "missing" ? (
                    t("lookup.actions.confirmCreate")
                  ) : (
                    t("lookup.actions.checkClient")
                  )}
                </Button>
              )}
            </footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

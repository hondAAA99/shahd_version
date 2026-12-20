"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { LoaderCircle, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { WalletInput, WalletType, WalletTypeInput } from "../types/wallet";

type Props = {
  open: boolean;
  walletTypes: WalletType[];
  isSubmitting: boolean;
  submissionError: string;
  onOpenChange: (open: boolean) => void;
  onCreateType: (input: WalletTypeInput) => Promise<WalletType | null>;
  onCreateWallet: (input: WalletInput) => Promise<boolean>;
};

type Step = 1 | 2;

function Field({ id, label, value, onChange, type = "text", min, disabled = false }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  min?: string;
  disabled?: boolean;
}) {
  return <div className="space-y-2"><label htmlFor={id} className="text-sm font-medium">{label}</label><Input id={id} type={type} min={min} step={type === "number" ? "0.01" : undefined} inputMode={type === "number" ? "decimal" : undefined} required value={value} disabled={disabled} onChange={(event) => onChange(event.currentTarget.value)} /></div>;
}

export function WalletCreateWorkflowSheet({ open, walletTypes, isSubmitting, submissionError, onOpenChange, onCreateType, onCreateWallet }: Props) {
  const t = useTranslations("wallets.workflow");
  const typeFormT = useTranslations("wallets.typeForm");
  const locale = useLocale();
  const [step, setStep] = useState<Step>(1);
  const [selectedTypeId, setSelectedTypeId] = useState("");
  const [createType, setCreateType] = useState(true);
  const [typeName, setTypeName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [daily, setDaily] = useState("");
  const [monthly, setMonthly] = useState("");
  const [sameWalletFee, setSameWalletFee] = useState("");
  const [differentWalletMinFee, setDifferentWalletMinFee] = useState("");
  const [differentWalletMaxFee, setDifferentWalletMaxFee] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [balance, setBalance] = useState("0");
  const [error, setError] = useState("");
  const [isSavingType, setIsSavingType] = useState(false);
  const isSaving = isSubmitting || isSavingType;
  const selectedType = walletTypes.find((type) => type.id === selectedTypeId);

  function reset() {
    setStep(1);
    setSelectedTypeId("");
    setCreateType(true);
    setTypeName("");
    setCapacity("");
    setDaily("");
    setMonthly("");
    setSameWalletFee("");
    setDifferentWalletMinFee("");
    setDifferentWalletMaxFee("");
    setPhoneNumber("");
    setBalance("0");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (step === 1) {
      if (!createType) {
        if (!selectedType) {
          setError(t("typeRequired"));
          return;
        }
        setStep(2);
        return;
      }
      const typeValues = [
        capacity,
        daily,
        monthly,
        sameWalletFee,
        differentWalletMinFee,
        differentWalletMaxFee,
      ];
      const numbers = typeValues.map(Number);
      if (
        !typeName.trim() ||
        typeValues.some((value) => !value.trim()) ||
        numbers.some((value) => !Number.isFinite(value) || value < 0) ||
        numbers[4] > numbers[5]
      ) {
        setError(t("typeInvalid"));
        return;
      }
      setIsSavingType(true);
      try {
        const created = await onCreateType({
          name: typeName.trim(),
          capacity: numbers[0],
          daily: numbers[1],
          monthly: numbers[2],
          transfer_fee: {
            sameWallet: numbers[3],
            differentWallet: { min: numbers[4], max: numbers[5] },
          },
        });
        if (!created) {
          setError(t("typeCreateError"));
          return;
        }
        setSelectedTypeId(created.id);
        setCreateType(false);
        setStep(2);
      } finally {
        setIsSavingType(false);
      }
      return;
    }
    const amount = Number(balance);
    if (!selectedType || !phoneNumber.trim() || !balance.trim() || !Number.isFinite(amount) || amount < 0) {
      setError(t("walletInvalid"));
      return;
    }
    const completed = await onCreateWallet({ typeId: selectedType.id, phoneNumber: phoneNumber.trim(), money_amount: amount });
    if (completed) {
      reset();
      onOpenChange(false);
    } else {
      setError(t("walletCreateError"));
    }
  }

  const steps = [t("steps.type"), t("steps.wallet")];
  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => { if (!nextOpen && !isSaving) { reset(); onOpenChange(false); } }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup dir={locale === "ar" ? "rtl" : "ltr"} className="fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-popover text-sm text-popover-foreground shadow-2xl outline-none sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)]">
          <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
            <header className="relative shrink-0 border-b border-border p-5 pe-14 sm:p-6 sm:pe-14">
              <Button type="button" variant="ghost" size="icon" aria-label={t("close")} className="absolute end-3 top-3" disabled={isSaving} onClick={() => { reset(); onOpenChange(false); }}><X aria-hidden="true" /></Button>
              <Dialog.Title className="text-lg font-semibold">{t("title")}</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted-foreground">{t("description")}</Dialog.Description>
            </header>
            <div className="border-b border-border px-5 py-4 sm:px-6"><ol className="grid grid-cols-2 gap-2" aria-label={t("steps.label")}>{steps.map((label, index) => { const number = index + 1; return <li key={label} aria-current={step === number ? "step" : undefined} className={`rounded-lg border px-3 py-2 text-center text-xs font-medium sm:text-sm ${step === number ? "border-primary bg-primary/5 text-foreground" : step > number ? "border-success/40 text-success" : "border-border text-muted-foreground"}`}><span className="me-1">{number}.</span>{label}</li>; })}</ol></div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              {submissionError && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">{submissionError}</p>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              {step === 1 ? <section className="space-y-4" aria-labelledby="wallet-workflow-type-heading">
                <h3 id="wallet-workflow-type-heading" className="font-semibold">{steps[0]}</h3>
                <div className="space-y-2"><label htmlFor="wallet-workflow-type" className="text-sm font-medium">{t("typeLabel")}</label><select id="wallet-workflow-type" value={createType ? "__create__" : selectedTypeId} disabled={isSaving} onChange={(event) => { const value = event.currentTarget.value; setCreateType(value === "__create__"); setSelectedTypeId(value === "__create__" ? "" : value); setError(""); }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="__create__">{t("createTypeOption")}</option>{walletTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></div>
                {createType && <div className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2"><Field id="wallet-workflow-type-name" label={t("typeName")} value={typeName} onChange={setTypeName} disabled={isSaving} /><Field id="wallet-workflow-capacity" label={t("capacity")} value={capacity} onChange={setCapacity} type="number" min="0" disabled={isSaving} /><Field id="wallet-workflow-daily" label={t("dailyLimit")} value={daily} onChange={setDaily} type="number" min="0" disabled={isSaving} /><Field id="wallet-workflow-monthly" label={t("monthlyLimit")} value={monthly} onChange={setMonthly} type="number" min="0" disabled={isSaving} /><fieldset className="grid gap-4 rounded-lg border border-border p-4 sm:col-span-2 sm:grid-cols-2"><legend className="px-1 text-sm font-medium">{typeFormT("transferFees")}</legend><Field id="wallet-workflow-same-wallet-fee" label={typeFormT("sameWalletFee")} value={sameWalletFee} onChange={setSameWalletFee} type="number" min="0" disabled={isSaving} /><Field id="wallet-workflow-different-wallet-min-fee" label={typeFormT("differentWalletMinFee")} value={differentWalletMinFee} onChange={setDifferentWalletMinFee} type="number" min="0" disabled={isSaving} /><Field id="wallet-workflow-different-wallet-max-fee" label={typeFormT("differentWalletMaxFee")} value={differentWalletMaxFee} onChange={setDifferentWalletMaxFee} type="number" min="0" disabled={isSaving} /></fieldset></div>}
              </section> : <section className="space-y-4" aria-labelledby="wallet-workflow-details-heading">
                <h3 id="wallet-workflow-details-heading" className="font-semibold">{steps[1]}</h3>
                {selectedType && <p className="rounded-lg border border-border bg-muted/30 p-3 text-sm">{t("selectedType", { name: selectedType.name })}</p>}
                <div className="grid gap-4 sm:grid-cols-2"><Field id="wallet-workflow-phone" label={t("phoneLabel")} value={phoneNumber} onChange={setPhoneNumber} disabled={isSaving} /><Field id="wallet-workflow-balance" label={t("balanceLabel")} value={balance} onChange={setBalance} type="number" min="0" disabled={isSaving} /></div>
              </section>}
            </div>
            <footer className="flex shrink-0 justify-between border-t border-border p-5 sm:p-6"><Button type="button" variant="outline" disabled={isSaving} onClick={() => step === 1 ? (reset(), onOpenChange(false)) : setStep(1)}>{step === 1 ? t("cancel") : t("back")}</Button><Button type="submit" disabled={isSaving || (step === 1 && !createType && !selectedTypeId) || (step === 2 && !selectedType)}>{isSaving && <LoaderCircle className="animate-spin" aria-hidden="true" />}{isSaving ? t("saving") : step === 1 && createType ? t("createTypeAndContinue") : step === 1 ? t("next") : t("createWallet")}</Button></footer>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

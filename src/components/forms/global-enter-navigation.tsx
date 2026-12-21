"use client";

import { useEffect } from "react";

const navigableInputTypes = new Set([
  "text",
  "search",
  "email",
  "url",
  "tel",
  "password",
  "number",
]);

type NavigableControl = HTMLInputElement | HTMLSelectElement;

function isVisibleAndInteractive(control: NavigableControl): boolean {
  if (
    !control.isConnected ||
    control.tabIndex < 0 ||
    control.matches(":disabled") ||
    (control instanceof HTMLInputElement && control.readOnly) ||
    control.closest("[hidden], [inert], [aria-hidden='true'], [aria-disabled='true']")
  ) {
    return false;
  }

  for (
    let ancestor: HTMLElement | null = control;
    ancestor;
    ancestor = ancestor.parentElement
  ) {
    const style = window.getComputedStyle(ancestor);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse" ||
      style.contentVisibility === "hidden" ||
      Number(style.opacity) === 0
    ) {
      return false;
    }
  }

  return control.getClientRects().length > 0;
}

function isNavigableControl(element: Element): element is NavigableControl {
  if (element instanceof HTMLInputElement) {
    return (
      navigableInputTypes.has(element.type) &&
      isVisibleAndInteractive(element)
    );
  }

  if (element instanceof HTMLSelectElement) {
    return (
      !element.multiple &&
      element.size <= 1 &&
      isVisibleAndInteractive(element)
    );
  }

  return false;
}

function submitForm(form: HTMLFormElement) {
  const defaultSubmitter = Array.from(form.elements).find(
    (element): element is HTMLButtonElement | HTMLInputElement =>
      (element instanceof HTMLButtonElement && element.type === "submit") ||
      (element instanceof HTMLInputElement &&
        (element.type === "submit" || element.type === "image")),
  );

  if (defaultSubmitter) {
    defaultSubmitter.click();
    return;
  }

  form.requestSubmit();
}

function handleDocumentKeyDown(event: KeyboardEvent) {
  if (
    event.key !== "Enter" ||
    event.defaultPrevented ||
    event.isComposing ||
    event.shiftKey ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  ) {
    return;
  }

  const currentControl = event.target;
  if (
    !(currentControl instanceof HTMLInputElement) &&
    !(currentControl instanceof HTMLSelectElement)
  ) {
    return;
  }
  if (!isNavigableControl(currentControl)) return;

  const form = currentControl.form;
  if (!form) return;

  const elements = Array.from(form.elements);
  const currentIndex = elements.indexOf(currentControl);
  if (currentIndex < 0) return;

  event.preventDefault();
  if (event.repeat) return;

  const nextControl = elements
    .slice(currentIndex + 1)
    .find(isNavigableControl);

  if (nextControl) {
    nextControl.focus();
    return;
  }

  submitForm(form);
}

export function GlobalEnterNavigation() {
  useEffect(() => {
    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => document.removeEventListener("keydown", handleDocumentKeyDown);
  }, []);

  return null;
}

/** Moves keyboard focus to the first field marked invalid, so users land on what to fix. */
export function focusFirstInvalidField(form: HTMLFormElement): void {
  form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

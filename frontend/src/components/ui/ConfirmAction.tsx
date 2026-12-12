import { useEffect, useRef, useState } from 'react';
import { Button } from './Button';

interface ConfirmActionProps {
  triggerLabel: string;
  /** Says exactly what will happen, and that it cannot be undone. */
  question: string;
  keepLabel: string;
  confirmLabel: string;
  busyLabel: string;
  /** Does the work and reports its own outcome; the control just closes afterwards. */
  onConfirm(): Promise<void>;
}

/**
 * Two-step control for actions that cannot be undone. The first click only asks; focus
 * goes to the "keep" button, so a stray Enter never destroys anything. While the action
 * runs, the confirm button is disabled, so it cannot be sent twice.
 */
export function ConfirmAction({
  triggerLabel,
  question,
  keepLabel,
  confirmLabel,
  busyLabel,
  onConfirm,
}: ConfirmActionProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const keepButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isConfirming) keepButton.current?.focus();
  }, [isConfirming]);

  async function confirm() {
    setIsBusy(true);
    try {
      await onConfirm();
    } finally {
      setIsBusy(false);
      setIsConfirming(false);
    }
  }

  if (!isConfirming) {
    return (
      <Button variant="danger" onClick={() => setIsConfirming(true)}>
        {triggerLabel}
      </Button>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3 rounded-2xl bg-danger-soft p-4 text-ink sm:flex-row sm:items-center">
      <p className="flex-1">{question}</p>
      <div className="flex gap-2">
        <Button ref={keepButton} variant="secondary" onClick={() => setIsConfirming(false)}>
          {keepLabel}
        </Button>
        <Button variant="danger" isLoading={isBusy} loadingText={busyLabel} onClick={confirm}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}

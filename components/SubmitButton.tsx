'use client';

import { useFormStatus } from 'react-dom';

/** Submit button that disables itself while the form is submitting (prevents double submits). */
export default function SubmitButton({
  label,
  pendingLabel,
  className,
  confirmMessage,
}: {
  label: string;
  pendingLabel?: string;
  className?: string;
  confirmMessage?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (confirmMessage && !window.confirm(confirmMessage)) e.preventDefault();
      }}
    >
      {pending ? pendingLabel ?? 'Working…' : label}
    </button>
  );
}

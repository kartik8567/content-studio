"use client";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  pendingLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  pendingLabel,
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="modal modal-open">
      <div className="modal-box max-w-md">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-neutral mt-2">{message}</p>
        <div className="modal-action">
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn-error btn-sm" disabled={pending} onClick={onConfirm}>
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
      <button
        type="button"
        className="modal-backdrop"
        aria-label="Close"
        disabled={pending}
        onClick={onCancel}
      />
    </div>
  );
}

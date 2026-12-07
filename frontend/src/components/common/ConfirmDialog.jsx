import { Modal } from './Modal';

export function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', busy, onConfirm, onClose }) {
  return (
    <Modal open={open} onOpenChange={(next) => { if (!next) onClose(); }} title={title || 'Please confirm'}>
      <p className="text-sm text-[var(--muted)]">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn btn-ghost" type="button" onClick={onClose}>Cancel</button>
        <button className="btn bg-rose-500 text-white" type="button" disabled={busy} onClick={onConfirm}>{busy ? 'Working...' : confirmLabel}</button>
      </div>
    </Modal>
  );
}

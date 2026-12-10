import type { ReactNode } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import Modal from "./Modal";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <div className="text-sm leading-relaxed">{message}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        {/* Cancel gets focus first, so Enter never deletes by accident */}
        <button
          type="button"
          data-autofocus
          onClick={onCancel}
          className="rounded-full bg-canvas px-4 py-2 text-sm font-medium hover:brightness-95"
        >
          {t("common.cancel")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={clsx(
            "rounded-full px-4 py-2 text-sm font-medium text-white hover:brightness-110",
            danger ? "bg-danger" : "bg-primary",
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

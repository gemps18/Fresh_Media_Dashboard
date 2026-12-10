import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

/* A centered dialog built on the browser's own <dialog>:
   Escape closes it, focus stays inside it, and the page behind is dimmed and inert. */
export default function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      /* Anything marked data-autofocus gets focus first (confirmations use it for Cancel) */
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  /* Lock the page scroll while the dialog is open */
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      /* Fires after Escape. Ignored when the parent closed the dialog itself. */
      onClose={() => {
        if (openRef.current) onClose();
      }}
      /* Escape should only close this dialog, not a side panel behind it */
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      /* A click on the dimmed area (the dialog element itself) closes it */
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[20px] bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <div className="p-6">
        <div className="mb-3 flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="-mt-1 -mr-1.5 rounded-full p-1.5 hover:bg-canvas"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}

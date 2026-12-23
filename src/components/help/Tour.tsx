import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { tourSteps, type TourStep } from "@/config/help";
import { useUiStore } from "@/store/useUiStore";

const GAP = 14; // between the highlighted element and the card
const EDGE = 12; // between the card and the edge of the window
const PAD = 6; // around the highlighted element

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}
interface Layout {
  step: number;
  hole: Box | null;
  card: { top: number; left: number };
}

const clamp = (value: number, max: number) => Math.max(EDGE, Math.min(value, max));

/* The part of the element that is on screen, or null when it can't be pointed at */
function visibleBox(target: string | undefined): Box | null {
  const el = target && document.querySelector(`[data-tour="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const top = Math.max(r.top - PAD, 0);
  const left = Math.max(r.left - PAD, 0);
  const width = Math.min(r.right + PAD, window.innerWidth) - left;
  const height = Math.min(r.bottom + PAD, window.innerHeight) - top;
  if (r.width === 0 || r.height === 0 || width <= PAD || height <= PAD) return null;
  return { top, left, width, height };
}

/* Next to the element where there is room, otherwise below or above it */
function placeCard(hole: Box | null, step: TourStep, width: number, height: number) {
  const maxLeft = window.innerWidth - width - EDGE;
  const maxTop = window.innerHeight - height - EDGE;
  if (!hole) return { top: clamp(maxTop / 2, maxTop), left: clamp(maxLeft / 2, maxLeft) };

  const beside = hole.left + hole.width + GAP;
  if (step.place === "sidebar" && beside <= maxLeft) {
    return { top: clamp(hole.top, maxTop), left: beside };
  }
  const below = hole.top + hole.height + GAP;
  const above = hole.top - GAP - height;
  /* On a short phone neither may fit. The card then covers the end of a menu, not its heading. */
  const top = below > maxTop && above >= EDGE ? above : below;
  return { top: clamp(top, maxTop), left: clamp(hole.left, maxLeft) };
}

/* A <dialog> covers the whole window while the tour runs: the page behind it can't be clicked,
   focus stays on the card, and Escape leaves the tour */
export default function Tour({ onEnd }: { onEnd: () => void }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const step = tourSteps[index];
  const isLast = index === tourSteps.length - 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    nextRef.current?.focus();
    return () => dialog?.close(); // also gives focus back to where it was
  }, []);

  /* The tour opens menus to point at them, and leaves them the way they were */
  useLayoutEffect(() => {
    const { openNavGroups } = useUiStore.getState();
    return () => {
      useUiStore.setState({ openNavGroups, mobileMenuOpen: false });
    };
  }, []);

  /* On phones the sidebar is a menu that has to be opened first */
  useLayoutEffect(() => {
    useUiStore.setState({
      openNavGroups: step.group ? [step.group] : [],
      mobileMenuOpen: step.place === "sidebar" && window.innerWidth < 768,
    });
    /* The Back button disappears on the first step, which would leave focus nowhere */
    if (index === 0) nextRef.current?.focus();
  }, [step, index]);

  /* Follow the element while menus slide in, the window is resized or the language changes */
  useEffect(() => {
    let frame = 0;
    let scrolled = false;
    let previous = "";
    const measure = () => {
      const card = cardRef.current;
      if (card) {
        if (!scrolled && step.target) {
          const el = document.querySelector(`[data-tour="${step.target}"]`);
          el?.scrollIntoView({ block: "nearest" });
          scrolled = true;
        }
        const hole = visibleBox(step.target);
        const next: Layout = {
          step: index,
          hole,
          card: placeCard(hole, step, card.offsetWidth, card.offsetHeight),
        };
        const key = JSON.stringify(next);
        if (key !== previous) {
          previous = key;
          setLayout(next);
        }
      }
      frame = window.requestAnimationFrame(measure);
    };
    frame = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(frame);
  }, [step, index]);

  const hole = layout?.hole;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      onCancel={(e) => {
        e.preventDefault();
        onEnd();
      }}
      className={clsx(
        "fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-hidden p-0 text-ink backdrop:bg-transparent",
        hole ? "bg-transparent" : "bg-black/50",
      )}
    >
      {hole && (
        <div
          aria-hidden="true"
          style={hole}
          className="pointer-events-none absolute rounded-2xl shadow-[0_0_0_200vmax_rgb(0_0_0/0.5)] ring-2 ring-primary"
        />
      )}
      <div
        ref={cardRef}
        style={layout?.card}
        className={clsx(
          "absolute max-h-[calc(100%-24px)] w-[min(360px,calc(100%-24px))] overflow-y-auto rounded-[20px] bg-surface p-5 shadow-2xl",
          layout?.step !== index && "opacity-0",
        )}
      >
        <div className="mb-2 flex items-start justify-between gap-3">
          <p className="pt-1 text-xs font-medium text-muted">
            {t("tour.progress", { step: index + 1, total: tourSteps.length })}
          </p>
          <button
            type="button"
            onClick={onEnd}
            className="-mt-1 -mr-2 flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-canvas hover:text-ink"
          >
            {t("tour.exit")}
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div aria-live="polite">
          <h2 id="tour-title" className="text-lg font-semibold">
            {t(`tour.steps.${step.id}.title`)}
          </h2>
          <p id="tour-text" className="mt-2 text-sm leading-relaxed">
            {t(`tour.steps.${step.id}.text`)}
          </p>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          {index > 0 && (
            <button
              type="button"
              onClick={() => setIndex(index - 1)}
              className="rounded-full bg-canvas px-5 py-2 text-sm font-medium hover:brightness-95"
            >
              {t("tour.back")}
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            onClick={() => (isLast ? onEnd() : setIndex(index + 1))}
            className="rounded-full bg-primary px-5 py-2 text-sm font-medium text-white hover:brightness-110"
          >
            {t(index === 0 ? "tour.start" : isLast ? "tour.finish" : "tour.next")}
          </button>
        </div>
      </div>
    </dialog>
  );
}

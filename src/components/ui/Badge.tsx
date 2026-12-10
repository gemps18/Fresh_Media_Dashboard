import type { ReactNode } from "react";
import clsx from "clsx";
import { useTranslation } from "react-i18next";
import { PRIORITY_STYLE, STAGE_COLOR } from "@/lib/planner";
import type { Priority, Stage } from "@/types";

export default function Badge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { t } = useTranslation();
  return <Badge className={PRIORITY_STYLE[priority]}>{t(`planner.priorities.${priority}`)}</Badge>;
}

export function StageBadge({ stage }: { stage: Stage }) {
  const { t } = useTranslation();
  return (
    <Badge className="bg-canvas text-ink">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STAGE_COLOR[stage] }} />
      {t(`planner.stages.${stage}`)}
    </Badge>
  );
}

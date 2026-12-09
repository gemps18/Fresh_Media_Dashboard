import type { ReactNode } from "react";
import clsx from "clsx";

export default function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={clsx("rounded-[20px] bg-surface p-6", className)}>{children}</div>;
}
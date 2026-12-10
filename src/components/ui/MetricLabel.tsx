import {
  Bookmark,
  CalendarDays,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  type LucideIcon,
} from "lucide-react";
import { useTranslation } from "react-i18next";

export type Metric = "date" | "views" | "likes" | "comments" | "shares" | "saves";

const ICONS: Record<Metric, LucideIcon> = {
  date: CalendarDays,
  views: Eye,
  likes: Heart,
  comments: MessageCircle,
  shares: Share2,
  saves: Bookmark,
};

export default function MetricLabel({ metric }: { metric: Metric }) {
  const { t } = useTranslation();
  const Icon = ICONS[metric];
  const label = t(`metrics.${metric}`);

  return (
    <span title={label} className="inline-flex cursor-help items-center">
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

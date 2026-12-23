import { ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import PostThumb from "@/components/ui/PostThumb";
import { PLATFORM_META } from "@/lib/platforms";
import type { Platform, Post } from "@/types";

export default function PostTitle({
  post,
  platform,
}: {
  post: Pick<Post, "caption" | "type" | "url" | "cover">;
  platform?: Platform;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <PostThumb post={post} className="mr-1 h-12 w-10 rounded-lg" />
      {platform && (
        <span
          title={PLATFORM_META[platform].name}
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: PLATFORM_META[platform].color }}
        />
      )}
      <span className="max-w-[210px] truncate">{post.caption || "–"}</span>
      {post.type && (
        <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-muted">{post.type}</span>
      )}
      {post.url !== "#" && (
        <a
          href={post.url}
          target="_blank"
          rel="noreferrer"
          aria-label={t("posts.openPost")}
          className="text-muted hover:text-primary"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

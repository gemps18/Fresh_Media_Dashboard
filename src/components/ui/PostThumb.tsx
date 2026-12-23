import { useState } from "react";
import clsx from "clsx";
import { ImageIcon } from "lucide-react";
import type { Post } from "@/types";

/* A post's cover, or a plain placeholder when there is none or its link no longer works.
   It is decoration: the caption next to it already names the post. */
export default function PostThumb({
  post,
  className,
}: {
  post: Pick<Post, "cover">;
  className: string; // the size and the rounding
}) {
  const [broken, setBroken] = useState<string>(); // the link that failed, so a new one is tried
  const box = clsx("shrink-0 bg-canvas", className);

  if (!post.cover || post.cover === broken) {
    return (
      <span aria-hidden="true" className={clsx(box, "flex items-center justify-center text-muted")}>
        <ImageIcon className="h-4 w-4 opacity-50" />
      </span>
    );
  }
  return (
    <img
      src={post.cover}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setBroken(post.cover)}
      className={clsx(box, "object-cover")}
    />
  );
}

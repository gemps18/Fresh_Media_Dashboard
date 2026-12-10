import type { Platform } from "@/types";

/* TikTok uses the text color so it stays visible in dark mode */
export const PLATFORM_META: Record<Platform, { name: string; color: string }> = {
  tt: { name: "TikTok", color: "var(--ink)" },
  ig: { name: "Instagram", color: "#e1306c" },
  yt: { name: "YouTube", color: "#ff0000" },
};

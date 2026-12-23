import type { ReactNode } from "react";
import clsx from "clsx";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";
import BottomTabBar from "./BottomTabBar";
import HelpCenter from "@/components/help/HelpCenter";
import { useUiStore } from "@/store/useUiStore";

export default function Shell({ children }: { children: ReactNode }) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);

  return (
    <div className="min-h-screen">
      <Sidebar />
      <div
        className={clsx(
          "transition-all duration-300",
          collapsed ? "md:ml-[60px]" : "md:ml-[230px]",
        )}
      >
        <TopBar />
        {/* Extra space at the bottom on phones so the tab bar never covers content */}
        <main className="p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6">{children}</main>
      </div>
      <BottomTabBar />
      <HelpCenter />
    </div>
  );
}

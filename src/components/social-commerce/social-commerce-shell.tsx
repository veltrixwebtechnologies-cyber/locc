import { type ReactNode } from "react";
import { TopNavbar } from "./top-navbar";
import { LeftSidebar } from "./left-sidebar";
import { MobileBottomDock } from "./mobile-bottom-dock";
import { LocationModalHost } from "@/components/app-shell";
import { ReplaceCartDialog } from "@/components/cart/replace-cart-dialog";

interface SocialCommerceShellProps {
  children: ReactNode;
  rightSidebar?: ReactNode;
  hideFloatingCreatorDock?: boolean;
  hideMobileBottomDock?: boolean;
  hideBottomDock?: boolean;
}

export function SocialCommerceShell({
  children,
  rightSidebar,
  hideFloatingCreatorDock = false,
  hideMobileBottomDock = false,
  hideBottomDock = false,
}: SocialCommerceShellProps) {
  const isDockHidden = hideBottomDock || hideMobileBottomDock || hideFloatingCreatorDock;

  return (
    <div className={`min-h-screen bg-[#F8FAFC] text-[#0F172A] [--shopper-header-height:4.3125rem] [--dashboard-gutter:1rem] md:[--dashboard-gutter:1.5rem] 2xl:[--dashboard-gutter:3rem] ${isDockHidden ? "pb-6" : "pb-24 lg:pb-0"}`}>
      {/* Sticky Top Navbar */}
      <TopNavbar />

      {/* Main 3-Column / 2-Column Responsive Layout */}
      <div className="mx-auto w-full max-w-[1720px] px-[var(--dashboard-gutter)] pt-5 pb-32 md:pt-8 lg:pb-16">
        <div
          className={`grid items-start gap-5 lg:grid-cols-[14rem_minmax(0,1fr)] xl:gap-6 ${
            rightSidebar
              ? "xl:grid-cols-[16rem_minmax(0,1fr)_20rem]"
              : "xl:grid-cols-[16rem_minmax(0,1fr)]"
          }`}
        >
          {/* Left Persistent Navigation Sidebar */}
          <LeftSidebar dashboard />

          {/* Center Main Content Area */}
          <main className="min-w-0 space-y-4 sm:space-y-6 lg:pb-8">
            {children}
          </main>

          {/* Optional Right Sidebar (Contextual) */}
          {rightSidebar && (
            <aside className="hidden space-y-4 self-start xl:sticky xl:top-[calc(var(--shopper-header-height)+2rem)] xl:block xl:max-h-[calc(100dvh-var(--shopper-header-height)-3rem)] xl:overflow-y-auto xl:overscroll-contain">
              {rightSidebar}
            </aside>
          )}
        </div>
      </div>

      {/* Unified Bottom Navigation Dock for Both Mobile and Desktop */}
      {!isDockHidden && <MobileBottomDock />}

      {/* Global Modals & Dialogs */}
      <LocationModalHost />
      <ReplaceCartDialog />
    </div>
  );
}

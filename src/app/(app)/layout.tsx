import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";
import { SHELL } from "@/components/layout/shell";
import { AuthGate } from "@/components/layout/auth-gate";
import { InstallBanner, OfflineBanner } from "@/components/layout/pwa-banners";
import { AttendanceWidget } from "@/components/layout/attendance-widget";
import { NewYearModal } from "@/components/celebrations/new-year-modal";

/** Figma shell: logo / search / bell / avatar on top, page body, floating dock at the bottom. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthGate>
      <div className="flex min-h-dvh flex-col">
        <Topbar />
        <OfflineBanner />
        <main className={`${SHELL} min-w-0 flex-1 pt-8 pb-36 lg:pt-10`}>{children}</main>
      </div>
      <BottomNav />
      <AttendanceWidget />
      <InstallBanner />
      <NewYearModal />
    </AuthGate>
  );
}

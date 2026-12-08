import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Topbar } from "@/components/layout/topbar";
import { AuthGate } from "@/components/layout/auth-gate";
import { InstallBanner, OfflineBanner } from "@/components/layout/pwa-banners";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthGate>
      <div className="flex min-h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <OfflineBanner />
          <main className="mx-auto w-full max-w-[1180px] min-w-0 flex-1 px-4 pt-4 pb-28 sm:px-6 lg:px-8 lg:pt-6 lg:pb-10 2xl:max-w-[1480px] 2xl:px-10">
            {children}
          </main>
        </div>
      </div>
      <BottomNav />
      <InstallBanner />
    </AuthGate>
  );
}

import type { Metadata } from "next";
import { ManagerProfileView } from "@/components/manager/profile-view";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return <ManagerProfileView />;
}

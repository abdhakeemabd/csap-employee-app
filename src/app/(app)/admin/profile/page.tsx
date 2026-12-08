import type { Metadata } from "next";
import { AdminProfile } from "@/components/admin/profile-view";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  return <AdminProfile />;
}

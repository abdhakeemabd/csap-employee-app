import type { Metadata } from "next";
import { AdminHome } from "@/components/admin/home-view";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return <AdminHome />;
}

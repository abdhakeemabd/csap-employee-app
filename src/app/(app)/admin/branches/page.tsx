import type { Metadata } from "next";
import { AdminBranches } from "@/components/admin/branches-view";

export const metadata: Metadata = { title: "Branches" };

export default function Page() {
  return <AdminBranches />;
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminApprovals } from "@/components/admin/approvals-view";

export const metadata: Metadata = { title: "Approvals" };

export default function Page() {
  return (
    <Suspense>
      <AdminApprovals />
    </Suspense>
  );
}

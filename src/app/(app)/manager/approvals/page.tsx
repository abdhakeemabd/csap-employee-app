import { Suspense } from "react";
import type { Metadata } from "next";
import { ApprovalsView } from "@/components/manager/approvals-view";

export const metadata: Metadata = { title: "Approvals" };

export default function Page() {
  // The view reads ?tab= from the URL, which needs a Suspense boundary.
  return (
    <Suspense>
      <ApprovalsView />
    </Suspense>
  );
}

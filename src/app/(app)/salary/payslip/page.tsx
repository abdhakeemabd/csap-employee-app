import type { Metadata } from "next";
import { Suspense } from "react";
import { PayslipView } from "@/components/salary/payslip-view";

export const metadata: Metadata = { title: "Pay Slip" };

export default function Page() {
  return (
    <Suspense>
      <PayslipView />
    </Suspense>
  );
}

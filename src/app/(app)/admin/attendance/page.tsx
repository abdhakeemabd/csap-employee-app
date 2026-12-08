import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminAttendance } from "@/components/admin/attendance-view";

export const metadata: Metadata = { title: "Attendance" };

export default function Page() {
  return (
    <Suspense>
      <AdminAttendance />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { ManagerAttendance } from "@/components/manager/attendance-view";

export const metadata: Metadata = { title: "Branch Attendance" };

export default function Page() {
  return <ManagerAttendance />;
}

import type { Metadata } from "next";
import { LeaveView } from "@/components/leave/leave-view";

export const metadata: Metadata = { title: "Leave" };

export default function Page() {
  return <LeaveView />;
}

import type { Metadata } from "next";
import { ManagerLeaves } from "@/components/manager/leaves-view";

export const metadata: Metadata = { title: "Leaves" };

export default function Page() {
  return <ManagerLeaves />;
}

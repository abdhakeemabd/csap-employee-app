import type { Metadata } from "next";
import { ManagerEmployees } from "@/components/manager/employees-view";

export const metadata: Metadata = { title: "Team" };

export default function Page() {
  return <ManagerEmployees />;
}

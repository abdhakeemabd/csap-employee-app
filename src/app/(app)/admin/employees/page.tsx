import type { Metadata } from "next";
import { AdminEmployees } from "@/components/admin/employees-view";

export const metadata: Metadata = { title: "Employees" };

export default function Page() {
  return <AdminEmployees />;
}

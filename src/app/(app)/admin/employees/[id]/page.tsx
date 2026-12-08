import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmployeeDetailView } from "@/components/manager/employee-detail";

export const metadata: Metadata = { title: "Employee" };

export default async function Page(props: PageProps<"/admin/employees/[id]">) {
  const { id } = await props.params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  return <EmployeeDetailView id={n} mode="admin" />;
}

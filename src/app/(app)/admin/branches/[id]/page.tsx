import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminBranchDetail } from "@/components/admin/branches-view";

export const metadata: Metadata = { title: "Branch" };

export default async function Page(props: PageProps<"/admin/branches/[id]">) {
  const { id } = await props.params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) notFound();
  return <AdminBranchDetail id={n} />;
}

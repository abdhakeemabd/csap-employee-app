import type { Metadata } from "next";
import { ManagerHome } from "@/components/manager/home-view";

export const metadata: Metadata = { title: "Branch" };

export default function Page() {
  return <ManagerHome />;
}

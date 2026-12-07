import type { Metadata } from "next";
import { RequestsView } from "@/components/requests/requests-view";

export const metadata: Metadata = { title: "My Requests" };

export default function Page() {
  return <RequestsView />;
}

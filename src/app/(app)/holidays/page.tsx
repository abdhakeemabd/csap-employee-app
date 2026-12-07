import type { Metadata } from "next";
import { HolidaysView } from "@/components/holidays/holidays-view";

export const metadata: Metadata = { title: "Holidays Calendar" };

export default function Page() {
  return <HolidaysView />;
}

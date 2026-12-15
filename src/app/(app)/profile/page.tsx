import { Suspense } from "react";
import type { Metadata } from "next";
import { ProfileView } from "@/components/profile/profile-view";

export const metadata: Metadata = { title: "Profile" };

export default function Page() {
  // ProfileView reads ?tab= (useSearchParams), which needs a Suspense boundary.
  return (
    <Suspense>
      <ProfileView />
    </Suspense>
  );
}

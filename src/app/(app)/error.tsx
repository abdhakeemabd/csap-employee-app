"use client";

import { ErrorState } from "@/components/shared/page";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return <ErrorState message={error.message || "This page crashed."} onRetry={reset} />;
}

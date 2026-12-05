"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui/states";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <ErrorState title="This page hit an unexpected error" description="Your data is safe. You can retry, or navigate elsewhere." onRetry={reset} />
    </div>
  );
}

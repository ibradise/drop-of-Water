"use client";

import { useEffect } from "react";
import { ErrorFallback } from "@/components/error-fallback";
import { getErrorMessage } from "@/lib/errors";

export function RouteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const isProduction = process.env.NODE_ENV === "production";

  return (
    <ErrorFallback
      description={
        isProduction
          ? "An unexpected error interrupted this page. You can try again, or head back home."
          : getErrorMessage(error)
      }
      digest={error.digest}
      onRetry={retry}
    />
  );
}

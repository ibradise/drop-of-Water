"use client";

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorFallback({
  title = "Something went wrong",
  description = "An unexpected error interrupted this page. You can try again, or head back home.",
  digest,
  onRetry,
}: {
  title?: string;
  description?: string;
  digest?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-6 py-20 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-500/30">
        <AlertTriangle className="h-8 w-8" />
      </div>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-md text-slate-600">{description}</p>
        {digest ? <p className="mt-2 text-xs text-slate-400">Reference: {digest}</p> : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {onRetry ? (
          <Button size="lg" onClick={() => onRetry()}>
            <RotateCcw className="h-4 w-4" />
            Try again
          </Button>
        ) : null}
        <Link href="/">
          <Button size="lg" variant={onRetry ? "outline" : "primary"}>
            <Home className="h-4 w-4" />
            Back home
          </Button>
        </Link>
      </div>
    </div>
  );
}

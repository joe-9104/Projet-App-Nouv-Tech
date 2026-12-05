import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="hairline-grid flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-center">
      <Wordmark className="mb-10" />
      <p className="font-mono text-sm text-gold-ink">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">This page doesn’t exist</h1>
      <p className="mt-2 max-w-sm text-sm text-fg-2">The page you’re looking for was moved, or never existed.</p>
      <Button asChild className="mt-8">
        <Link href="/dashboard">Back to dashboard</Link>
      </Button>
    </div>
  );
}

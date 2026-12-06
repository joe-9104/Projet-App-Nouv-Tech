import type { ReactNode } from "react";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <div className="flex min-h-dvh flex-col bg-canvas text-fg">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-md"
        >
          Skip to main content
        </a>
        <MarketingHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <MarketingFooter />
      </div>
    </TooltipProvider>
  );
}

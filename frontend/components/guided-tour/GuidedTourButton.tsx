"use client";

import { usePathname } from "next/navigation";
import { Compass, Play, RotateCcw, Sparkles } from "lucide-react";
import { useGuidedTour } from "@/components/guided-tour/GuidedTourProvider";
import { getPageTourForPathname, MAIN_TOUR_STEPS } from "@/components/guided-tour/tour-config";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function GuidedTourButton() {
  const pathname = usePathname();
  const {
    startMainTour,
    resumeMainTour,
    startPageTour,
    interruptedStepIndex,
    completedMainTour,
  } = useGuidedTour();

  const pageTour = getPageTourForPathname(pathname);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Guided tours and help"
          className="h-8 gap-1.5 px-2.5 text-xs font-medium text-fg-2 hover:text-fg"
        >
          <Compass className="size-3.5 text-gold-ink" aria-hidden />
          <span className="hidden sm:inline">Take a Tour</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>Guided Tours</DropdownMenuLabel>
        <DropdownMenuSeparator />

        {pageTour && (
          <DropdownMenuItem onSelect={() => startPageTour(pageTour.id)}>
            <Sparkles className="size-4 text-gold-ink" />
            <span>{pageTour.label}</span>
          </DropdownMenuItem>
        )}

        {interruptedStepIndex !== null && (
          <DropdownMenuItem onSelect={() => resumeMainTour()}>
            <Play className="size-4 text-gold-ink" />
            <span>
              Resume Platform Tour ({interruptedStepIndex + 1}/{MAIN_TOUR_STEPS.length})
            </span>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem onSelect={() => startMainTour(0)}>
          {completedMainTour ? (
            <RotateCcw className="size-4" />
          ) : (
            <Compass className="size-4" />
          )}
          <span>
            {completedMainTour ? "Restart Complete Tour (10 steps)" : "Complete Platform Tour (10 steps)"}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

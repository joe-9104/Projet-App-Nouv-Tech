"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Reveal } from "@/components/motion";
import { TabList, Tabs, TabsContent } from "@/components/ui/tabs";
import {
  KnowledgeMapPreviewTab,
  QuizPreviewTab,
  StudyPlanPreviewTab,
  WorkspacePreviewTab,
} from "./preview-tabs-views";

const PREVIEW_TABS = [
  { value: "workspace", label: "AI Study Workspace" },
  { value: "quiz", label: "Quiz & Error Diagnosis" },
  { value: "map", label: "Knowledge Map" },
  { value: "plan", label: "Adaptive Study Plan" },
];

export function ProductPreviewSection() {
  const [tab, setTab] = useState<string>("workspace");

  return (
    <section
      id="platform"
      className="scroll-mt-20 border-b border-line bg-surface py-16 sm:py-24"
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow mb-2 text-gold-ink">06 · Interactive Platform Preview</p>
              <h2 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.028em] text-fg sm:text-[36px]">
                Inspect every surface of the workspace before you sign up.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-fg-2">
              Switch across Athenia’s four core environments — click citations, answer a real quiz
              item, traverse concept dependencies, or inspect adaptive study priorities.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="mt-10">
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <div className="flex items-center justify-between gap-4 overflow-x-auto pb-1">
              <TabList
                value={tab}
                items={PREVIEW_TABS}
                variant="pill"
                aria-label="Interactive product surfaces"
              />
              <span className="hidden shrink-0 font-mono text-[11px] text-fg-3 md:inline">
                Interactive live preview · Click inside to explore
              </span>
            </div>

            <motion.div
              key={tab}
              initial={{ opacity: 0.72, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 overflow-hidden rounded-xl border border-line bg-surface shadow-lg"
            >
              <TabsContent value="workspace" className="outline-none">
                <WorkspacePreviewTab />
              </TabsContent>
              <TabsContent value="quiz" className="outline-none">
                <QuizPreviewTab />
              </TabsContent>
              <TabsContent value="map" className="outline-none">
                <KnowledgeMapPreviewTab />
              </TabsContent>
              <TabsContent value="plan" className="outline-none">
                <StudyPlanPreviewTab />
              </TabsContent>
            </motion.div>
          </Tabs>
        </Reveal>
      </div>
    </section>
  );
}

"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

/** Subtle route transition: runs on every navigation inside the authenticated app. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.25, 1, 0.5, 1] }}
      className="h-full"
    >
      {children}
    </motion.div>
  );
}

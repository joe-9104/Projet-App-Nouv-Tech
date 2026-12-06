import type { Metadata } from "next";
import { GamificationView } from "@/components/gamification/gamification-view";

export const metadata: Metadata = {
  title: "Companion & Rewards",
};

export default function GamificationPage() {
  return <GamificationView />;
}

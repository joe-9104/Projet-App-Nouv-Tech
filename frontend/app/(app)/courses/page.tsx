import type { Metadata } from "next";
import { CoursesOverview } from "@/components/courses/courses-overview";

export const metadata: Metadata = {
  title: "My Courses",
};

export default function CoursesPage() {
  return <CoursesOverview />;
}

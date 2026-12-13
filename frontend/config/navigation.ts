import {
  Activity,
  Bell,
  BookOpenText,
  BrainCircuit,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Link2,
  ListChecks,
  Network,
  Route,
  Settings,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { User } from "@/types/api";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Stable selector for Driver.js guided tour (`data-tour="..."`) */
  tourId?: string;
  /** Extra path prefixes that should also mark this item active. */
  match?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Navigation Étudiant — inchangée. */
export const studentNavigation: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, tourId: "dashboard" }],
  },
  {
    label: "Learning",
    items: [
      { href: "/courses", label: "My Courses", icon: GraduationCap, tourId: "my-courses" },
      { href: "/documents", label: "Document Library", icon: FileText, tourId: "document-library" },
      { href: "/workspace", label: "AI Study Workspace", icon: Sparkles, tourId: "ai-workspace" },
      { href: "/quizzes", label: "Quiz Center", icon: ListChecks, tourId: "quiz-center" },
      { href: "/quizzes/history", label: "Evaluation History", icon: History, tourId: "evaluation-history" },
      { href: "/study-plan", label: "Study Plan", icon: Route, tourId: "study-plan" },
      { href: "/focus", label: "Focus Mode", icon: Timer },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/analytics", label: "Learning Analytics", icon: BrainCircuit, tourId: "learning-analytics" },
      { href: "/knowledge-map", label: "Knowledge Map", icon: Network, tourId: "knowledge-map" },
      { href: "/gamification", label: "Companion & Rewards", icon: Trophy, tourId: "companion-rewards" },
    ],
  },
];

/** Navigation Administrateur dédiée (is_staff ou is_superuser). */
export const adminNavigation: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Admin Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Administration",
    items: [
      { href: "/admin/users", label: "User Management", icon: Users },
      { href: "/concepts", label: "Concept Catalog", icon: BookOpenText },
      { href: "/concepts/proposals", label: "Proposal Moderation", icon: ShieldCheck },
      { href: "/concepts/associations", label: "Question-Concept Links", icon: Link2 },
      { href: "/admin/learning/quiz-monitoring", label: "Quiz Monitoring", icon: ListChecks },
      { href: "/admin/learning/observation-monitoring", label: "Observation Monitoring", icon: Activity },
    ],
  },
];

export const NAV_GROUPS: NavGroup[] = studentNavigation;

export function getNavigationForUser(user: User | null | undefined): NavGroup[] {
  if (!user) return [];
  if (user.is_staff || user.is_superuser) return adminNavigation;
  return studentNavigation;
}

export const ACCOUNT_ITEMS: NavItem[] = [
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const ALL_NAV: NavItem[] = [...studentNavigation.flatMap((g) => g.items), ...ACCOUNT_ITEMS];

export const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/courses": "My Courses",
  "/documents": "Document Library",
  "/workspace": "AI Study Workspace",
  "/quizzes": "Quiz Center",
  "/quizzes/history": "Evaluation History",
  "/study-plan": "Study Plan",
  "/focus": "Focus Mode",
  "/analytics": "Learning Analytics",
  "/knowledge-map": "Knowledge Map",
  "/gamification": "Companion & Rewards",
  "/notifications": "Notifications",
  "/profile": "Profile",
  "/settings": "Settings",
  "/admin": "Admin Dashboard",
  "/admin/users": "User Management",
  "/admin/learning/quiz-monitoring": "Quiz Monitoring",
  "/admin/learning/observation-monitoring": "Observation Monitoring",
  "/concepts": "Concept Catalog",
  "/concepts/proposals": "Proposal Moderation",
  "/concepts/associations": "Question-Concept Links",
};

export function isActive(pathname: string, item: NavItem) {
  if (item.href === "/quizzes" && pathname.startsWith("/quizzes/history")) return false;
  if (item.href === "/concepts" && (pathname.startsWith("/concepts/proposals") || pathname.startsWith("/concepts/associations"))) {
    return false;
  }
  if (item.href === "/admin" && pathname !== "/admin") return false;
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return item.match?.some((m) => pathname.startsWith(m)) ?? false;
}

export { BookOpenText };

import {
  Bell,
  BookOpenText,
  BrainCircuit,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  Network,
  Route,
  Settings,
  Sparkles,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Extra path prefixes that should also mark this item active. */
  match?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Learning",
    items: [
      { href: "/courses", label: "My Courses", icon: GraduationCap },
      { href: "/documents", label: "Document Library", icon: FileText },
      { href: "/workspace", label: "AI Study Workspace", icon: Sparkles },
      { href: "/quizzes", label: "Quiz Center", icon: ListChecks },
      { href: "/quizzes/history", label: "Evaluation History", icon: History },
      { href: "/study-plan", label: "Study Plan", icon: Route },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/analytics", label: "Learning Analytics", icon: BrainCircuit },
      { href: "/knowledge-map", label: "Knowledge Map", icon: Network },
      { href: "/gamification", label: "Companion & Rewards", icon: Trophy },
    ],
  },
];

export const ACCOUNT_ITEMS: NavItem[] = [
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export const ALL_NAV: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), ...ACCOUNT_ITEMS];

export const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/courses": "My Courses",
  "/documents": "Document Library",
  "/workspace": "AI Study Workspace",
  "/quizzes": "Quiz Center",
  "/quizzes/history": "Evaluation History",
  "/study-plan": "Study Plan",
  "/analytics": "Learning Analytics",
  "/knowledge-map": "Knowledge Map",
  "/gamification": "Companion & Rewards",
  "/notifications": "Notifications",
  "/profile": "Profile",
  "/settings": "Settings",
};

export function isActive(pathname: string, item: NavItem) {
  if (item.href === "/quizzes" && pathname.startsWith("/quizzes/history")) return false;
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true;
  return item.match?.some((m) => pathname.startsWith(m)) ?? false;
}

export { BookOpenText };

import type { Side } from "driver.js";

export interface GuidedTourStepDef {
  id: string;
  /** CSS selector — always prefer stable [data-tour="..."] attributes */
  selector: string;
  /** Route this step lives on (enables seamless cross-route navigation) */
  route?: string;
  /** Small uppercase section eyebrow shown at the top of the popover */
  section: string;
  /** Feature step index badge e.g. "FEATURE 04" */
  badge?: string;
  title: string;
  description: string;
  side?: Side;
  align?: "start" | "center" | "end";
}

export interface PageTourDef {
  id: string;
  label: string;
  routePrefix: string;
  steps: GuidedTourStepDef[];
}

/**
 * Complete 10-step sidebar & cross-route platform tour.
 */
export const MAIN_TOUR_STEPS: GuidedTourStepDef[] = [
  {
    id: "dashboard",
    selector: '[data-tour="dashboard"]',
    route: "/dashboard",
    section: "OVERVIEW",
    badge: "FEATURE 01",
    title: "Your Learning Dashboard",
    description:
      "Your personal learning command center. Get an overview of your academic activity, recent courses, learning progress and upcoming study tasks. Everything you need to stay organized starts here.",
    side: "right",
    align: "center",
  },
  {
    id: "my-courses",
    selector: '[data-tour="my-courses"]',
    route: "/courses",
    section: "LEARNING",
    badge: "FEATURE 02",
    title: "Your Courses, All in One Place",
    description:
      "Access your university courses and organize your learning materials. Follow your progress, explore course content and quickly continue studying where you left off.",
    side: "right",
    align: "center",
  },
  {
    id: "document-library",
    selector: '[data-tour="document-library"]',
    route: "/documents",
    section: "LEARNING",
    badge: "FEATURE 03",
    title: "Your Personal Course Library",
    description:
      "Upload and organize your university PDFs, lecture slides, chapters and study materials. Athenia uses these documents as the foundation for personalized AI-powered learning.",
    side: "right",
    align: "center",
  },
  {
    id: "ai-workspace",
    selector: '[data-tour="ai-workspace"]',
    route: "/workspace",
    section: "LEARNING",
    badge: "FEATURE 04",
    title: "Meet Your AI Study Assistant",
    description:
      "Transform difficult course content into clear explanations. Ask questions, summarize chapters, simplify complex concepts, generate quizzes and create structured revision notes directly from your documents.",
    side: "right",
    align: "center",
  },
  {
    id: "quiz-center",
    selector: '[data-tour="quiz-center"]',
    route: "/quizzes",
    section: "LEARNING",
    badge: "FEATURE 05",
    title: "Practice and Test Your Knowledge",
    description:
      "Challenge yourself with interactive quizzes based on your learning materials. Test your understanding, receive instant feedback and discover which concepts need more practice.",
    side: "right",
    align: "center",
  },
  {
    id: "evaluation-history",
    selector: '[data-tour="evaluation-history"]',
    route: "/quizzes/history",
    section: "LEARNING",
    badge: "FEATURE 06",
    title: "Track Your Assessment History",
    description:
      "Review your previous quiz attempts, scores and answers. Understand your mistakes, identify recurring difficulties and see how your knowledge improves over time.",
    side: "right",
    align: "center",
  },
  {
    id: "study-plan",
    selector: '[data-tour="study-plan"]',
    route: "/study-plan",
    section: "LEARNING",
    badge: "FEATURE 07",
    title: "Organize Your Study Journey",
    description:
      "Build a structured learning routine. Organize your study activities, follow your priorities and keep track of the tasks you need to complete.",
    side: "right",
    align: "center",
  },
  {
    id: "learning-analytics",
    selector: '[data-tour="learning-analytics"]',
    route: "/analytics",
    section: "INTELLIGENCE",
    badge: "FEATURE 08",
    title: "Understand Your Learning Progress",
    description:
      "Explore your academic performance through meaningful insights. Discover your strengths, identify challenging topics and understand how your learning habits evolve.",
    side: "right",
    align: "center",
  },
  {
    id: "knowledge-map",
    selector: '[data-tour="knowledge-map"]',
    route: "/knowledge-map",
    section: "INTELLIGENCE",
    badge: "FEATURE 09",
    title: "Explore Your Knowledge Connections",
    description:
      "Visualize how concepts from your courses connect to each other. Explore relationships between topics, identify knowledge gaps and discover what you should learn next.",
    side: "right",
    align: "center",
  },
  {
    id: "companion-rewards",
    selector: '[data-tour="companion-rewards"]',
    route: "/gamification",
    section: "INTELLIGENCE",
    badge: "FEATURE 10",
    title: "Make Learning More Rewarding",
    description:
      "Stay motivated as you progress. Earn XP through real learning activities, maintain study streaks, unlock achievements and watch your virtual companion evolve with your learning journey.",
    side: "right",
    align: "center",
  },
];

/**
 * Contextual page-level tours — only target elements that genuinely exist in the DOM.
 * Missing optional elements (e.g. when a page is in an empty state) are skipped cleanly at runtime.
 */
export const PAGE_TOURS: PageTourDef[] = [
  {
    id: "documents-page",
    label: "Document Library Tour",
    routePrefix: "/documents",
    steps: [
      {
        id: "doc-upload-btn",
        selector: '[data-tour="doc-upload-btn"]',
        section: "DOCUMENT LIBRARY",
        title: "Upload Course PDFs",
        description:
          "Click Upload PDF to add lecture slides, textbooks, or problem sets. Athenia supports PDF files up to 10 MB and extracts their structure automatically.",
        side: "bottom",
      },
      {
        id: "doc-dropzone",
        selector: '[data-tour="doc-dropzone"]',
        section: "DOCUMENT LIBRARY",
        title: "Drag-and-Drop & Size Limit",
        description:
          "Drop any PDF up to 10 MB directly here to start upload, text extraction, and semantic indexing immediately.",
        side: "bottom",
      },
      {
        id: "doc-list",
        selector: '[data-tour="doc-list"]',
        section: "DOCUMENT LIBRARY",
        title: "Your Course Library & Status",
        description:
          "Track every uploaded document's processing and indexing status (Uploaded, Extracting, Indexing, Ready), search by title, and open any Ready PDF in the AI Study Workspace.",
        side: "top",
      },
    ],
  },
  {
    id: "workspace-page",
    label: "AI Study Workspace Tour",
    routePrefix: "/workspace",
    steps: [
      {
        id: "ws-header",
        selector: '[data-tour="ws-header"]',
        section: "AI STUDY WORKSPACE",
        title: "Course & Document Selector",
        description:
          "See your active PDF, switch documents, or jump directly to Quiz Center to test yourself on this course.",
        side: "bottom",
      },
      {
        id: "ws-quick-actions",
        selector: '[data-tour="ws-quick-actions"]',
        section: "AI STUDY WORKSPACE",
        title: "Precision Study Actions",
        description:
          "Use Summarize, Explain, Simplify, Create Study Notes, or Generate Quiz to transform your course material with one click.",
        side: "left",
      },
      {
        id: "ws-messages",
        selector: '[data-tour="ws-messages"]',
        section: "AI STUDY WORKSPACE",
        title: "Grounded AI Answers & Citations",
        description:
          "Every answer is generated directly from your uploaded PDF with clickable page citations and an expandable Sources & Retrieved Context drawer.",
        side: "left",
      },
      {
        id: "ws-input",
        selector: '[data-tour="ws-input"]',
        section: "AI STUDY WORKSPACE",
        title: "Ask Any Question",
        description:
          "Type a question about any theorem, definition, or page in your document and press Enter to get a structured explanation.",
        side: "top",
      },
    ],
  },
  {
    id: "quizzes-page",
    label: "Quiz Center Tour",
    routePrefix: "/quizzes",
    steps: [
      {
        id: "quiz-studio",
        selector: '[data-tour="quiz-studio"]',
        section: "QUIZ CENTER",
        title: "Configure Your Quiz",
        description:
          "Choose one of your indexed course PDFs, set the number of questions, difficulty level, and question formats.",
        side: "right",
      },
      {
        id: "quiz-blueprint",
        selector: '[data-tour="quiz-blueprint"]',
        section: "QUIZ CENTER",
        title: "Generate & Practice",
        description:
          "Review your assessment blueprint and launch a live quiz with instant feedback, detailed explanations, and final score analysis.",
        side: "left",
      },
      {
        id: "quiz-history-link",
        selector: '[data-tour="evaluation-history"]',
        section: "QUIZ CENTER",
        title: "Review Past Attempts",
        description:
          "Every completed quiz is saved in Evaluation History so you can inspect corrections and track your accuracy over time.",
        side: "right",
      },
    ],
  },
  {
    id: "study-plan-page",
    label: "Study Plan Tour",
    routePrefix: "/study-plan",
    steps: [
      {
        id: "study-plan-overview",
        selector: '[data-tour="study-plan-header"]',
        section: "STUDY PLAN",
        title: "Your Adaptive Study Plan",
        description:
          "Athenia prioritizes topics from your quiz results so you focus first on concepts that need reinforcement.",
        side: "bottom",
      },
      {
        id: "study-plan-content",
        selector: '[data-tour="study-plan-main"]',
        section: "STUDY PLAN",
        title: "Planned Sessions & Progress",
        description:
          "Follow your recommended study blocks, mark completed tasks, and keep your weekly study routine on track.",
        side: "top",
      },
    ],
  },
  {
    id: "analytics-page",
    label: "Learning Analytics Tour",
    routePrefix: "/analytics",
    steps: [
      {
        id: "analytics-header",
        selector: '[data-tour="analytics-header"]',
        section: "LEARNING ANALYTICS",
        title: "Performance Overview",
        description:
          "Track your demonstrated mastery separately from evidence confidence so you always know what is truly mastered vs. uncalibrated.",
        side: "bottom",
      },
      {
        id: "analytics-content",
        selector: '[data-tour="analytics-main"]',
        section: "LEARNING ANALYTICS",
        title: "Strengths, Gaps & Recommendations",
        description:
          "Inspect topic mastery across courses, identify weak concepts early, and follow targeted review recommendations.",
        side: "top",
      },
    ],
  },
  {
    id: "knowledge-map-page",
    label: "Knowledge Map Tour",
    routePrefix: "/knowledge-map",
    steps: [
      {
        id: "kmap-header",
        selector: '[data-tour="kmap-header"]',
        section: "KNOWLEDGE MAP",
        title: "Explore Concept Connections",
        description:
          "See how topics from your courses link together, spot knowledge gaps, and navigate directly to what you should review next.",
        side: "bottom",
      },
      {
        id: "kmap-main",
        selector: '[data-tour="kmap-main"]',
        section: "KNOWLEDGE MAP",
        title: "Interactive Concept Graph",
        description:
          "Click any concept node to inspect its mastery indicator, observation count, and connected prerequisites.",
        side: "top",
      },
    ],
  },
  {
    id: "gamification-page",
    label: "Companion & Rewards Tour",
    routePrefix: "/gamification",
    steps: [
      {
        id: "gamif-hero",
        selector: '[data-tour="gamif-hero"]',
        section: "COMPANION & REWARDS",
        title: "XP, Levels & Progress Overview",
        description:
          "Track your current level, total verified XP earned from real learning activities, active streak, and achievement completion.",
        side: "bottom",
      },
      {
        id: "gamif-companion",
        selector: '[data-tour="gamif-companion"]',
        section: "COMPANION & REWARDS",
        title: "Minerva & 5-Stage Evolution",
        description:
          "Meet your scholar companion Minerva. Inspect all 5 evolution stages, get study encouragement, or launch a quiz to train together.",
        side: "top",
      },
      {
        id: "gamif-streak",
        selector: '[data-tour="gamif-streak"]',
        section: "COMPANION & REWARDS",
        title: "Daily Learning Streaks",
        description:
          "Follow your Monday–Sunday study cadence, daily goal progress, and longest streak.",
        side: "right",
      },
      {
        id: "gamif-badges",
        selector: '[data-tour="gamif-badges"]',
        section: "COMPANION & REWARDS",
        title: "Achievements & Distinctions",
        description:
          "Browse all academic badges by category and click any badge to view its unlock criteria and progress.",
        side: "top",
      },
    ],
  },
];

export function getPageTourForPathname(pathname: string): PageTourDef | null {
  // Check exact /quizzes/history so /quizzes doesn't match history
  if (pathname.startsWith("/quizzes/history")) return null;
  return (
    PAGE_TOURS.find(
      (tour) => pathname === tour.routePrefix || pathname.startsWith(`${tour.routePrefix}/`),
    ) ?? null
  );
}

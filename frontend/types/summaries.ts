export interface CourseSummaryDto {
  id: string;
  documentId: string;
  documentTitle: string;
  courseId: string;
  courseCode: string;
  title: string;
  content: string;
  sourcePages: number[];
  createdAt: string;
  /** Distinguishes browser-local drafts from persistent server records. */
  persistence: "local_draft" | "server";
}


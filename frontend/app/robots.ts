import type { MetadataRoute } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/register"],
        disallow: [
          "/api/",
          "/admin/",
          "/dashboard",
          "/courses",
          "/documents",
          "/workspace",
          "/quizzes",
          "/study-plan",
          "/analytics",
          "/knowledge-map",
          "/gamification",
          "/focus",
          "/notifications",
          "/profile",
          "/settings",
          "/concepts",
          "/forgot-password",
          "/reset-password",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

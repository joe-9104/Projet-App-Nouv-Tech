import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Athenia — Academic Intelligence Platform",
    short_name: "Athenia",
    description:
      "AI-powered university learning companion with page-level PDF citations, adaptive quizzes, and a 4-state learner model.",
    start_url: "/",
    display: "standalone",
    background_color: "#F9F8F4",
    theme_color: "#111214",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}

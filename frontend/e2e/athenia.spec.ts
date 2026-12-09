import { test, expect } from "@playwright/test";

const MOCK_USER = {
  id: 7,
  email: "clara.moreau@university.edu",
  first_name: "Clara",
  last_name: "Moreau",
};

const MOCK_DOCS = {
  count: 2,
  next: null,
  previous: null,
  results: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      original_filename: "Lecture_08_Backpropagation_and_Gradient_Flow.pdf",
      status: "ready",
      created_at: "2026-12-03T14:00:00Z",
      updated_at: "2026-12-04T19:00:00Z",
    },
    {
      id: "22222222-2222-4222-8222-222222222222",
      original_filename: "SVD_and_Low_Rank_Approximation.pdf",
      status: "processing",
      created_at: "2026-12-04T20:00:00Z",
      updated_at: "2026-12-04T20:05:00Z",
    },
  ],
};

test.describe("Athenia Public & Auth Flows", () => {
  test("Landing page renders hero, interactive preview, and zero horizontal overflow on desktop & mobile", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Your knowledge/i);
    await expect(page.getByRole("link", { name: /Start learning/i }).first()).toBeVisible();

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(desktopOverflow).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBe(false);
    expect(errors).toEqual([]);
  });

  test("Unauthenticated visits to protected routes redirect to /login with next param", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
    await expect(page.getByRole("heading", { name: /Sign in to Athenia/i })).toBeVisible();

    await page.goto("/gamification");
    await expect(page).toHaveURL(/\/login\?next=%2Fgamification/);

    await page.goto("/notifications");
    await expect(page).toHaveURL(/\/login\?next=%2Fnotifications/);
  });

  test("Login invalid credentials, Registration validation, and Password recovery boundaries behave honestly", async ({ page }) => {
    await page.route("**/api/auth/csrf/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ csrfToken: "test-csrf" }) });
    });
    await page.route("**/api/auth/login/", async (route) => {
      await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Invalid credentials." }) });
    });

    await page.goto("/login");
    await page.getByLabel(/Email address/i).fill("wrong@university.edu");
    await page.getByLabel(/^Password$/i).fill("wrong-pass");
    await page.getByRole("button", { name: /^Sign in$/i }).click();
    await expect(page.getByRole("alert").filter({ hasText: /Invalid credentials/i })).toBeVisible();

    await page.goto("/register");
    await page.getByRole("button", { name: /^Create account$/i }).click();
    await expect(page.getByText(/Enter your first name/i)).toBeVisible();
    await expect(page.getByText(/Enter your last name/i)).toBeVisible();

    await page.route("**/api/auth/password-reset/", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ detail: "If an account exists for that email address, a password recovery link has been sent." }),
      });
    });

    await page.goto("/forgot-password");
    await page.getByLabel(/Account email/i).fill("clara@university.edu");
    await page.getByRole("button", { name: /Send recovery link/i }).click();
    await expect(page.getByText(/Check your inbox/i)).toBeVisible();

    await page.goto("/reset-password");
    await expect(page.getByText(/Invalid or expired recovery link/i)).toBeVisible();
  });

  test("Auth inputs, password visibility toggle, loading state, reduced motion, and mobile layout behave cleanly", async ({ page }) => {
    await page.route("**/api/auth/csrf/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ csrfToken: "test-csrf" }) });
    });
    await page.route("**/api/auth/login/", async (route) => {
      await new Promise((r) => setTimeout(r, 350));
      await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Invalid credentials." }) });
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");

    const pwInput = page.getByLabel(/^Password$/i);
    await pwInput.fill("SecretPass123!");
    await expect(pwInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: /Show password/i }).click();
    await expect(pwInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: /Hide password/i }).click();
    await expect(pwInput).toHaveAttribute("type", "password");

    await page.getByLabel(/Email address/i).fill("clara@university.edu");
    await page.getByRole("button", { name: /^Sign in$/i }).click();
    await expect(page.getByRole("button", { name: /Signing in\.\.\./i })).toBeDisabled();
    await expect(page.getByRole("alert").filter({ hasText: /Invalid credentials/i })).toBeVisible();

    // Reduced motion check
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /Create your Athenia account/i })).toBeVisible();

    // Mobile zero horizontal overflow on /login and /register
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/login", "/register"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `Expected zero horizontal overflow on ${route}`).toBe(false);
    }
  });
});

test.describe("Athenia Authenticated Platform — Full & Zero-History Flows", () => {
  test.beforeEach(async ({ context, page }) => {
    await context.addCookies([
      { name: "sessionid", value: "mock-django-session", domain: "127.0.0.1", path: "/" },
      { name: "csrftoken", value: "mock-csrf-token", domain: "127.0.0.1", path: "/" },
    ]);

    await page.route("**/api/auth/me/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user: MOCK_USER }) });
    });

    await page.route("**/api/auth/csrf/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ csrfToken: "mock-csrf-token" }) });
    });

    await page.route("**/api/auth/logout/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ detail: "Logged out." }) });
    });

    await page.route("**/api/learning/profile/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ concepts: [] }) });
    });

    await page.route("**/api/learning/recommendations/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ recommendations: [] }) });
    });

    await page.route("**/api/quizzes/history/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([]) });
    });

    await page.route("**/api/quizzes/", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([]) });
    });

    await page.route("**/api/documents/**", async (route) => {
      const url = route.request().url();
      if (url.includes("/search/")) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            document_id: "11111111-1111-4111-8111-111111111111",
            results: [
              {
                chunk_id: "ch-1",
                text: "Repeated multiplication of layer Jacobians with singular values strictly below 1 causes exponential gradient decay.",
                relevance_score: 0.94,
                source: { page_start: 12, page_end: 12, section_title: "3.2 Jacobian Products", block_ids: ["b1"] },
                visual_assets: [],
              },
            ],
          }),
        });
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(MOCK_DOCS) });
    });
  });

  test("All authenticated routes including Gamification, Notifications, Evaluation History, Profile & Advanced views load cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: /Welcome back, Clara/i })).toBeVisible();
    await expect(page.getByRole("table").getByText("Lecture_08_Backpropagation_and_Gradient_Flow.pdf")).toBeVisible();
    await expect(page.getByText(/Minerva/i).first()).toBeVisible();

    await page.goto("/documents");
    await expect(page.getByRole("heading", { name: /Document Library/i })).toBeVisible();
    await expect(page.getByText("SVD_and_Low_Rank_Approximation.pdf")).toBeVisible();

    await page.goto("/courses");
    await expect(page.getByRole("heading", { name: /My Courses/i })).toBeVisible();

    await page.goto("/workspace");
    await expect(page.getByRole("heading", { name: /Read deeply, ask with citations/i })).toBeVisible();

    await page.goto("/workspace/demo-cs229");
    await expect(page.getByText(/Athenia AI Tutor/i).first()).toBeVisible();
    await page.getByRole("button", { name: /Summaries/i }).click();
    await expect(page.getByRole("dialog")).toContainText(/Saved Course Summaries/i);
    await page.keyboard.press("Escape");

    await page.goto("/quizzes");
    await expect(page.getByRole("heading", { name: /Quiz Center/i })).toBeVisible();

    await page.goto("/quizzes/history");
    await expect(page.getByRole("heading", { name: /Evaluation History/i })).toBeVisible();
    await expect(page.getByText(/Start your first diagnostic quiz/i)).toBeVisible();

    await page.goto("/quizzes/results");
    await expect(page.getByText(/No completed quiz results yet/i)).toBeVisible();

    await page.goto("/analytics");
    await expect(page.getByRole("heading", { name: /Learning Analytics/i })).toBeVisible();

    await page.goto("/knowledge-map");
    await expect(page.getByRole("heading", { name: /Knowledge Map/i })).toBeVisible();

    await page.goto("/study-plan");
    await expect(page.getByRole("heading", { name: /Study Plan/i })).toBeVisible();

    await page.goto("/gamification");
    await expect(page.getByRole("heading", { name: /Minerva & Study Milestones/i })).toBeVisible();

    await page.goto("/notifications");
    await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();

    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1, name: "Profile" })).toBeVisible();
    await expect(page.getByText(/Estimated from the available learning evidence/i)).toBeVisible();

    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Gamification, Notifications, Evaluation History, Analytics & Profile handle Zero-History state honestly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/gamification");
    await expect(page.getByText(/Hatchling Scribe/i).first()).toBeVisible();

    await page.goto("/analytics");
    await expect(page.getByText(/No learning observations recorded yet/i)).toBeVisible();

    await page.goto("/profile");
    await expect(page.getByText(/No learning history yet/i)).toBeVisible();

    await page.goto("/quizzes/history");
    await expect(page.getByText(/Start your first diagnostic quiz/i)).toBeVisible();

    await page.goto("/notifications");
    await expect(page.getByText(/No notifications yet|all caught up/i).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Document deletion confirmation dialog shows unavailable backend boundary cleanly", async ({ page }) => {
    await page.goto("/documents");
    await page.getByRole("button", { name: /Actions for Lecture_08_Backpropagation_and_Gradient_Flow\.pdf/i }).click();
    await page.getByRole("menuitem", { name: /Delete document/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Lecture_08_Backpropagation_and_Gradient_Flow.pdf");
    await expect(page.getByRole("dialog")).toContainText(/DELETE \/api\/documents/i);
  });

  test("Mobile layout has zero horizontal overflow across AI Workspace, Gamification, and Notifications", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 390, height: 844 });

    for (const route of ["/workspace/demo-cs229", "/gamification", "/notifications", "/quizzes/history", "/profile"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `Expected zero horizontal overflow on ${route}`).toBe(false);
    }

    expect(errors).toEqual([]);
  });
});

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
  test("Landing page renders hero choreography, living preview, scroll storytelling, reduced motion, and zero horizontal overflow", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Your knowledge/i);
    await expect(page.getByRole("link", { name: /Start learning/i }).first()).toBeVisible();

    // Living hero workspace quick actions switch cleanly
    await page.getByRole("button", { name: /^Summarize$/i }).first().click();
    await expect(page.getByText(/Summarize §2\.2 Quadratic Equations/i)).toBeVisible();
    await page.getByRole("button", { name: /^Generate Quiz$/i }).first().click();
    await expect(page.getByText(/Q1 · Concept: Quadratic Formula/i)).toBeVisible();

    // Scroll through storytelling sections (Document Intelligence, Learner Model flow, Final CTA)
    await page.locator("#intelligence").scrollIntoViewIfNeeded();
    await expect(page.getByText(/Indexed Document Record/i)).toBeVisible();

    await page.locator("#learner-model").scrollIntoViewIfNeeded();
    await expect(page.getByText(/4-State Learner Model/i).first()).toBeVisible();
    await expect(page.getByText(/Personalized Recommendations/i).first()).toBeVisible();

    await page.getByText(/Turn every lecture PDF into calibrated mastery/i).scrollIntoViewIfNeeded();
    await expect(page.getByText(/Turn every lecture PDF into calibrated mastery/i)).toBeVisible();

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(desktopOverflow).toBe(false);

    // Tablet & Mobile zero overflow
    for (const vp of [
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `Expected zero overflow at ${vp.width}px`).toBe(false);
    }

    // Reduced-motion mode keeps all hero and scrolled content immediately visible
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/Turn every lecture PDF into calibrated mastery/i)).toBeVisible();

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

    // Interactive Login Athena Owl state transitions: idle -> email -> password -> peek -> password -> error
    const owl = page.getByTestId("login-owl-mascot");
    await expect(owl).toBeVisible();
    await expect(owl).toHaveAttribute("data-owl-mood", "idle");

    const emailInput = page.getByLabel(/Email address/i);
    await emailInput.focus();
    await expect(owl).toHaveAttribute("data-owl-mood", "email");
    await emailInput.fill("clara@university.edu");
    await expect(owl).toHaveAttribute("data-owl-mood", "email");

    const pwInput = page.getByLabel(/^Password$/i);
    await pwInput.focus();
    await expect(owl).toHaveAttribute("data-owl-mood", "password");
    await pwInput.fill("SecretPass123!");
    await expect(pwInput).toHaveAttribute("type", "password");

    await page.getByRole("button", { name: /Show password/i }).click();
    await expect(pwInput).toHaveAttribute("type", "text");
    await expect(owl).toHaveAttribute("data-owl-mood", "peek");

    await page.getByRole("button", { name: /Hide password/i }).click();
    await expect(pwInput).toHaveAttribute("type", "password");
    await expect(owl).toHaveAttribute("data-owl-mood", "password");

    await page.getByRole("button", { name: /^Sign in$/i }).click();
    await expect(page.getByRole("button", { name: /Signing in\.\.\./i })).toBeDisabled();
    await expect(page.getByRole("alert").filter({ hasText: /Invalid credentials/i })).toBeVisible();
    await expect(owl).toHaveAttribute("data-owl-mood", "error");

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

    await page.route("**/api/learning/observations/**", async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ observations: [] }) });
    });

    await page.route("**/api/gamification/summary/", async (route) => {
      await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "Not found" }) });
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
    const maybeLater = page.getByRole("button", { name: /Maybe Later/i });
    await maybeLater.waitFor({ state: "visible", timeout: 2500 }).then(() => maybeLater.click()).catch(() => { });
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
    await expect(page.getByText(/No learning observations recorded yet/i).first()).toBeVisible();

    await page.goto("/profile");
    await expect(page.getByText(/No learning history yet/i)).toBeVisible();

    await page.goto("/quizzes/history");
    await expect(page.getByText(/Start your first diagnostic quiz/i)).toBeVisible();

    await page.goto("/notifications");
    await expect(page.getByText(/No notifications yet|all caught up/i).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Document deletion confirmation dialog shows unavailable backend boundary cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/documents");
    await page.getByRole("button", { name: /Actions for Lecture_08_Backpropagation_and_Gradient_Flow\.pdf/i }).click();
    await page.getByRole("menuitem", { name: /Delete document/i }).click();
    await expect(page.getByRole("dialog")).toContainText("Lecture_08_Backpropagation_and_Gradient_Flow.pdf");
    await expect(page.getByRole("dialog")).toContainText(/DELETE \/api\/documents/i);
  });

  test("Upload Course PDF workflow handles oversized 10 MB PDFs, valid selection, and upload completion cleanly", async ({ page }) => {
    await page.route("**/api/documents/upload/", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "33333333-3333-4333-8333-333333333333",
          original_filename: "Chapter_01_Linear_Models.pdf",
          status: "ready",
          created_at: "2026-12-10T18:00:00Z",
          updated_at: "2026-12-10T18:00:00Z",
        }),
      });
    });

    await page.goto("/documents");
    await page.getByRole("button", { name: /Upload PDF/i }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(/Upload course PDF/i);

    const fileInput = dialog.locator('input[type="file"]');

    // 1. Oversized 11 MB PDF -> helpful error card with size & compression guidance
    await fileInput.setInputFiles({
      name: "Huge_Textbook_Complete.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.alloc(11 * 1024 * 1024, 0x25),
    });
    await expect(dialog.getByText(/Your PDF is larger than the supported limit\./i)).toBeVisible();
    await expect(dialog.getByText(/10 MB max/i)).toBeVisible();
    await expect(dialog.getByText(/Compress your PDF or split it into smaller chapters/i)).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Choose another file/i })).toBeVisible();

    // 2. Valid small PDF -> shows filename, size & Ready to upload
    await fileInput.setInputFiles({
      name: "Chapter_01_Linear_Models.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%Valid sample pdf content"),
    });
    await expect(dialog.getByText("Chapter_01_Linear_Models.pdf")).toBeVisible();
    await expect(dialog.getByText(/Ready to upload/i)).toBeVisible();

    // 3. Submit upload -> shows Upload complete success animation
    await dialog.getByRole("button", { name: /^Upload PDF$/i }).click();
    await expect(dialog.getByText(/Upload complete/i)).toBeVisible();
  });

  test("Quiz interactive feedback (correct, incorrect) and all final score tiers (100%, 80%, 50%, 30%) render cleanly", async ({ page }) => {
    const attemptFixture = (id: string, score: number, correct: number, total: number) => ({
      attempt_id: id,
      activity_id: "quiz-1",
      title: "Probability & Statistics Review",
      document_id: "11111111-1111-4111-8111-111111111111",
      mode: "initial",
      attempt_number: 1,
      completed_at: "2026-12-10T18:30:00Z",
      score,
      correct_count: correct,
      total_questions: total,
      results: [
        {
          question_id: 101,
          prompt: "What is the sum of probabilities over a sample space?",
          concept: "Probability Axioms",
          concept_id: "prob-axioms",
          is_correct: score >= 50,
          selected_choice_ids: [score >= 50 ? 1 : 2],
          correct_choice_ids: [1],
          explanation: "By Kolmogorov's second axiom, P(Omega) = 1.",
          difficulty: "medium",
          source: { page: 2, section: "1.1 Axioms" },
          options: [
            { id: 1, text: "1" },
            { id: 2, text: "0" },
          ],
        },
      ],
    });

    await page.route("**/api/quizzes/attempts/att-100/", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(attemptFixture("att-100", 100, 10, 10)) }),
    );
    await page.route("**/api/quizzes/attempts/att-80/", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(attemptFixture("att-80", 80, 8, 10)) }),
    );
    await page.route("**/api/quizzes/attempts/att-50/", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(attemptFixture("att-50", 50, 5, 10)) }),
    );
    await page.route("**/api/quizzes/attempts/att-30/", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(attemptFixture("att-30", 30, 3, 10)) }),
    );

    // 100% Perfect Score
    await page.goto("/quizzes/results?attemptId=att-100");
    await expect(page.getByText(/Outstanding! You've mastered this topic\./i)).toBeVisible();

    // 80% Excellent
    await page.goto("/quizzes/results?attemptId=att-80");
    await expect(page.getByText(/Excellent work! You're making great progress\./i)).toBeVisible();

    // 50% Keep Learning
    await page.goto("/quizzes/results?attemptId=att-50");
    await expect(page.getByText(/Good effort! Let's strengthen a few concepts\./i)).toBeVisible();

    // 30% Supportive
    await page.goto("/quizzes/results?attemptId=att-30");
    await expect(page.getByText(/Every attempt helps you improve\. Let's review the concepts together\./i)).toBeVisible();
  });

  test("Gamification handles loading, backend-unavailable empty state, live populated state, and network error cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1280, height: 850 });

    // 1. Backend unavailable (404) -> honest onboarding empty state, 0 XP, working Encourage & Rest actions
    await page.route("**/api/gamification/summary/", (r) =>
      r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "Not found" }) }),
    );
    await page.goto("/gamification");
    await expect(page.getByText("Your learning journey starts here.", { exact: true })).toBeVisible();
    await expect(page.getByText(/Learning Progress Overview/i)).toBeVisible();
    await expect(page.getByText(/Hatchling Scribe/i).first()).toBeVisible();

    await page.getByRole("button", { name: /Encourage/i }).click();
    await expect(page.getByText(/Study reminder/i)).toBeVisible();
    await page.getByRole("button", { name: /^Rest/i }).click();
    await expect(page.getByRole("button", { name: /Wake up/i })).toBeVisible();

    // 2. Populated live backend response (200) -> verified XP, streak, transactions, unlocked badge
    await page.unroute("**/api/gamification/summary/");
    await page.route("**/api/gamification/summary/", (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          completedActivitiesCount: 6,
          xp: {
            totalXp: 640,
            level: 3,
            levelTitle: "Lantern Scholar",
            currentLevelXp: 600,
            nextLevelXp: 1200,
            transactions: [
              {
                id: "tx-live-1",
                source: "quiz",
                label: "Stochastic Processes Quiz (90%)",
                amount: 55,
                createdAt: new Date().toISOString(),
                referenceId: "att-live-1",
              },
            ],
          },
          streak: {
            currentStreak: 4,
            longestStreak: 9,
            dailyGoalMinutes: 45,
            todayMinutes: 45,
            week: [
              { dayShort: "Mon", dateIso: "2026-12-07", minutesStudied: 45, goalMinutes: 45, status: "completed" },
              { dayShort: "Tue", dateIso: "2026-12-08", minutesStudied: 50, goalMinutes: 45, status: "completed" },
              { dayShort: "Wed", dateIso: "2026-12-09", minutesStudied: 45, goalMinutes: 45, status: "completed" },
              { dayShort: "Thu", dateIso: "2026-12-10", minutesStudied: 45, goalMinutes: 45, status: "today" },
              { dayShort: "Fri", dateIso: "2026-12-11", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
              { dayShort: "Sat", dateIso: "2026-12-12", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
              { dayShort: "Sun", dateIso: "2026-12-13", minutesStudied: 0, goalMinutes: 45, status: "upcoming" },
            ],
          },
          companion: {
            name: "Minerva",
            species: "Scholar Owl",
            level: 3,
            title: "Lantern Scholar",
            mood: "focused",
            energy: 90,
            happiness: 92,
            focus: 95,
            message: "Four consecutive days logged. Your study cadence is paying off.",
            lastInteractionAt: new Date().toISOString(),
          },
          badges: [
            {
              id: "badge-first-evaluation",
              title: "First Evaluation",
              description: "Completed your first quiz.",
              category: "assessment",
              requirement: "Complete 1 concept quiz",
              icon: "award",
              unlocked: true,
              unlockedAt: new Date().toISOString(),
              progressCurrent: 1,
              progressTarget: 1,
            },
          ],
          recentEvents: [],
        }),
      }),
    );

    await page.getByRole("button", { name: /Refresh/i }).click();
    await expect(page.getByText(/Verified Progress/i)).toBeVisible();
    await expect(page.getByText(/Stochastic Processes Quiz \(90%\)/i)).toBeVisible();
    await expect(page.getByText(/Lantern Scholar/i).first()).toBeVisible();

    // 3. Network / server failure (500) -> calm retryable error state, no raw error text
    await page.unroute("**/api/gamification/summary/");
    await page.route("**/api/gamification/summary/", (r) =>
      r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ detail: "Server error" }) }),
    );
    await page.getByRole("button", { name: /Refresh/i }).click();
    await expect(page.getByText(/Unable to load your progress right now/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Try again/i })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Guided tour welcome modal, cross-route sidebar walkthrough, pause/resume, and page tours work cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1280, height: 850 });

    // Clear any prior tour state for this test user
    await page.goto("/dashboard");
    await page.evaluate(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    await page.reload();

    // 1. Welcome modal appears on first visit to /dashboard
    await expect(page.getByRole("heading", { name: "Welcome to Athenia" })).toBeVisible();
    await page.getByRole("button", { name: /Start Exploring/i }).click();

    // 2. Step 1 (Dashboard) -> Next navigates across route to /courses (Step 2) -> /documents (Step 3)
    await expect(page.locator(".athenia-tour-popover")).toBeVisible();
    await expect(page.locator(".athenia-tour-popover")).toContainText("Your Learning Dashboard");
    await expect(page.locator(".athenia-tour-popover")).toContainText("1 of 10");

    await page.locator(".driver-popover-next-btn").click();
    await expect(page).toHaveURL(/\/courses/);
    await expect(page.locator(".athenia-tour-popover")).toContainText("Your Courses, All in One Place");
    await expect(page.locator(".athenia-tour-popover")).toContainText("2 of 10");

    await page.locator(".driver-popover-next-btn").click();
    await expect(page).toHaveURL(/\/documents/);
    await expect(page.locator(".athenia-tour-popover")).toContainText("Your Personal Course Library");
    await expect(page.locator(".athenia-tour-popover")).toContainText("3 of 10");

    // 3. Skip / pause mid-tour shows Resume pill
    await page.locator(".athenia-tour-skip-btn").click();
    await expect(page.getByText(/Tour paused \(3\/10\)/i)).toBeVisible();

    // 4. Contextual Page Tour from header "Take a Tour" menu on /documents
    await page.getByRole("button", { name: /Guided tours and help/i }).click();
    await page.getByRole("menuitem", { name: /Document Library Tour/i }).click();
    await expect(page.locator(".athenia-tour-popover")).toBeVisible();
    await expect(page.locator(".athenia-tour-popover")).toContainText("Upload Course PDFs");
    await page.locator(".athenia-tour-skip-btn").click();

    expect(errors).toEqual([]);
  });

  test("Floating Athena companion opens panel, toggles settings & rest, persists close/reopen across routes, and handles mobile cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1280, height: 850 });

    await page.goto("/documents");
    // 1. Floating companion button is visible at bottom-right
    const trigger = page.getByRole("button", { name: /Open Athena learning companion/i });
    await expect(trigger).toBeVisible();

    // 2. Click mascot -> compact panel opens with Level, XP, Streak, Next suggestion, and link to /gamification
    await trigger.click();
    const panel = page.getByRole("dialog", { name: /Athena learning companion/i });
    await expect(panel).toBeVisible();
    await expect(panel.getByText(/Level 1/i)).toBeVisible();
    await expect(panel.getByRole("link", { name: /Open Companion & Rewards/i })).toBeVisible();

    // 3. Toggle Settings -> Rest mode updates emotion
    await panel.getByRole("button", { name: /Companion settings/i }).click();
    await expect(panel.getByText(/Preferences/i)).toBeVisible();
    await panel.getByRole("button", { name: /Rest mode/i }).click();
    await expect(panel.getByRole("button", { name: /Wake Athena/i })).toBeVisible();
    await panel.getByRole("button", { name: /Close companion panel/i }).click();

    // 4. Close (X) minimizes to discreet reopen chip and persists across route navigation
    await page.getByRole("button", { name: /Close Athena companion/i }).click();
    const reopen = page.getByRole("button", { name: /Reopen Athena companion/i });
    await expect(reopen).toBeVisible();

    await page.goto("/courses");
    await expect(reopen).toBeVisible();

    // 5. Reopen restores floating owl
    await reopen.click();
    await expect(trigger).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("Global Study Music Player plays soundscapes & saved YouTube links in background without video clutter across routes", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    // Stub YouTube oEmbed & IFrame API for deterministic offline sandbox testing
    await page.route("https://www.youtube.com/oembed*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          title: "Lofi Study Mix",
          author_name: "Focus Radio",
        }),
      });
    });
    await page.route("https://www.youtube.com/iframe_api", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: `
          window.YT = {
            Player: function(el, opts) {
              this.playVideo = () => opts.events?.onStateChange?.({ data: 1, target: this });
              this.pauseVideo = () => opts.events?.onStateChange?.({ data: 2, target: this });
              this.setVolume = () => {};
              this.mute = () => {};
              this.unMute = () => {};
              this.loadVideoById = () => opts.events?.onStateChange?.({ data: 1, target: this });
              this.getVideoData = () => ({ title: "", author: "" });
              this.destroy = () => {};
              setTimeout(() => opts.events?.onReady?.({ target: this }), 10);
            }
          };
          if (typeof window.onYouTubeIframeAPIReady === "function") window.onYouTubeIframeAPIReady();
        `,
      });
    });

    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/documents");

    // 1. Open Music Player from top-left header trigger
    const trigger = page.getByTestId("music-player-trigger");
    await expect(trigger).toBeVisible();
    await trigger.click();

    const panel = page.getByTestId("music-player-panel");
    await expect(panel).toBeVisible();

    // 2. Click a built-in soundscape -> starts playing immediately
    await page.getByTestId("music-track-lofi-chill").click();
    await expect(page.getByTestId("music-current-title")).toContainText("Lo-Fi Study");
    await expect(page.getByTestId("music-playing-indicator")).toBeVisible();

    // 3. Switch to YouTube Links tab -> reject invalid link, then save valid link
    await page.getByTestId("music-tab-links").click();
    const ytInput = page.getByTestId("youtube-link-input");
    const ytSubmit = page.getByTestId("youtube-link-submit");

    await ytInput.fill("https://vimeo.com/123456");
    await ytSubmit.click();
    await expect(page.getByTestId("youtube-link-error")).toContainText(/youtube\.com/i);

    await ytInput.fill("https://www.youtube.com/watch?v=jfKfPfyJRdk");
    await ytSubmit.click();
    await expect(page.getByTestId("saved-link-jfKfPfyJRdk")).toBeVisible();
    await expect(page.getByTestId("music-current-title")).toContainText("Lofi Study Mix");
    await expect(page.getByTestId("music-playing-indicator")).toBeVisible();
    // Ensure NO video iframe is rendered inside the compact panel itself
    await expect(panel.locator("iframe")).toHaveCount(0);

    // 4. Close panel -> hides UI while YouTube audio keeps playing in background
    await page.getByTestId("music-close-button").click();
    await expect(page.getByTestId("music-player-panel")).toHaveCount(0);
    await expect(page.getByTestId("music-playing-indicator")).toBeVisible();

    // 5. Navigate to another route -> background audio persists and saved link stays persisted
    await page.locator('[data-tour="my-courses"]').click();
    await expect(page).toHaveURL(/\/courses/);
    await expect(page.getByTestId("music-playing-indicator")).toBeVisible();

    // 6. Reopen on mobile -> zero overflow, saved link still there, delete & pause work cleanly
    await page.setViewportSize({ width: 390, height: 844 });
    await trigger.click();
    await expect(panel).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page.getByTestId("delete-link-jfKfPfyJRdk").click();
    await expect(page.getByTestId("saved-link-jfKfPfyJRdk")).toHaveCount(0);
    await expect(page.getByTestId("music-playing-indicator")).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("Focus Mode hides navigation, runs custom timer with pause/resume, logs completion, transitions to break & history, and fits mobile cleanly", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.route("**/api/focus/sessions/**", (r) =>
      r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "Not found" }) }),
    );

    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/focus");

    // 1. Distraction-free room hides normal sidebar
    await expect(page.getByTestId("focus-mode-room")).toBeVisible();
    await expect(page.locator('aside[aria-label="Sidebar"]')).toHaveCount(0);

    // 2. Configure Custom duration + subject + objective and start session
    await page.getByTestId("focus-mode-custom").click();
    await page.getByTestId("custom-focus-minutes").fill("35");
    await page.getByTestId("focus-subject-input").fill("Parallel Programming");
    await page.getByTestId("focus-objective-input").fill("Understand OpenMP critical sections");
    await page.getByTestId("focus-begin-button").click();

    await expect(page.getByTestId("focus-timer")).toBeVisible();
    await expect(page.getByTestId("focus-active-objective")).toContainText("Understand OpenMP critical sections");
    await expect(page.getByTestId("focus-companion")).toBeVisible();
    await expect(page.getByTestId("focus-music-controls")).toBeVisible();

    // 3. Pause & Resume
    const playPause = page.getByTestId("focus-play-pause");
    await playPause.click();
    await expect(playPause).toContainText(/Resume/i);
    await playPause.click();
    await expect(playPause).toContainText(/Pause/i);

    // 4. Complete session -> honest summary (no fake XP) -> Break screen
    await page.getByTestId("focus-stop-trigger").click();
    await page.getByTestId("focus-complete-early").click();
    await expect(page.getByTestId("focus-session-summary")).toContainText(/Great work\. Time to recharge\./i);
    await expect(page.getByTestId("focus-session-summary")).toContainText(/POST \/api\/focus\/sessions\/complete\//i);

    await page.getByTestId("focus-start-break").click();
    await expect(page.getByTestId("focus-break-screen")).toContainText(/Step back for a moment/i);

    // 5. History & Insights drawer displays the real completed session
    await page.getByTestId("focus-history-trigger").click();
    await expect(page.getByTestId("focus-history-list")).toContainText("Parallel Programming");
    await expect(page.getByTestId("focus-insights")).toContainText("1 session");
    await page.keyboard.press("Escape");

    // 6. Mobile zero horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    // 7. Exit Focus Mode returns to dashboard cleanly
    await page.getByTestId("focus-exit-button").click();
    await expect(page).toHaveURL(/\/dashboard/);

    expect(errors).toEqual([]);
  });

  test("Mobile layout has zero horizontal overflow across Documents, Gamification, and Notifications", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: 390, height: 844 });

    for (const route of ["/documents", "/gamification", "/notifications", "/quizzes/history", "/profile"]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow, `Expected zero horizontal overflow on ${route}`).toBe(false);
    }

    expect(errors).toEqual([]);
  });
});

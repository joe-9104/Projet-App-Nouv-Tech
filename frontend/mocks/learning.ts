/**
 * PREVIEW DATA — NOT FROM THE BACKEND.
 *
 * No Athenia endpoint exists yet for courses, learner model, recommendations or
 * quizzes (see config/integration.ts). Everything in /mocks is rendered only
 * behind <PreviewBadge /> / <PreviewBanner /> so it can never be mistaken for
 * real student data. Replace by real API calls when endpoints ship.
 */
import { confidenceFromObservations } from "@/lib/mastery";
import type { ActivityItem, Concept, Course, MasteryPoint, Quiz, Recommendation } from "@/types/learning";

export const previewCourses: Course[] = [
  { id: "cs229", code: "CS 229", title: "Machine Learning & Neural Networks", semester: "Fall 2026", documentCount: 12, conceptCount: 18, masteredConcepts: 9, mastery: 76, lastActivity: "2026-12-04T19:30:00" },
  { id: "math240", code: "MATH 240", title: "Linear Algebra & Optimization", semester: "Fall 2026", documentCount: 9, conceptCount: 13, masteredConcepts: 8, mastery: 84, lastActivity: "2026-12-03T10:00:00" },
  { id: "stat310", code: "STAT 310", title: "Probability & Bayesian Inference", semester: "Fall 2026", documentCount: 11, conceptCount: 11, masteredConcepts: 4, mastery: 58, lastActivity: "2026-12-03T16:20:00" },
  { id: "cs242", code: "CS 242", title: "Distributed Systems", semester: "Fall 2026", documentCount: 7, conceptCount: 9, masteredConcepts: 6, mastery: 88, lastActivity: "2026-12-01T09:00:00" },
];

function concept(
  id: string,
  name: string,
  courseId: string,
  accuracy: number | null,
  observations: number,
  related: string[],
  recent: number[],
  lastPracticed: string | null,
): Concept {
  return { id, name, courseId, accuracy, observations, confidence: confidenceFromObservations(observations), related, recent, lastPracticed };
}

export const previewConcepts: Concept[] = [
  concept("computational-graphs", "Computational Graphs", "cs229", 94, 12, ["reverse-mode-ad", "jacobian-chain-rule"], [80, 88, 92, 94], "2026-12-04T19:00:00"),
  concept("reverse-mode-ad", "Reverse-Mode AD", "cs229", 88, 9, ["computational-graphs", "jacobian-chain-rule"], [70, 82, 86, 88], "2026-12-04T19:00:00"),
  concept("jacobian-chain-rule", "Jacobian Chain Rule", "cs229", 92, 14, ["reverse-mode-ad", "vanishing-gradients", "residual-connections"], [78, 85, 90, 92], "2026-12-04T19:20:00"),
  concept("vanishing-gradients", "Vanishing Gradients", "cs229", 71, 8, ["jacobian-chain-rule", "residual-connections", "activation-functions"], [55, 60, 68, 71], "2026-12-03T18:00:00"),
  concept("residual-connections", "Residual Skip Connections", "cs229", 64, 7, ["vanishing-gradients", "jacobian-chain-rule"], [40, 52, 60, 64], "2026-12-04T19:20:00"),
  concept("activation-functions", "Activation Functions", "cs229", 83, 10, ["vanishing-gradients"], [75, 80, 82, 83], "2026-12-02T12:00:00"),
  concept("regularization", "Regularization & VC Dimension", "cs229", 49, 6, ["bias-variance"], [60, 55, 50, 49], "2026-12-01T12:00:00"),
  concept("bias-variance", "Bias–Variance Trade-off", "cs229", null, 2, ["regularization"], [], "2026-11-28T12:00:00"),

  concept("svd", "Singular Value Decomposition", "math240", 90, 11, ["low-rank", "eigendecomposition"], [84, 88, 90, 90], "2026-12-03T10:00:00"),
  concept("low-rank", "Low-Rank Approximation", "math240", 78, 6, ["svd"], [60, 70, 76, 78], "2026-12-03T10:00:00"),
  concept("eigendecomposition", "Eigendecomposition", "math240", 87, 13, ["svd", "convex-optimization"], [80, 84, 86, 87], "2026-12-01T10:00:00"),
  concept("convex-optimization", "Convex Optimization", "math240", 68, 5, ["eigendecomposition", "jacobian-chain-rule"], [50, 58, 65, 68], "2026-11-30T10:00:00"),

  concept("conjugate-priors", "Conjugate Priors", "stat310", 48, 11, ["bayes-theorem", "posterior-updates"], [62, 55, 50, 48], "2026-12-03T16:20:00"),
  concept("posterior-updates", "Posterior Updates", "stat310", 52, 8, ["conjugate-priors", "bayes-theorem"], [45, 50, 54, 52], "2026-12-03T16:20:00"),
  concept("bayes-theorem", "Bayes' Theorem", "stat310", 85, 15, ["conjugate-priors", "posterior-updates"], [78, 82, 84, 85], "2026-11-29T10:00:00"),
  concept("expectation-maximization", "Expectation–Maximization", "stat310", null, 1, ["bayes-theorem"], [], "2026-11-26T10:00:00"),

  concept("raft-consensus", "Raft Consensus", "cs242", 91, 9, ["leader-election"], [82, 88, 90, 91], "2026-12-03T14:00:00"),
  concept("leader-election", "Leader Election", "cs242", 89, 7, ["raft-consensus"], [80, 86, 88, 89], "2026-12-03T14:00:00"),
  concept("synchronization", "Synchronization", "cs242", 52, 5, ["raft-consensus"], [58, 54, 50, 52], "2026-12-02T14:00:00"),
  concept("vector-clocks", "Vector Clocks", "cs242", null, 0, ["synchronization"], [], null),
];

export const previewMasteryHistory: MasteryPoint[] = [
  { week: "W1", mastery: 61, observations: 18 },
  { week: "W2", mastery: 64, observations: 41 },
  { week: "W3", mastery: 66, observations: 63 },
  { week: "W4", mastery: 70, observations: 92 },
  { week: "W5", mastery: 73, observations: 118 },
  { week: "W6", mastery: 76, observations: 142 },
];

export const previewWeeklyStudy = [
  { day: "Mon", minutes: 95 },
  { day: "Tue", minutes: 140 },
  { day: "Wed", minutes: 60 },
  { day: "Thu", minutes: 175 },
  { day: "Fri", minutes: 110 },
  { day: "Sat", minutes: 210 },
  { day: "Sun", minutes: 70 },
];

export const previewActivity: ActivityItem[] = [
  { id: "a1", kind: "quiz", title: "Completed CS 229 quiz", detail: "Backpropagation & Gradient Flow · 80%", when: "2026-12-04T21:30:00" },
  { id: "a2", kind: "ai", title: "Asked about Jacobian conditioning", detail: "Lecture 08 · page 12", when: "2026-12-04T19:40:00" },
  { id: "a3", kind: "reading", title: "Reviewed STAT 310 Ch. 4", detail: "Conjugate Priors", when: "2026-12-03T16:20:00" },
  { id: "a4", kind: "upload", title: "Added a document", detail: "SVD_and_Low_Rank_Approximation.pdf", when: "2026-12-03T10:05:00" },
];

export const previewRecommendations: Recommendation[] = [
  {
    id: "r1", priority: "high", courseId: "stat310", conceptId: "conjugate-priors",
    title: "Revise Conjugate Priors & Posterior Updates",
    reason: "Low mastery (48%) across 11 observations, with repeated errors on Beta–Binomial updates.",
    objective: "Derive posterior parameters without looking them up", minutes: 20, action: "workspace",
  },
  {
    id: "r2", priority: "medium", courseId: "cs229", conceptId: "residual-connections",
    title: "Practice quiz: Residual Skip Connections",
    reason: "Developing mastery (64%). You missed 2 of 3 questions on Jacobian conditioning in your last quiz.",
    objective: "Score ≥ 80% on a 5-question drill", minutes: 15, action: "quiz",
  },
  {
    id: "r3", priority: "medium", courseId: "cs242", conceptId: "synchronization",
    title: "Synchronization — close the gap",
    reason: "Your recent answers indicate difficulties with this concept (52% over 5 observations, trending down).",
    objective: "Explain happens-before ordering with an example", minutes: 20, action: "workspace",
  },
  {
    id: "r4", priority: "diagnostic", courseId: "stat310", conceptId: "expectation-maximization",
    title: "Baseline check: Expectation–Maximization",
    reason: "Unknown — only 1 observation recorded. A short diagnostic will calibrate your profile.",
    objective: "Establish a baseline for this concept", minutes: 10, action: "diagnostic",
  },
];

export const previewWeeklyObjectives = [
  { id: "o1", label: "Bring STAT 310 mastery above 70%", done: false },
  { id: "o2", label: "Finish reading CS 229 Lecture 08", done: false },
  { id: "o3", label: "Take a diagnostic on Expectation–Maximization", done: false },
];

export const previewCompletedThisWeek = [
  { id: "c1", title: "Jacobian Chain Rule quiz", detail: "80% · today" },
  { id: "c2", title: "Raft Leader Election summary", detail: "CS 242 · yesterday" },
];

export const previewQuiz: Quiz = {
  id: "preview-quiz-1",
  title: "Backpropagation & Gradient Flow",
  courseCode: "CS 229",
  documentTitle: "Lecture 08",
  timeLimitSeconds: 12 * 60,
  questions: [
    {
      id: "q1", conceptId: "computational-graphs", concept: "Computational Graphs",
      prompt: "Reverse-mode automatic differentiation traverses a computational graph in which order?",
      options: [
        { id: "A", text: "In any order, since the chain rule is commutative." },
        { id: "B", text: "Forward from inputs to outputs, caching Jacobians." },
        { id: "C", text: "Reverse topological order, from the scalar loss back to the inputs." },
        { id: "D", text: "Breadth-first from the middle layer outward." },
      ],
      correctId: "C",
      explanation: "Gradients of the scalar loss are accumulated by visiting nodes in reverse topological order so each node's downstream gradient is complete before it is used.",
      source: { page: 6, section: "1. Computational Graphs" },
    },
    {
      id: "q2", conceptId: "reverse-mode-ad", concept: "Reverse-Mode AD",
      prompt: "Why is reverse mode preferred over forward mode for training neural networks?",
      options: [
        { id: "A", text: "One backward pass yields gradients for all parameters of a scalar loss." },
        { id: "B", text: "It uses no memory for intermediate activations." },
        { id: "C", text: "It avoids computing Jacobians entirely." },
        { id: "D", text: "It is numerically exact while forward mode is approximate." },
      ],
      correctId: "A",
      explanation: "With many inputs (parameters) and one scalar output (loss), reverse mode computes the full gradient in a single backward sweep.",
      source: { page: 9, section: "2. Reverse-Mode AD" },
    },
    {
      id: "q3", conceptId: "jacobian-chain-rule", concept: "Jacobian Chain Rule",
      prompt: "In a deep network, ∂L/∂h_k is expressed as a product of which quantities?",
      options: [
        { id: "A", text: "Layer weight matrices only." },
        { id: "B", text: "Local Jacobians ∂h_l/∂h_{l-1} for the layers above k." },
        { id: "C", text: "The Hessians of each layer." },
        { id: "D", text: "The learning rate and the loss." },
      ],
      correctId: "B",
      explanation: "The chain rule multiplies the loss gradient by the local Jacobian of every layer between k and the output.",
      source: { page: 12, section: "3.2 Jacobian Products & Numerical Stability" },
    },
    {
      id: "q4", conceptId: "vanishing-gradients", concept: "Vanishing Gradients",
      prompt: "In a 12-layer sigmoid network without skip connections, what primarily causes early-layer updates to vanish?",
      context: "Grounded in Lecture 08 (§3.2). Select the single most accurate explanation.",
      options: [
        { id: "A", text: "The learning-rate schedule decays exponentially before reaching early layers." },
        { id: "B", text: "Repeated multiplication of layer Jacobians whose largest singular values are below 1 shrinks the gradient norm exponentially." },
        { id: "C", text: "Forward-mode differentiation discards intermediate activations to save memory." },
        { id: "D", text: "Batch normalization zeroes negative pre-activations in the final layer." },
      ],
      correctId: "B",
      explanation: "If σ_max(J_l) < 1 for many layers, the product of Jacobians decays exponentially with depth, starving early layers of gradient signal.",
      source: { page: 12, section: "3.2 Jacobian Products & Numerical Stability" },
    },
    {
      id: "q5", conceptId: "vanishing-gradients", concept: "Vanishing Gradients",
      prompt: "A saturated sigmoid has a derivative of at most 0.25. Roughly how much does it shrink the gradient norm across 10 such layers?",
      options: [
        { id: "A", text: "By a factor of about 0.25 × 10." },
        { id: "B", text: "By a factor of about 0.25¹⁰ ≈ 10⁻⁶." },
        { id: "C", text: "It does not shrink the gradient at all." },
        { id: "D", text: "By a factor of 10." },
      ],
      correctId: "B",
      explanation: "Factors compound multiplicatively: 0.25¹⁰ ≈ 9.5 × 10⁻⁷, so early layers receive almost no gradient.",
      source: { page: 13, section: "4. Vanishing Gradients" },
    },
    {
      id: "q6", conceptId: "residual-connections", concept: "Residual Skip Connections",
      prompt: "How does a skip connection y = F(x) + x alter the block Jacobian?",
      options: [
        { id: "A", text: "It forces all singular values of F(x) to equal zero." },
        { id: "B", text: "It removes the Jacobian from the backward pass." },
        { id: "C", text: "It adds the identity: ∂y/∂x = ∂F/∂x + I, keeping gradient magnitude from collapsing." },
        { id: "D", text: "It doubles the learning rate of the block." },
      ],
      correctId: "C",
      explanation: "Because ∂y/∂x = ∂F/∂x + I, even if ∂F/∂x is small the identity term preserves gradient magnitude during backpropagation.",
      source: { page: 16, section: "5. Residual Connections" },
    },
    {
      id: "q7", conceptId: "residual-connections", concept: "Residual Skip Connections",
      prompt: "Which statement about residual networks and exploding gradients is most accurate?",
      options: [
        { id: "A", text: "Skip connections guarantee gradients can never explode." },
        { id: "B", text: "Skip connections mainly help the vanishing case; exploding gradients still need other controls such as clipping or normalization." },
        { id: "C", text: "Skip connections only matter at inference time." },
        { id: "D", text: "Skip connections replace the need for activation functions." },
      ],
      correctId: "B",
      explanation: "The identity path stabilises depth-wise propagation but does not bound the norm of F's Jacobian, so explosion remains possible.",
      source: { page: 17, section: "5. Residual Connections" },
    },
    {
      id: "q8", conceptId: "activation-functions", concept: "Activation Functions",
      prompt: "Why does ReLU alleviate vanishing gradients compared with sigmoid for positive pre-activations?",
      options: [
        { id: "A", text: "Its derivative is exactly 1 on the positive side, so it does not shrink the gradient." },
        { id: "B", text: "Its derivative is always 0.5." },
        { id: "C", text: "It normalises activations to zero mean." },
        { id: "D", text: "It makes the loss convex." },
      ],
      correctId: "A",
      explanation: "ReLU's derivative is 1 for x > 0, so the factor contributed to the Jacobian product does not decay.",
      source: { page: 15, section: "4. Vanishing Gradients" },
    },
  ],
};

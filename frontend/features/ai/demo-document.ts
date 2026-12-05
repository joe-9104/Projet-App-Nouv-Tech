import {
  DEMO_DOCUMENT_ID,
  formatCitationLabel,
  type OutlineEntry,
  type QuickActionKind,
  type WorkspaceCitation,
  type WorkspaceMessage,
  type WorkspacePassage,
} from "./workspace-types";

export interface DemoAcademicPage {
  pageNumber: number;
  runningHeader: string;
  sectionCode: string;
  heading: string;
  lead: string;
  paragraphs: string[];
  equation?: {
    label: string;
    formula: string;
    caption: string;
  };
  theorem?: {
    tag: string;
    title: string;
    statement: string;
  };
  figure?: {
    id: "dag" | "decay-curve" | "residual-block";
    label: string;
    caption: string;
  };
  keyTakeaway: string;
}

export const DEMO_DOCUMENT_META = {
  id: DEMO_DOCUMENT_ID,
  filename: "Lecture_08_Backpropagation_and_Gradient_Flow.pdf",
  courseCode: "CS 229",
  courseTitle: "Machine Learning & Neural Networks",
  title: "Lecture 08: Backpropagation & Gradient Flow",
  authors: "Prof. Claire Moreau · Dept. of Computer Science",
  semester: "Fall 2026",
  totalPages: 16,
} as const;

export const DEMO_OUTLINE: OutlineEntry[] = [
  { id: "sec-1", title: "1. Computational Graphs & Forward Evaluation", pageNumber: 1, level: 0 },
  { id: "sec-1-2", title: "1.2 Directed Acyclic Graphs & Topological Order", pageNumber: 3, level: 1 },
  { id: "sec-2", title: "2. Reverse-Mode Automatic Differentiation", pageNumber: 5, level: 0 },
  { id: "sec-2-2", title: "2.2 Vector–Jacobian Products (VJPs)", pageNumber: 7, level: 1 },
  { id: "sec-2-3", title: "2.3 Activation Caching & Memory Complexity", pageNumber: 9, level: 1 },
  { id: "sec-3", title: "3. Deep Jacobian Chain Rule", pageNumber: 10, level: 0 },
  { id: "sec-3-2", title: "3.2 Jacobian Products & Numerical Stability", pageNumber: 12, level: 1 },
  { id: "sec-3-3", title: "3.3 Singular Value Spectrum & Fig 3.4", pageNumber: 14, level: 1 },
  { id: "sec-4", title: "4. Activation Saturation: Sigmoid vs. ReLU", pageNumber: 15, level: 0 },
  { id: "sec-5", title: "5. Residual Skip Connections & Identity Paths", pageNumber: 16, level: 0 },
];

export const DEMO_PAGES: DemoAcademicPage[] = [
  {
    pageNumber: 1,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§1.0",
    heading: "1. Computational Graphs & Forward Evaluation",
    lead: "Training modern deep neural networks requires computing exact gradients of a scalar empirical risk with respect to millions of parameters in O(1) sweeps per example.",
    paragraphs: [
      "Let θ ∈ ℝ^p denote the concatenated parameter vector of a multilayer architecture and L(θ) = (1/n) ∑ ℓ(f_θ(x_i), y_i) be the differentiable training objective. Finite-difference approximations require p + 1 forward evaluations per step, rendering gradient descent intractable when p ≥ 10^6.",
      "By decomposing f_θ into elementary differentiable primitives arranged in a directed acyclic computational graph G = (V, E), reverse-mode automatic differentiation computes ∇_θ L in time proportional to a single forward pass.",
    ],
    equation: {
      label: "Eq. (1.1)",
      formula: "L(θ) = (1 / n) ∑_{i=1}^{n} ℓ(h_L(x_i; θ), y_i),    ∇_θ L ∈ ℝ^p",
      caption: "Empirical risk over n training examples with terminal representation h_L.",
    },
    keyTakeaway: "Reverse-mode AD evaluates exact analytical gradients—not numerical approximations—with cost independent of parameter dimension p.",
  },
  {
    pageNumber: 2,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§1.1",
    heading: "1.1 Elementary Primitives & Local Derivatives",
    lead: "Every node v_i ∈ V represents an intermediate tensor produced by applying a primitive operator φ_i to its parent nodes Pa(v_i).",
    paragraphs: [
      "Typical primitives include matrix–vector multiplication z = W h + b, coordinate-wise nonlinearities h = σ(z), reduction norms, and cross-entropy losses. Each primitive defines both a forward evaluation rule and an adjoint pullback operator.",
      "Because composition of smooth maps is associative at the derivative level, complex architectures require no hand-derived global gradient formulas—only verified local Jacobians for each primitive.",
    ],
    theorem: {
      tag: "Definition 1.1",
      title: "Adjoint Sensitivity (v̄)",
      statement: "For any intermediate variable v in a computational graph with scalar output L, its adjoint is defined as v̄ := ∂L / ∂v, matching the shape of v under the standard Frobenius inner product.",
    },
    keyTakeaway: "Adjoints share the exact tensor dimensions of their primal variables, simplifying implementation in array frameworks.",
  },
  {
    pageNumber: 3,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§1.2",
    heading: "1.2 Directed Acyclic Graphs & Topological Order",
    lead: "When an intermediate activation feeds multiple downstream branches, its total sensitivity sums the adjoints arriving along all outgoing edges.",
    paragraphs: [
      "Let v_1, v_2, …, v_m be a valid topological ordering of G such that v_m = L. Forward evaluation visits nodes from i = 1 to m. Conversely, the backward pass visits nodes in strict reverse topological order from i = m down to 1.",
      "Visiting nodes in reverse topological order guarantees that when node v_i is processed, every consumer u ∈ Ch(v_i) has already accumulated its complete adjoint ū = ∂L / ∂u.",
    ],
    figure: {
      id: "dag",
      label: "Fig 1.2 · Branched Computational Graph & Adjoint Accumulation",
      caption: "Forward values flow left-to-right; reverse adjoints v̄ accumulate right-to-left across fan-out edges.",
    },
    keyTakeaway: "Fan-out in the forward graph corresponds to summation of incoming adjoints in the backward graph.",
  },
  {
    pageNumber: 4,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§1.3",
    heading: "1.3 Multivariate Fan-Out Rule",
    lead: "Formalizing multi-path dependencies prevents subtle bugs when weights are shared across time steps or spatial locations.",
    paragraphs: [
      "Suppose parameter matrix W is reused across T positions (as in recurrent networks or convolutional kernels). Treating each usage as a virtual copy u^{(t)} = W with identity Jacobian yields ∂L / ∂W = ∑_{t=1}^T ∂L / ∂u^{(t)}.",
      "Weight tying therefore introduces no special-case calculus: the reverse sweep naturally accumulates parameter gradients into a zero-initialized buffer.",
    ],
    equation: {
      label: "Eq. (1.4)",
      formula: "v̄_i = ∂L / ∂v_i = ∑_{u ∈ Ch(v_i)} (∂u / ∂v_i)^⊤ ū",
      caption: "Total derivative accumulation across all direct child nodes u ∈ Ch(v_i).",
    },
    keyTakeaway: "Shared parameters accumulate gradients additively across every point of reuse.",
  },
  {
    pageNumber: 5,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§2.0",
    heading: "2. Reverse-Mode Automatic Differentiation",
    lead: "Comparing forward-mode tangent propagation against reverse-mode adjoint propagation explains why backpropagation dominates deep learning.",
    paragraphs: [
      "For a function F : ℝ^n → ℝ^m, forward-mode AD propagates directional derivatives J_F · e_j in O(1) forward cost per input column j, requiring n passes to assemble the full Jacobian. Reverse-mode AD propagates row vectors e_k^⊤ · J_F, requiring m passes.",
      "In supervised learning, n = p (millions of weights) while m = 1 (scalar loss L). Hence reverse-mode computes all p partial derivatives in a single backward pass.",
    ],
    theorem: {
      tag: "Theorem 2.1",
      title: "Baur–Strassen Cheap Gradient Principle",
      statement: "For any rational or smooth composition computing a scalar L(θ), the arithmetic work of evaluating both L(θ) and ∇_θ L(θ) via reverse-mode AD is at most a small constant factor (≤ 5×) of evaluating L(θ) alone.",
    },
    keyTakeaway: "Forward mode scales with input dimension n; reverse mode scales with output dimension m = 1.",
  },
  {
    pageNumber: 6,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§2.1",
    heading: "2.1 Reverse Sweep Algorithm",
    lead: "Initializing L̄ = 1 seeds the backward recursion at the scalar loss output.",
    paragraphs: [
      "At step i = m, set v̄_m = 1. For i = m − 1 down to 1, gather v̄_i = ∑_{u ∈ Ch(v_i)} J_{u, v_i}^⊤ ū using the primal activations saved during the forward sweep.",
      "Importantly, the full dense Jacobian matrix J_{u, v_i} is never materialized in memory; instead each primitive implements its linear transpose action directly.",
    ],
    equation: {
      label: "Eq. (2.2)",
      formula: "L̄ = 1,    z̄_l = h̄_l ⊙ σ′(z_l),    W̄_l = z̄_l h_{l-1}^⊤,    h̄_{l-1} = W_l^⊤ z̄_l",
      caption: "Canonical backpropagation equations for dense affine-activation layer h_l = σ(W_l h_{l-1} + b_l).",
    },
    keyTakeaway: "Parameter gradients W̄_l are outer products of the upstream pre-activation adjoint z̄_l and incoming activation h_{l-1}.",
  },
  {
    pageNumber: 7,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§2.2",
    heading: "2.2 Vector–Jacobian Products (VJPs)",
    lead: "Matrix-free VJP operators keep per-layer backward complexity identical to forward matrix multiplication.",
    paragraphs: [
      "Consider an elementwise activation h = σ(z) with z ∈ ℝ^d. Its Jacobian ∂h / ∂z = diag(σ′(z)) contains d^2 entries, yet multiplying any vector v^⊤ diag(σ′(z)) = v ⊙ σ′(z) takes O(d) time and O(d) memory.",
      "Similarly, for a linear layer z = W h with W ∈ ℝ^{d_out × d_in}, computing h̄ = W^⊤ z̄ costs O(d_out · d_in) floating-point operations—matching the forward multiply W h.",
    ],
    equation: {
      label: "Eq. (2.5)",
      formula: "VJP_f(x, u) := (∂f(x) / ∂x)^⊤ u",
      caption: "Adjoint pullback operator evaluated at primal point x and cotangent vector u.",
    },
    keyTakeaway: "Backpropagation chains O(d) and O(d^2) VJP operators without ever constructing dense d × d diagonal matrices.",
  },
  {
    pageNumber: 8,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§2.2",
    heading: "2.2 Softmax & Cross-Entropy Fusion",
    lead: "Analytically fusing terminal loss primitives improves both numerical conditioning and arithmetic efficiency.",
    paragraphs: [
      "Evaluating p = softmax(z) followed by ℓ = −y^⊤ log p separately risks catastrophic underflow when z has large negative logits. Using the log-sum-exp shift z̃ = z − max_j z_j stabilizes forward evaluation.",
      "Remarkably, the combined VJP with respect to logits z collapses to the clean residual z̄ = p − y, avoiding division by tiny probabilities.",
    ],
    equation: {
      label: "Eq. (2.7)",
      formula: "∂ / ∂z [ −∑_c y_c log softmax(z)_c ] = softmax(z) − y",
      caption: "Exact logit gradient for one-hot or soft target distribution y.",
    },
    keyTakeaway: "Fused cross-entropy gradients remain bounded in [−1, 1] even when class probabilities saturate near 0 or 1.",
  },
  {
    pageNumber: 9,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§2.3",
    heading: "2.3 Activation Caching & Memory Complexity",
    lead: "While reverse-mode AD is compute-optimal, its O(L) activation memory footprint is often the primary bottleneck on GPUs.",
    paragraphs: [
      "Because local derivatives σ′(z_l) and outer products z̄_l h_{l-1}^⊤ depend on primal states z_l and h_{l-1}, standard backpropagation retains intermediate activations for all L layers simultaneously until the backward pass consumes them.",
      "Gradient checkpointing trades roughly 33% extra forward compute to reduce activation memory from O(L) to O(√L) by caching only segment boundaries and recomputing interior layers on demand.",
    ],
    theorem: {
      tag: "Proposition 2.4",
      title: "Sublinear Memory Checkpointing",
      statement: "Partitioning an L-layer sequential network into k = ⌈√L⌉ segments stores at most √L segment inputs plus √L intra-segment activations, achieving O(√L) peak memory with one extra forward evaluation per layer.",
    },
    keyTakeaway: "Training batch size is usually constrained by cached forward activations rather than model parameter storage.",
  },
  {
    pageNumber: 10,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§3.0",
    heading: "3. Deep Jacobian Chain Rule",
    lead: "Unrolling backpropagation across depth reveals how layer-to-layer state transitions govern optimization dynamics.",
    paragraphs: [
      "Consider an L-layer network with hidden states h_0 = x and h_l = f_l(h_{l-1}; θ_l) for l = 1, …, L. Let J_l := ∂h_l / ∂h_{l-1} ∈ ℝ^{d_l × d_{l-1}} denote the local state-to-state Jacobian at layer l.",
      "To update parameters θ_k in an early layer k ≪ L, the terminal sensitivity ∂L / ∂h_L must traverse L − k sequential linear maps before multiplying ∂f_k / ∂θ_k.",
    ],
    equation: {
      label: "Eq. (3.1)",
      formula: "∂L / ∂θ_k = (∂f_k / ∂θ_k)^⊤ · ( ∏_{l=k+1}^{L} J_l^⊤ ) · (∂L / ∂h_L)",
      caption: "Exact parameter gradient at layer k factored into local parameter sensitivity and upstream Jacobian product.",
    },
    keyTakeaway: "Every early-layer parameter update passes through the product of L − k upstream state Jacobians.",
  },
  {
    pageNumber: 11,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§3.1",
    heading: "3.1 Submultiplicative Norm Bounds",
    lead: "Operator norms provide a sharp quantitative lens on how signal amplitude evolves over many composed layers.",
    paragraphs: [
      "Recall that the spectral norm ‖A‖_2 of a matrix A equals its largest singular value σ_max(A) = sup_{‖v‖_2=1} ‖A v‖_2. By submultiplicativity of induced operator norms, ‖A B‖_2 ≤ ‖A‖_2 ‖B‖_2.",
      "Applying this inequality repeatedly across layers l = k + 1, …, L bounds the backpropagated hidden gradient norm in terms of individual layer singular values.",
    ],
    equation: {
      label: "Eq. (3.3)",
      formula: "‖∂L / ∂h_k‖_2 ≤ ‖∂L / ∂h_L‖_2 · ∏_{l=k+1}^{L} σ_max(J_l)",
      caption: "Upper bound on layer-k gradient norm governed by the product of maximum singular values.",
    },
    keyTakeaway: "If every layer contracts by at most γ < 1, gradient norms decay at least as fast as γ^{L−k}.",
  },
  {
    pageNumber: 12,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§3.2",
    heading: "3.2 Jacobian Products & Numerical Stability",
    lead: "Consider a deep feedforward network composed of L layers, where each hidden state satisfies h_l = f_l(W_l h_{l-1}). During reverse-mode automatic differentiation, the gradient of the scalar loss with respect to layer k propagates backward through a product of local Jacobian matrices.",
    paragraphs: [
      "When the largest singular value of each layer Jacobian σ_max(J_l) < 1 across many layers, the norm of the backpropagated gradient decays exponentially with depth—causing early-layer parameters to stall during stochastic gradient descent.",
      "Conversely, if σ_max(J_l) > 1 consistently along active directions, gradient norms grow exponentially with L − k, producing unstable parameter updates, NaN overflows, and oscillatory loss spikes (exploding gradients).",
    ],
    equation: {
      label: "Eq. (3.4)",
      formula: "∂L / ∂h_k = (∂L / ∂h_L) · ∏_{l=k+1}^{L} (∂h_l / ∂h_{l-1}),    J_l = diag(σ′(z_l)) W_l",
      caption: "Reverse-mode Jacobian product across depth L − k and decomposition of each dense layer Jacobian.",
    },
    theorem: {
      tag: "Stability Criterion (§3.2)",
      title: "Dynamical Isometry Condition",
      statement: "Well-conditioned signal propagation requires the singular value distribution of each J_l to concentrate near 1 at initialization, so neither exponential contraction (σ_max < 1) nor exponential amplification (σ_max > 1) dominates.",
    },
    keyTakeaway: "Exponential depth scaling—γ^{L−k}—turns even mild per-layer mis-scaling (e.g. γ = 0.25 or γ = 1.8) into catastrophic vanishing or explosion over 12+ layers.",
  },
  {
    pageNumber: 13,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§3.2",
    heading: "3.2 Variance-Preserving Initialization (Xavier & He)",
    lead: "Choosing weight variance inversely proportional to layer width prevents immediate variance collapse or blow-up at step 0.",
    paragraphs: [
      "For linear or symmetric tanh activations around the origin, Glorot & Bengio (Xavier) set Var(W_{ij}) = 2 / (d_{in} + d_{out}) to balance forward activation variance and backward adjoint variance.",
      "For ReLU networks, half of the pre-activations are zeroed out on expectation, halving signal energy per layer unless we double weight variance to Var(W_{ij}) = 2 / d_{in} (He / Kaiming initialization).",
    ],
    equation: {
      label: "Eq. (3.6)",
      formula: "W_{ij} ∼ N(0, 2 / d_{in})   (He / ReLU),      W_{ij} ∼ N(0, 2 / (d_{in} + d_{out}))   (Xavier)",
      caption: "Variance-preserving random weight initializations for ReLU and symmetric smooth activations.",
    },
    keyTakeaway: "Proper initialization aligns E[‖h_l‖^2] ≈ E[‖h_{l-1}‖^2] at step 0, but cannot alone prevent saturation later in training.",
  },
  {
    pageNumber: 14,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§3.3",
    heading: "3.3 Singular Value Spectrum & Empirical Decay (Fig 3.4)",
    lead: "Measuring ‖∂L / ∂h_k‖_2 across a 16-layer network illustrates the stark gap between saturated sigmoid layers, ReLU layers, and residual blocks.",
    paragraphs: [
      "Because the logistic sigmoid σ(z) = 1/(1 + e^{−z}) achieves its maximum derivative σ′(0) = 0.25, a unit-norm weight matrix ‖W_l‖_2 ≈ 1 yields σ_max(J_l) ≤ 0.25. Across 10 layers, gradient magnitude shrinks by at least 0.25^{10} ≈ 9.5 × 10^{−7}.",
      "Figure 3.4 plots the empirical log-gradient norm log_{10} ‖∂L / ∂h_k‖_2 from output layer L = 16 back to input layer k = 1. Sigmoid networks lose six orders of magnitude before reaching early feature extractors, whereas residual networks maintain O(1) gradient flow.",
    ],
    figure: {
      id: "decay-curve",
      label: "Fig 3.4 · Backpropagated Gradient Norm Across Depth (L = 16)",
      caption: "Log-scale gradient norm ‖∂L / ∂h_k‖_2 from layer 16 to layer 1 comparing Sigmoid (0.25^d decay), ReLU + He init, and Pre-LN Residual blocks.",
    },
    keyTakeaway: "In a 16-layer sigmoid MLP, early layers update roughly 10^6 times slower than the output head under a uniform learning rate.",
  },
  {
    pageNumber: 15,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§4.0",
    heading: "4. Activation Saturation: Sigmoid vs. ReLU & GELU",
    lead: "Non-saturating positive-orthant derivatives eliminate the 0.25 multiplicative ceiling on diagonal activation Jacobians.",
    paragraphs: [
      "For ReLU(z) = max(0, z), the derivative is 1 whenever z > 0 and 0 when z < 0. On the active subspace of positive pre-activations, diag(σ′(z_l)) acts as an orthogonal projection with unit singular values rather than a strict contraction.",
      "However, if an aggressive learning rate pushes a neuron's bias negative so z_i < 0 across the entire training dataset, its local derivative stays identically zero—the 'dying ReLU' phenomenon. Smooth variants such as GELU and SiLU preserve small negative gradients while retaining unit asymptotic slope.",
    ],
    equation: {
      label: "Eq. (4.1)",
      formula: "σ_sigmoid′(z) ∈ (0, 0.25],      ReLU′(z) = 𝟙[z > 0] ∈ {0, 1},      GELU(z) = z Φ(z)",
      caption: "Comparison of local derivative ranges across standard neural activation functions.",
    },
    keyTakeaway: "ReLU prevents exponential contraction on active coordinates, trading tail saturation for sparse hard gating.",
  },
  {
    pageNumber: 16,
    runningHeader: "CS 229 · LECTURE 08",
    sectionCode: "§5.0",
    heading: "5. Residual Skip Connections & Identity Paths",
    lead: "Reformulating each block as h_l = h_{l-1} + F_l(h_{l-1}; θ_l) fundamentally alters the algebraic structure of the backward Jacobian.",
    paragraphs: [
      "Differentiating a residual block yields ∂h_l / ∂h_{l-1} = I + ∂F_l / ∂h_{l-1}. Unrolling from layer L back to layer k expands into an identity highway plus additive cross-terms, guaranteeing that ∂L / ∂h_L reaches ∂L / ∂h_k unimpeded even if ∂F_l / ∂h_{l-1} ≈ 0.",
      "Note an essential nuance: skip connections resolve vanishing gradients by shifting singular values around 1 + ∂F_l/∂h_{l-1}, but they do not prevent exploding gradients on their own—layer normalization, Pre-LN placement, or gradient clipping (‖g‖_2 ≤ τ) remain necessary at large depth.",
    ],
    equation: {
      label: "Eq. (5.1)",
      formula: "h_l = h_{l-1} + F_l(h_{l-1}),    ∂L / ∂h_k = (∂L / ∂h_L) · ∏_{l=k+1}^{L} (I + ∂F_l / ∂h_{l-1})",
      caption: "Residual block forward map and identity-shifted backward Jacobian product.",
    },
    figure: {
      id: "residual-block",
      label: "Fig 5.1 · Residual Block Identity Gradient Highway",
      caption: "Upstream adjoint h̄_l splits into an unattenuated identity branch I and a learned residual branch (∂F_l / ∂h_{l-1})^⊤.",
    },
    keyTakeaway: "Adding +I to every block Jacobian creates a direct additive path from the loss to every layer regardless of depth.",
  },
];

function pageToCitation(page: DemoAcademicPage, overrideLabel?: string): WorkspaceCitation {
  const sectionTitle = `${page.sectionCode} ${page.heading.replace(/^\d+(\.\d+)?\s*/, "")}`;
  return {
    id: `demo-cite-p${page.pageNumber}`,
    label: overrideLabel ?? formatCitationLabel({ page_start: page.pageNumber, page_end: page.pageNumber, section_title: page.sectionCode }),
    pageStart: page.pageNumber,
    pageEnd: page.pageNumber,
    sectionTitle,
    snippet: page.paragraphs[0] ?? page.lead,
    chunkId: `demo-chunk-${page.pageNumber}`,
  };
}

function pageToPassage(page: DemoAcademicPage, score: number): WorkspacePassage {
  return {
    chunkId: `demo-chunk-${page.pageNumber}`,
    text: `${page.lead} ${page.paragraphs[0] ?? ""}`,
    relevanceScore: score,
    source: {
      page_start: page.pageNumber,
      page_end: page.pageNumber,
      section_title: `${page.sectionCode} · ${page.heading.replace(/^\d+(\.\d+)?\s*/, "")}`,
      block_ids: [`blk_${page.pageNumber}_0`],
    },
    visualAssets: [],
  };
}

export const INITIAL_DEMO_MESSAGES: WorkspaceMessage[] = [
  {
    id: "demo-seed-user",
    role: "user",
    createdAt: new Date(Date.now() - 1000 * 60 * 6).toISOString(),
    content: "Why do singular values below 1 in the layer Jacobian cause early layers to stop learning?",
    scopedPage: null,
  },
  {
    id: "demo-seed-assistant",
    role: "assistant",
    mode: "demo",
    createdAt: new Date(Date.now() - 1000 * 60 * 6 + 1500).toISOString(),
    content: [
      "During reverse-mode differentiation, the sensitivity of the loss with respect to hidden layer `h_k` is computed by multiplying local Jacobians backward from the output layer `L` down to `k`:",
      "`∂L / ∂h_k = (∂L / ∂h_L) · ∏_{l=k+1}^{L} J_l`",
      "• **Exponential contraction (`σ_max(J_l) < 1`)**: By submultiplicativity of the spectral norm, `‖∂L / ∂h_k‖_2 ≤ ‖∂L / ∂h_L‖_2 · ∏ σ_max(J_l)`. In a logistic sigmoid layer where `σ′(z) ≤ 0.25`, even well-scaled weights give `σ_max(J_l) ≤ 0.25`, shrinking the gradient norm across 10 layers by `0.25^10 ≈ 9.5 × 10^-7`.",
      "• **Stalled early parameters**: Because parameter updates use `W̄_k = z̄_k h_{k-1}^⊤`, near-zero upstream adjoints `z̄_k` starve early feature-extractor layers under SGD while output layers continue updating normally.",
    ].join("\n\n"),
    passages: [
      pageToPassage(DEMO_PAGES[11], 0.96),
      pageToPassage(DEMO_PAGES[13], 0.91),
    ],
    citations: [
      pageToCitation(DEMO_PAGES[11], "Source: §3.2 · Page 12"),
      pageToCitation(DEMO_PAGES[13], "Source: Fig 3.4 · Page 14"),
    ],
    followUps: [
      "How do residual skip connections fix σ_max(J_l)?",
      "Compare ReLU vs. Sigmoid gradient norms on Page 15",
      "Why does reverse-mode AD only need one backward pass?",
    ],
  },
];

/** Scores demo pages against a student prompt to return genuinely relevant citations & passages. */
export function generateDemoResponse(input: {
  prompt: string;
  actionKind?: QuickActionKind;
  scopedPage?: number | null;
  quotedPassage?: { text: string; pageNumber: number } | null;
}): Omit<WorkspaceMessage, "id" | "createdAt" | "role"> {
  const q = input.prompt.toLowerCase();
  const focusPageNum = input.quotedPassage?.pageNumber ?? input.scopedPage ?? null;

  const tokens = q
    .replace(/[^a-z0-9_]+/g, " ")
    .split(" ")
    .filter((w) => w.length >= 3);

  const scored = DEMO_PAGES.map((page) => {
    const haystack = `${page.sectionCode} ${page.heading} ${page.lead} ${page.paragraphs.join(" ")} ${page.equation?.formula ?? ""} ${page.keyTakeaway}`.toLowerCase();
    let score = 0.25;
    for (const t of tokens) {
      if (haystack.includes(t)) score += 0.14;
      if (page.heading.toLowerCase().includes(t)) score += 0.18;
    }
    if (focusPageNum === page.pageNumber) score += 0.55;
    if (q.includes("residual") || q.includes("skip") || q.includes("identity")) {
      if (page.pageNumber === 16) score += 0.65;
      if (page.pageNumber === 14) score += 0.25;
    }
    if (q.includes("relu") || q.includes("sigmoid") || q.includes("gelu") || q.includes("activation")) {
      if (page.pageNumber === 15) score += 0.6;
      if (page.pageNumber === 14) score += 0.35;
    }
    if (q.includes("memory") || q.includes("checkpoint")) {
      if (page.pageNumber === 9) score += 0.7;
    }
    if (q.includes("vjp") || q.includes("reverse") || q.includes("forward") || q.includes("baur")) {
      if (page.pageNumber === 5 || page.pageNumber === 7) score += 0.55;
    }
    if (q.includes("xavier") || q.includes("kaiming") || q.includes("init")) {
      if (page.pageNumber === 13) score += 0.7;
    }
    return { page, score: Math.min(0.98, Number(score.toFixed(2))) };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const primary = scored[0]?.page ?? DEMO_PAGES[11];
  const secondary = scored[1]?.page ?? DEMO_PAGES[13];

  let body: string;
  if (input.actionKind === "summarize") {
    body = [
      `**Summary of ${primary.sectionCode} · ${primary.heading.replace(/^\d+(\.\d+)?\s*/, "")} (Page ${primary.pageNumber})**`,
      `• **Core thesis**: ${primary.lead}`,
      `• **Mechanism**: ${primary.paragraphs[0]}`,
      primary.equation ? `• **Governing relation (${primary.equation.label})**: \`${primary.equation.formula}\`` : `• **Implication**: ${primary.paragraphs[1] ?? primary.keyTakeaway}`,
      `• **Key takeaway**: ${primary.keyTakeaway}`,
    ].join("\n\n");
  } else if (input.actionKind === "simplify") {
    body = [
      `**Intuitive walkthrough (${primary.sectionCode}, Page ${primary.pageNumber})**`,
      input.quotedPassage
        ? `Looking directly at your selected passage: *"${input.quotedPassage.text.slice(0, 140)}${input.quotedPassage.text.length > 140 ? "…" : ""}"*`
        : `Think of an L-layer network as a chain of amplifiers passing a feedback signal from the final error back to the earliest layers.`,
      `• Each layer multiplies the error signal by its local sensitivity \`J_l\`. If each stage shrinks the signal (` +
        "`< 1`" +
        `), early layers barely hear the error; if each stage boosts it (` +
        "`> 1`" +
        `), the signal blows up.`,
      `• **Bottom line**: ${primary.keyTakeaway}`,
    ].join("\n\n");
  } else if (input.actionKind === "notes") {
    body = [
      `**Structured Study Notes — ${primary.heading}**`,
      `• **1. Formal Setup**: ${primary.lead}`,
      primary.equation ? `• **2. Equation to Memorize (${primary.equation.label})**: \`${primary.equation.formula}\` — ${primary.equation.caption}` : `• **2. Analytical Detail**: ${primary.paragraphs[0]}`,
      `• **3. Exam Pitfall / Nuance**: ${primary.paragraphs[1] ?? secondary.keyTakeaway}`,
      `• **4. One-Line Synthesis**: ${primary.keyTakeaway}`,
    ].join("\n\n");
  } else if (q.includes("residual") || q.includes("skip")) {
    body = [
      "Residual blocks reparameterize each layer transition as `h_l = h_{l-1} + F_l(h_{l-1}; θ_l)`, which shifts the block Jacobian by the identity matrix:",
      "`∂h_l / ∂h_{l-1} = I + ∂F_l / ∂h_{l-1}`",
      "• **Unattenuated gradient highway**: Unrolling the product `∏ (I + ∂F_l / ∂h_{l-1})` guarantees a direct `+I` additive term from `∂L / ∂h_L` all the way to `∂L / ∂h_k`, even when individual residual branches `∂F_l / ∂h_{l-1}` shrink toward zero.",
      "• **Important exam nuance (Page 16)**: Skip connections cure vanishing gradients, *not* exploding gradients—if `‖∂F_l / ∂h_{l-1}‖_2` is large, norms still grow unless paired with LayerNorm or gradient clipping.",
    ].join("\n\n");
  } else {
    body = [
      input.quotedPassage
        ? `Focusing on the passage from **Page ${input.quotedPassage.pageNumber}** (*"${input.quotedPassage.text.slice(0, 120)}${input.quotedPassage.text.length > 120 ? "…" : ""}"*):`
        : `Grounded in **${primary.sectionCode} (${primary.heading.replace(/^\d+(\.\d+)?\s*/, "")})**:`,
      primary.paragraphs[0],
      primary.equation
        ? `Key relation (${primary.equation.label}): \`${primary.equation.formula}\``
        : primary.paragraphs[1] ?? "",
      `• **Synthesis**: ${primary.keyTakeaway}`,
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  const citations: WorkspaceCitation[] = [
    pageToCitation(
      primary,
      primary.figure && primary.pageNumber === 14
        ? "Source: Fig 3.4 · Page 14"
        : `Source: ${primary.sectionCode} · Page ${primary.pageNumber}`,
    ),
    ...(secondary && secondary.pageNumber !== primary.pageNumber
      ? [
          pageToCitation(
            secondary,
            secondary.figure && secondary.pageNumber === 14
              ? "Source: Fig 3.4 · Page 14"
              : `Source: ${secondary.sectionCode} · Page ${secondary.pageNumber}`,
          ),
        ]
      : []),
  ];

  const nextPage = DEMO_PAGES[Math.min(DEMO_PAGES.length - 1, primary.pageNumber)];
  const followUps = [
    `Summarize Page ${nextPage.pageNumber} (${nextPage.sectionCode}) in 3 key points`,
    primary.pageNumber !== 16
      ? "How do residual skip connections modify the Jacobian product?"
      : "Why does gradient checkpointing reduce memory to O(√L)?",
    "Create exam-ready study notes for this section",
  ];

  return {
    content: body,
    mode: "demo",
    passages: scored.slice(0, 2).map((s) => pageToPassage(s.page, s.score)),
    citations,
    followUps,
  };
}

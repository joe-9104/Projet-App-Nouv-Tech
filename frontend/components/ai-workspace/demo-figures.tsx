"use client";

export function DemoAcademicFigure({ id }: { id: "dag" | "decay-curve" | "residual-block" }) {
  if (id === "dag") {
    return (
      <svg viewBox="0 0 560 156" className="h-auto w-full" role="img" aria-label="Branched computational graph showing forward values and reverse adjoint accumulation">
        <defs>
          <marker id="arrow-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#191a1d" />
          </marker>
          <marker id="arrow-gold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#d9a441" />
          </marker>
        </defs>
        {/* Forward edges */}
        <path d="M 96 76 L 178 76" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#arrow-ink)" />
        <path d="M 244 68 L 326 42" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#arrow-ink)" />
        <path d="M 244 84 L 326 110" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#arrow-ink)" />
        <path d="M 396 42 L 468 68" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#arrow-ink)" />
        <path d="M 396 110 L 468 84" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#arrow-ink)" />
        {/* Reverse adjoint dashed paths */}
        <path d="M 326 52 L 246 76" stroke="#d9a441" strokeWidth="1.4" strokeDasharray="4 3" markerEnd="url(#arrow-gold)" />
        <path d="M 326 100 L 246 78" stroke="#d9a441" strokeWidth="1.4" strokeDasharray="4 3" markerEnd="url(#arrow-gold)" />
        {/* Nodes */}
        <g fontFamily="var(--font-mono)" fontSize="12" textAnchor="middle">
          <rect x="28" y="58" width="66" height="36" rx="8" fill="#ffffff" stroke="#d8d8d4" />
          <text x="61" y="80" fill="#191a1d" fontWeight="600">x, W</text>

          <rect x="180" y="58" width="64" height="36" rx="8" fill="#fff8e6" stroke="#eed58f" strokeWidth="1.4" />
          <text x="212" y="80" fill="#191a1d" fontWeight="600">v_i</text>

          <rect x="330" y="22" width="66" height="34" rx="8" fill="#ffffff" stroke="#d8d8d4" />
          <text x="363" y="43" fill="#191a1d">u_1</text>

          <rect x="330" y="96" width="66" height="34" rx="8" fill="#ffffff" stroke="#d8d8d4" />
          <text x="363" y="117" fill="#191a1d">u_2</text>

          <rect x="470" y="58" width="62" height="36" rx="8" fill="#111214" />
          <text x="501" y="80" fill="#f5b91b" fontWeight="600">L(θ)</text>
        </g>
        <text x="212" y="128" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10.5" fill="#7a5a10">
          v̄_i = J_1⊤ ū_1 + J_2⊤ ū_2
        </text>
      </svg>
    );
  }

  if (id === "decay-curve") {
    return (
      <svg viewBox="0 0 560 190" className="h-auto w-full" role="img" aria-label="Log-scale gradient norm across 16 layers comparing Residual, ReLU, and Sigmoid">
        {/* Axes */}
        <line x1="64" y1="22" x2="64" y2="152" stroke="#d8d8d4" strokeWidth="1.2" />
        <line x1="64" y1="152" x2="528" y2="152" stroke="#d8d8d4" strokeWidth="1.2" />
        {/* Horizontal gridlines */}
        {[34, 72, 110, 148].map((y, idx) => (
          <g key={y}>
            <line x1="64" y1={y} x2="528" y2={y} stroke="#eeeeec" strokeDasharray="3 3" />
            <text x="56" y={y + 3.5} textAnchor="end" fontFamily="var(--font-mono)" fontSize="10" fill="#8e9199">
              {["10⁰", "10⁻²", "10⁻⁴", "10⁻⁶"][idx]}
            </text>
          </g>
        ))}
        {/* Residual Pre-LN curve (flat near 10^0) */}
        <path
          d="M 76 38 C 180 39, 320 42, 514 45"
          fill="none"
          stroke="#27866b"
          strokeWidth="2.2"
        />
        {/* ReLU + He init curve (gentle drift) */}
        <path
          d="M 76 42 C 180 48, 340 62, 514 78"
          fill="none"
          stroke="#d9a441"
          strokeWidth="2.2"
        />
        {/* Sigmoid curve (steep exponential decay) */}
        <path
          d="M 76 44 C 190 76, 330 116, 514 146"
          fill="none"
          stroke="#c96b61"
          strokeWidth="2.2"
          strokeDasharray="6 3"
        />
        {/* Legend */}
        <g fontFamily="var(--font-sans)" fontSize="10.5">
          <rect x="330" y="20" width="192" height="58" rx="6" fill="#ffffff" stroke="#e5e5e2" />
          <line x1="342" y1="35" x2="362" y2="35" stroke="#27866b" strokeWidth="2.2" />
          <text x="369" y="39" fill="#191a1d">Pre-LN Residual (O(1))</text>
          <line x1="342" y1="51" x2="362" y2="51" stroke="#d9a441" strokeWidth="2.2" />
          <text x="369" y="55" fill="#191a1d">ReLU + He init</text>
          <line x1="342" y1="67" x2="362" y2="67" stroke="#c96b61" strokeWidth="2.2" strokeDasharray="5 2.5" />
          <text x="369" y="71" fill="#a4574f">Sigmoid (≤ 0.25^d)</text>
        </g>
        {/* X-axis labels */}
        <text x="76" y="168" fontFamily="var(--font-mono)" fontSize="10" fill="#6a6e77">Layer 16 (output)</text>
        <text x="296" y="168" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="10" fill="#6a6e77">Layer 8</text>
        <text x="514" y="168" textAnchor="end" fontFamily="var(--font-mono)" fontSize="10" fill="#6a6e77">Layer 1 (input)</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 560 144" className="h-auto w-full" role="img" aria-label="Residual skip connection showing identity gradient highway">
      <defs>
        <marker id="res-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#191a1d" />
        </marker>
        <marker id="res-gold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#d9a441" />
        </marker>
      </defs>
      {/* Main forward trunk */}
      <path d="M 96 86 L 164 86" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#res-ink)" />
      <path d="M 332 86 L 404 86" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#res-ink)" />
      <path d="M 436 86 L 474 86" stroke="#191a1d" strokeWidth="1.5" markerEnd="url(#res-ink)" />
      {/* Identity skip highway */}
      <path d="M 130 86 L 130 34 L 420 34 L 420 68" fill="none" stroke="#d9a441" strokeWidth="2.2" markerEnd="url(#res-gold)" />
      <text x="275" y="25" textAnchor="middle" fontFamily="var(--font-mono)" fontSize="11" fill="#7a5a10" fontWeight="600">
        Identity path (+I) · unattenuated gradient highway
      </text>
      {/* Nodes */}
      <g fontFamily="var(--font-mono)" fontSize="12" textAnchor="middle">
        <rect x="24" y="68" width="72" height="36" rx="8" fill="#ffffff" stroke="#d8d8d4" />
        <text x="60" y="90" fill="#191a1d">h_{"{l-1}"}</text>

        <rect x="168" y="66" width="164" height="40" rx="8" fill="#f7f7f5" stroke="#d8d8d4" />
        <text x="250" y="90" fill="#191a1d">F_l(h_{"{l-1}"}; θ_l)</text>

        <circle cx="420" cy="86" r="15" fill="#fff8e6" stroke="#eed58f" strokeWidth="1.5" />
        <text x="420" y="91" fill="#191a1d" fontWeight="700" fontSize="15">+</text>

        <rect x="478" y="68" width="60" height="36" rx="8" fill="#111214" />
        <text x="508" y="90" fill="#f5b91b" fontWeight="600">h_l</text>
      </g>
    </svg>
  );
}

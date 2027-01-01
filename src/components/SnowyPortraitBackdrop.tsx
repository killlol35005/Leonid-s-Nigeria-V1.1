import React from 'react';

interface SnowyPortraitBackdropProps {
  className?: string;
}

/** Crisp cartoon snowy mountain & snow-laden pine tree backdrop built 100% in SVG. */
export const SnowyPortraitBackdrop: React.FC<SnowyPortraitBackdropProps> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 360 390"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="gzSnowSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E9BFF" />
          <stop offset="48%" stopColor="#72CEFF" />
          <stop offset="100%" stopColor="#D6F1FF" />
        </linearGradient>
        <linearGradient id="gzMtnBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#75B8F5" />
          <stop offset="100%" stopColor="#4A8EDB" />
        </linearGradient>
        <linearGradient id="gzMtnMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#94CCFA" />
          <stop offset="100%" stopColor="#5DA2EA" />
        </linearGradient>
        <linearGradient id="gzSnowGround" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#EDF8FF" />
          <stop offset="100%" stopColor="#C9E6FF" />
        </linearGradient>
        <linearGradient id="gzPineDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0D9488" />
          <stop offset="100%" stopColor="#065F5B" />
        </linearGradient>
        <linearGradient id="gzPineBright" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#0A756E" />
        </linearGradient>
      </defs>

      {/* Vibrant cartoon sky */}
      <rect width="360" height="390" fill="url(#gzSnowSky)" />

      {/* Fluffy cartoon clouds */}
      <g fill="#E5F7FF" opacity="0.92">
        <path d="M-6 58 Q18 28 52 46 Q82 32 108 58 Q128 60 122 80 Q60 90 -6 82 Z" />
        <path d="M236 62 Q262 32 296 48 Q322 36 346 58 Q368 58 364 80 Q296 86 236 78 Z" />
        <path d="M132 108 Q154 88 182 100 Q204 92 222 110 Q176 118 132 114 Z" opacity="0.72" />
      </g>

      {/* Distant snow-capped peaks */}
      <g>
        <path d="M-20 260 L54 114 L132 260 Z" fill="url(#gzMtnBack)" />
        <path d="M54 114 L18 184 L40 170 L54 190 L69 169 L88 182 Z" fill="#FFFFFF" />

        <path d="M88 264 L170 132 L254 264 Z" fill="url(#gzMtnMid)" />
        <path d="M170 132 L134 188 L156 176 L170 194 L186 175 L206 188 Z" fill="#FFFFFF" />

        <path d="M196 262 L274 126 L360 262 Z" fill="url(#gzMtnBack)" />
        <path d="M274 126 L236 188 L260 176 L274 194 L290 175 L312 186 Z" fill="#FFFFFF" />

        <path d="M286 262 L348 156 L392 262 Z" fill="url(#gzMtnMid)" />
        <path d="M348 156 L326 196 L342 188 L352 200 L368 189 Z" fill="#FFFFFF" />
      </g>

      {/* Far background tiny pines */}
      <g opacity="0.88">
        {[
          { x: 112, y: 230, s: 0.42 },
          { x: 158, y: 234, s: 0.48 },
          { x: 204, y: 232, s: 0.36 },
          { x: 234, y: 228, s: 0.45 },
          { x: 266, y: 236, s: 0.56 },
        ].map((t, i) => (
          <g key={i} transform={`translate(${t.x}, ${t.y}) scale(${t.s})`}>
            <path d="M0 -68 L-24 -26 L24 -26 Z" fill="#0F766E" />
            <path d="M0 -42 L-30 4 L30 4 Z" fill="#0D9488" />
            <path d="M0 -68 L-12 -46 L0 -50 L12 -46 Z" fill="#FFFFFF" />
            <path d="M0 -42 L-16 -20 L0 -24 L16 -20 Z" fill="#EBF8FF" />
          </g>
        ))}
      </g>

      {/* Rolling snow drift hills */}
      <path d="M-10 250 Q92 220 190 244 Q282 266 372 228 L372 390 L-10 390 Z" fill="#DFF2FF" />
      <path d="M-10 278 Q98 250 186 270 Q276 290 372 256 L372 390 L-10 390 Z" fill="url(#gzSnowGround)" />
      <path d="M-10 318 Q120 292 240 318 Q310 330 372 308 L372 390 L-10 390 Z" fill="#FFFFFF" opacity="0.72" />

      {/* Left mid pine */}
      <g transform="translate(80, 250) scale(0.76)" stroke="#084C49" strokeWidth="2.5" strokeLinejoin="round">
        <rect x="-7" y="18" width="14" height="24" rx="3" fill="#7C3F1C" />
        <path d="M0 -72 L-34 -18 Q0 -6 34 -18 Z" fill="url(#gzPineDark)" />
        <path d="M0 -44 L-40 12 Q0 24 40 12 Z" fill="url(#gzPineBright)" />
        <path d="M0 -72 L-18 -43 Q-6 -49 0 -38 Q8 -49 18 -43 Z" fill="#FFFFFF" stroke="#B6DEF8" strokeWidth="2" />
        <path d="M-16 -20 Q0 -12 16 -20 L26 -4 Q0 6 -26 -4 Z" fill="#F0F9FF" stroke="#B6DEF8" strokeWidth="2" />
      </g>

      {/* Left hero pine */}
      <g transform="translate(26, 282) scale(1.02)" stroke="#084C49" strokeWidth="2.6" strokeLinejoin="round">
        <rect x="-8" y="20" width="16" height="28" rx="3" fill="#7C3F1C" />
        <path d="M0 -98 L-38 -36 Q0 -20 38 -36 Z" fill="url(#gzPineDark)" />
        <path d="M0 -64 L-46 0 Q0 16 46 0 Z" fill="url(#gzPineBright)" />
        <path d="M0 -30 L-52 30 Q0 46 52 30 Z" fill="url(#gzPineDark)" />
        <path d="M0 -98 L-20 -64 Q-7 -71 0 -58 Q9 -71 20 -64 Z" fill="#FFFFFF" stroke="#B6DEF8" strokeWidth="2" />
        <path d="M-24 -36 Q0 -24 24 -36 L34 -18 Q0 -6 -34 -18 Z" fill="#F0F9FF" stroke="#B6DEF8" strokeWidth="2" />
        <path d="M-26 -2 Q0 10 26 -2 L38 14 Q0 26 -38 14 Z" fill="#EBF8FF" stroke="#B6DEF8" strokeWidth="2" />
      </g>

      {/* Right mid pine */}
      <g transform="translate(296, 256) scale(0.84)" stroke="#084C49" strokeWidth="2.5" strokeLinejoin="round">
        <rect x="-7" y="18" width="14" height="24" rx="3" fill="#7C3F1C" />
        <path d="M0 -78 L-36 -20 Q0 -8 36 -20 Z" fill="url(#gzPineDark)" />
        <path d="M0 -48 L-42 12 Q0 24 42 12 Z" fill="url(#gzPineBright)" />
        <path d="M0 -78 L-18 -46 Q-6 -52 0 -41 Q8 -52 18 -46 Z" fill="#FFFFFF" stroke="#B6DEF8" strokeWidth="2" />
        <path d="M-18 -20 Q0 -11 18 -20 L28 -2 Q0 8 -28 -2 Z" fill="#F0F9FF" stroke="#B6DEF8" strokeWidth="2" />
      </g>

      {/* Right hero pine */}
      <g transform="translate(342, 292) scale(1.12)" stroke="#084C49" strokeWidth="2.6" strokeLinejoin="round">
        <rect x="-8" y="20" width="16" height="28" rx="3" fill="#7C3F1C" />
        <path d="M0 -106 L-40 -40 Q0 -24 40 -40 Z" fill="url(#gzPineDark)" />
        <path d="M0 -70 L-48 -4 Q0 12 48 -4 Z" fill="url(#gzPineBright)" />
        <path d="M0 -34 L-54 28 Q0 44 54 28 Z" fill="url(#gzPineDark)" />
        <path d="M0 -106 L-21 -70 Q-7 -77 0 -63 Q9 -77 21 -70 Z" fill="#FFFFFF" stroke="#B6DEF8" strokeWidth="2" />
        <path d="M-24 -40 Q0 -28 24 -40 L34 -20 Q0 -8 -34 -20 Z" fill="#F0F9FF" stroke="#B6DEF8" strokeWidth="2" />
        <path d="M-28 -4 Q0 8 28 -4 L39 14 Q0 26 -39 14 Z" fill="#EBF8FF" stroke="#B6DEF8" strokeWidth="2" />
      </g>

      {/* Soft snow oval shadow beneath avatar */}
      <ellipse cx="180" cy="340" rx="82" ry="15" fill="#93C5FD" opacity="0.45" />
    </svg>
  );
};

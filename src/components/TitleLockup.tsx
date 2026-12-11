import React from 'react';

export const TitleLockup: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <svg
      viewBox="0 0 520 164"
      className={className ?? 'w-full max-w-[460px] h-auto select-none'}
      role="img"
      aria-label="Eighty 8th Ascent"
    >
      <defs>
        <linearGradient id="amberGoldGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFF6D6" />
          <stop offset="48%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="flameOrangeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="45%" stopColor="#FF7B1A" />
          <stop offset="100%" stopColor="#B43403" />
        </linearGradient>
        <linearGradient id="ruleFade" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.85" />
          <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Small forged ember crest above the wordmark */}
      <g transform="translate(2, 6)">
        <path
          d="M14 28 C8 22, 8 13, 14 4 C20 13, 20 22, 14 28 Z"
          fill="url(#flameOrangeGrad)"
        />
        <path
          d="M14 24 C11 20, 11 15, 14 10 C17 15, 17 20, 14 24 Z"
          fill="#FFFBEB"
        />
        <polygon points="32,16 37,11 42,16 37,21" fill="#F59E0B" fillOpacity="0.8" />
        <line x1="50" y1="16" x2="310" y2="16" stroke="url(#ruleFade)" strokeWidth="1.2" />
      </g>

      {/* EIGHTY 8TH */}
      <text
        x="0"
        y="84"
        fill="url(#amberGoldGrad)"
        fontFamily="'Cinzel', Georgia, serif"
        fontWeight="800"
        fontSize="50"
        letterSpacing="4"
      >
        EIGHTY{' '}
        <tspan fill="#FFF8E1">8</tspan>
        <tspan fontSize="30" dy="-14" letterSpacing="2" fill="url(#flameOrangeGrad)">
          TH
        </tspan>
      </text>

      {/* ASCENT */}
      <text
        x="2"
        y="148"
        fill="url(#flameOrangeGrad)"
        fontFamily="'Cinzel', Georgia, serif"
        fontWeight="700"
        fontSize="58"
        letterSpacing="12"
      >
        ASCENT
      </text>
    </svg>
  );
};

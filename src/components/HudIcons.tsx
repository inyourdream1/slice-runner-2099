import React from 'react';

export function TitleLogoSvg({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      viewBox="0 0 690 180"
      className={
        compact
          ? 'w-[min(360px,62vw)] max-h-[96px] h-auto drop-shadow-[0_6px_28px_rgba(0,0,0,0.92)]'
          : 'w-[min(560px,90vw)] h-auto drop-shadow-[0_6px_28px_rgba(0,0,0,0.92)]'
      }
      role="img"
      aria-label="SLICE RUNNER 2099"
    >
      <defs>
        <linearGradient id="sr-slice-fill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffaa00" />
          <stop offset="55%" stopColor="#ff4500" />
          <stop offset="100%" stopColor="#ff1f78" />
        </linearGradient>
        <linearGradient id="sr-chrome" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="52%" stopColor="#dff6ff" />
          <stop offset="100%" stopColor="#8be9ff" />
        </linearGradient>
        <linearGradient id="sr-year" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00f5ff" />
          <stop offset="100%" stopColor="#ff2a85" />
        </linearGradient>
      </defs>

      {/* Speed slash backing bar */}
      <polygon
        points="24,132 664,132 644,144 10,144"
        fill="#ff1f78"
        opacity="0.92"
      />
      <polygon
        points="38,148 602,148 588,154 28,154"
        fill="#00f0ff"
        opacity="0.88"
      />

      {/* Stylized Cyber Pizza Slice Emblem on Left */}
      <g transform="translate(18, 18)">
        <polygon
          points="56,6 106,102 6,102"
          fill="#09071a"
          stroke="#00f5ff"
          strokeWidth="4"
          strokeLinejoin="miter"
        />
        <polygon points="56,16 96,95 16,95" fill="url(#sr-slice-fill)" />
        {/* Crust edge */}
        <polygon points="14,92 98,92 102,100 10,100" fill="#ffd166" />
        {/* Cyber pepperoni nodes */}
        <circle cx="56" cy="48" r="7.5" fill="#14071e" stroke="#ff99c8" strokeWidth="2" />
        <circle cx="40" cy="74" r="7" fill="#14071e" stroke="#ff99c8" strokeWidth="2" />
        <circle cx="71" cy="76" r="6.5" fill="#14071e" stroke="#ff99c8" strokeWidth="2" />
        {/* Speed lines */}
        <line x1="-10" y1="38" x2="26" y2="38" stroke="#00f5ff" strokeWidth="3" />
        <line x1="-6" y1="54" x2="18" y2="54" stroke="#ff2a85" strokeWidth="3" />
      </g>

      {/* Main Title Typography: SLICE RUNNER */}
      <text
        x="140"
        y="72"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontStyle="italic"
        fontSize="62"
        letterSpacing="4"
        fill="url(#sr-chrome)"
        stroke="#09071a"
        strokeWidth="10"
        paintOrder="stroke fill"
      >
        SLICE
      </text>
      <text
        x="344"
        y="72"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontStyle="italic"
        fontSize="62"
        letterSpacing="3"
        fill="#ff3b7f"
        stroke="#09071a"
        strokeWidth="10"
        paintOrder="stroke fill"
      >
        RUNNER
      </text>

      {/* Year & Tagline Row */}
      <text
        x="144"
        y="120"
        fontFamily="'JetBrains Mono', monospace"
        fontWeight="800"
        fontSize="44"
        letterSpacing="10"
        fill="url(#sr-year)"
        stroke="#09071a"
        strokeWidth="8"
        paintOrder="stroke fill"
      >
        2099
      </text>
      <text
        x="336"
        y="112"
        fontFamily="'Chakra Petch', sans-serif"
        fontWeight="700"
        fontSize="17"
        letterSpacing="2.4"
        fill="#cbd5f5"
        stroke="#09071a"
        strokeWidth="5"
        paintOrder="stroke fill"
      >
        NEO-EXPRESSWAY DELIVERY
      </text>
    </svg>
  );
}

export function PizzaHeatIcon({ hotRatio }: { hotRatio: number }) {
  const fill = hotRatio > 0.5 ? '#ff5500' : hotRatio > 0.25 ? '#ffaa00' : '#38bdf8';
  const stroke = hotRatio > 0.25 ? '#ffd166' : '#bae6fd';
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        d="M12 2.5L21 19.5H3L12 2.5Z"
        fill={fill}
        stroke="#09071a"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M4.5 18H19.5" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="10.5" r="1.6" fill="#09071a" />
      <circle cx="9.2" cy="14.5" r="1.4" fill="#09071a" />
      <circle cx="14.8" cy="14.5" r="1.4" fill="#09071a" />
    </svg>
  );
}

export function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M4 9.5H8.2L13.5 5V19L8.2 14.5H4V9.5Z"
        fill={muted ? '#64748b' : '#38f8ff'}
        stroke="#09071a"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="M16.5 9L21.5 15M21.5 9L16.5 15"
          stroke="#ff2a85"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <>
          <path
            d="M16.5 8.5C17.9 9.7 17.9 14.3 16.5 15.5"
            stroke="#38f8ff"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M19.3 6.2C21.8 8.8 21.8 15.2 19.3 17.8"
            stroke="#00c8ff"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

export function PauseIcon({ paused }: { paused: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      {paused ? (
        <path
          d="M7 5L19 12L7 19V5Z"
          fill="#38f8ff"
          stroke="#09071a"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <rect x="6" y="5" width="4.2" height="14" fill="#e2e8f0" stroke="#09071a" strokeWidth="1.4" />
          <rect x="13.8" y="5" width="4.2" height="14" fill="#e2e8f0" stroke="#09071a" strokeWidth="1.4" />
        </>
      )}
    </svg>
  );
}

export function MagnetIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M6 4V12C6 15.3 8.7 18 12 18C15.3 18 18 15.3 18 12V4"
        stroke="#00f5ff"
        strokeWidth="3.2"
        strokeLinecap="butt"
      />
      <rect x="4.4" y="3" width="3.4" height="3.2" fill="#ffffff" />
      <rect x="16.2" y="3" width="3.4" height="3.2" fill="#ffffff" />
      <path d="M10.5 21L12 19.5L13.5 21" stroke="#38f8ff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SkyOverdriveIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M12 2.5L15.2 9.5L21 12.5L15 14.2L12 21.5L9 14.2L3 12.5L8.8 9.5L12 2.5Z"
        fill="#ff3b7f"
        stroke="#ffae00"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="11.5" r="2.1" fill="#fff4d6" />
    </svg>
  );
}

export function DoubleTipsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
      <polygon
        points="12,2.2 21,12 12,21.8 3,12"
        fill="#ffd000"
        stroke="#09071a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <text
        x="12"
        y="15"
        textAnchor="middle"
        fontFamily="'JetBrains Mono', monospace"
        fontWeight="800"
        fontSize="8.8"
        fill="#09071a"
      >
        2X
      </text>
    </svg>
  );
}

export function NanoShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
      <polygon
        points="12,2.2 20,6.8 20,17.2 12,21.8 4,17.2 4,6.8"
        fill="#10b981"
        fillOpacity="0.28"
        stroke="#34f5c5"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon
        points="12,6.4 16.5,9 16.5,15 12,17.6 7.5,15 7.5,9"
        fill="#34f5c5"
      />
    </svg>
  );
}


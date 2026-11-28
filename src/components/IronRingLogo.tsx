import React, { useId } from 'react';

interface IronRingEmblemProps {
  size?: number;
  className?: string;
  spinning?: boolean;
}

/**
 * Championship-forged Iron Ring Boxing crest:
 * Brushed octagonal iron bezel, championship gold inner ring & rivets,
 * and sculpted crimson-and-steel boxing glove emblem.
 */
export const IronRingEmblem: React.FC<IronRingEmblemProps> = ({
  size = 64,
  className = '',
  spinning = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const steelId = `ir-steel-${uid}`;
  const coreId = `ir-core-${uid}`;
  const goldId = `ir-gold-${uid}`;
  const gloveId = `ir-glove-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="none"
      aria-hidden="true"
      className={`${spinning ? 'animate-[spin_1.35s_linear_infinite] motion-reduce:animate-none' : ''} ${className}`}
    >
      <defs>
        <linearGradient id={steelId} x1="20" y1="20" x2="236" y2="236" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="32%" stopColor="#e2e8f0" />
          <stop offset="58%" stopColor="#475569" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <radialGradient id={coreId} cx="50%" cy="38%" r="60%">
          <stop offset="0%" stopColor="#262d3d" />
          <stop offset="65%" stopColor="#111622" />
          <stop offset="100%" stopColor="#06080d" />
        </radialGradient>
        <linearGradient id={goldId} x1="40" y1="30" x2="216" y2="226" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id={gloveId} x1="88" y1="68" x2="168" y2="188" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f43f5e" />
          <stop offset="55%" stopColor="#be123c" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
      </defs>

      {/* Heavy Forged Octagonal Iron Outer Ring */}
      <polygon
        points="82,14 174,14 242,82 242,174 174,242 82,242 14,174 14,82"
        fill={`url(#${coreId})`}
        stroke={`url(#${steelId})`}
        strokeWidth="12"
        strokeLinejoin="round"
      />

      {/* Inner Brushed Championship Gold Ring */}
      <circle
        cx="128"
        cy="128"
        r="92"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="7"
      />

      {/* Tension Ring Grooves */}
      <circle
        cx="128"
        cy="128"
        r="78"
        fill="none"
        stroke="#e2e8f0"
        strokeOpacity="0.22"
        strokeWidth="2"
        strokeDasharray="12 10"
      />

      {/* 8 Forged Corner Steel Rivets */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <g key={deg} transform={`rotate(${deg} 128 128)`}>
          <circle cx="128" cy="24" r="4.8" fill={`url(#${goldId})`} />
          <rect x="125" y="34" width="6" height="10" rx="1.5" fill="#94a3b8" fillOpacity="0.7" />
        </g>
      ))}

      {/* Crimson Speed Arcs */}
      <path
        d="M54 102 A78 78 0 0 1 102 54"
        stroke="#ef4444"
        strokeWidth="4"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      <path
        d="M202 154 A78 78 0 0 1 154 202"
        stroke="#ef4444"
        strokeWidth="4"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />

      {/* Sculpted Championship Boxing Glove Emblem */}
      <path
        d="M89 116 C89 83, 114 67, 143 71 C166 74, 178 92, 176 118 C174 139, 165 151, 154 157 L154 182 C154 189, 148 195, 141 195 L107 195 C100 195, 94 189, 94 182 L94 159 C89 151, 89 136, 89 116 Z"
        fill={`url(#${gloveId})`}
        stroke="#fecdd3"
        strokeOpacity="0.55"
        strokeWidth="3.2"
      />

      {/* Knuckle Impact Highlight */}
      <path
        d="M106 90 C120 82, 142 82, 156 91"
        stroke="#ffe4e6"
        strokeOpacity="0.75"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Thumb Tuck */}
      <path
        d="M86 122 C73 122, 70 137, 79 148 C86 157, 99 155, 105 147"
        fill="#dc2626"
        stroke="#fecdd3"
        strokeOpacity="0.5"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Gold Championship Wrist Strap */}
      <rect
        x="95"
        y="163"
        width="58"
        height="25"
        rx="5"
        fill={`url(#${goldId})`}
        stroke="#090b10"
        strokeWidth="2.5"
      />
      <line
        x1="106"
        y1="175.5"
        x2="142"
        y2="175.5"
        stroke="#090b10"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  );
};

interface IronRingWordmarkProps {
  compact?: boolean;
}

export const IronRingWordmark: React.FC<IronRingWordmarkProps> = ({ compact = false }) => {
  return (
    <div className="flex flex-col items-start select-none">
      <div className="flex items-center gap-2 sm:gap-3">
        <h1
          className={`font-display italic font-black tracking-tight text-white leading-none drop-shadow-[0_6px_24px_rgba(0,0,0,0.95)] ${
            compact ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-6xl lg:text-7xl'
          }`}
        >
          IRON <span className="text-amber-400">RING</span>
        </h1>
      </div>
      <div
        className={`mt-1 inline-flex items-center gap-2 ${
          compact ? 'px-2 py-0.5' : 'px-3 py-0.5 sm:px-4 sm:py-1'
        } bg-gradient-to-r from-rose-700 via-red-600 to-amber-500/90 border-l-4 border-amber-300 shadow-lg`}
      >
        <span
          className={`font-display font-extrabold tracking-[0.34em] text-white uppercase leading-none ${
            compact ? 'text-[10px]' : 'text-xs sm:text-base lg:text-lg'
          }`}
        >
          BOXING
        </span>
      </div>
    </div>
  );
};

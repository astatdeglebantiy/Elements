import React from 'react';
import { HeraldicCharge, HeraldrySpec } from '../types/city';

interface HeraldryEmblemProps {
  spec: HeraldrySpec;
  variant?: 'shield' | 'flag';
  size?: number;
  className?: string;
}

const ChargeGlyph: React.FC<{ charge: HeraldicCharge; color: string }> = ({ charge, color }) => {
  switch (charge) {
    case 'crown':
      return (
        <path
          d="M 30 62 L 24 38 L 38 48 L 50 32 L 62 48 L 76 38 L 70 62 Z M 30 65 H 70 V 70 H 30 Z"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.5"
        />
      );
    case 'sun':
      return (
        <g fill={color} stroke="#161B22" strokeWidth="1.2">
          <circle cx="50" cy="50" r="14" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <polygon
              key={a}
              points="50,24 46,33 54,33"
              transform={`rotate(${a} 50 50)`}
            />
          ))}
        </g>
      );
    case 'dragon':
      return (
        <path
          d="M 32 68 C 30 52, 42 44, 46 36 C 40 34, 34 26, 44 22 C 52 20, 62 28, 56 38 C 66 36, 74 44, 68 56 C 64 62, 52 60, 48 68 Z"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.5"
        />
      );
    case 'crescent':
      return (
        <path
          d="M 56 26 A 24 24 0 1 0 56 74 A 18 18 0 1 1 56 26 Z"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.4"
        />
      );
    case 'sword':
      return (
        <g fill={color} stroke="#161B22" strokeWidth="1.3">
          <polygon points="50,20 54,56 46,56" />
          <rect x="36" y="56" width="28" height="5" rx="1" />
          <rect x="48" y="61" width="4" height="14" />
          <circle cx="50" cy="77" r="4" />
        </g>
      );
    case 'crystal':
      return (
        <polygon
          points="50,20 66,42 58,76 42,76 34,42"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.5"
        />
      );
    case 'gear':
      return (
        <g fill={color} stroke="#161B22" strokeWidth="1.3">
          <circle cx="50" cy="50" r="16" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <rect
              key={a}
              x="46"
              y="26"
              width="8"
              height="10"
              transform={`rotate(${a} 50 50)`}
            />
          ))}
          <circle cx="50" cy="50" r="6" fill="#161B22" />
        </g>
      );
    case 'tree':
      return (
        <g fill={color} stroke="#161B22" strokeWidth="1.3">
          <rect x="46" y="56" width="8" height="18" />
          <circle cx="50" cy="40" r="16" />
          <circle cx="38" cy="48" r="10" />
          <circle cx="62" cy="48" r="10" />
        </g>
      );
    case 'chalice':
      return (
        <path
          d="M 32 28 H 68 L 62 48 C 60 54, 54 56, 52 56 V 68 H 64 V 74 H 36 V 68 H 48 V 56 C 46 56, 40 54, 38 48 Z"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.4"
        />
      );
    case 'skull':
      return (
        <g fill={color} stroke="#161B22" strokeWidth="1.3">
          <circle cx="50" cy="44" r="17" />
          <rect x="40" y="56" width="20" height="12" rx="3" />
          <circle cx="43" cy="44" r="4" fill="#161B22" />
          <circle cx="57" cy="44" r="4" fill="#161B22" />
        </g>
      );
    case 'eye':
      return (
        <g stroke="#161B22" strokeWidth="1.4">
          <path d="M 22 50 Q 50 26 78 50 Q 50 74 22 50 Z" fill={color} />
          <circle cx="50" cy="50" r="9" fill="#161B22" />
          <circle cx="50" cy="50" r="3" fill="#FFFFFF" />
        </g>
      );
    case 'scales':
      return (
        <g fill={color} stroke="#161B22" strokeWidth="1.4">
          <rect x="48" y="26" width="4" height="44" />
          <rect x="28" y="32" width="44" height="4" />
          <polygon points="28,36 22,54 34,54" />
          <polygon points="72,36 66,54 78,54" />
          <rect x="38" y="70" width="24" height="4" />
        </g>
      );
    case 'anvil':
      return (
        <path
          d="M 24 40 H 74 L 66 52 H 56 V 64 H 70 V 72 H 30 V 64 H 44 V 52 H 32 Z"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.4"
        />
      );
    case 'wave':
      return (
        <path
          d="M 22 46 Q 36 30 50 46 T 78 46 V 60 Q 64 46 50 60 T 22 60 Z"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.3"
        />
      );
    case 'flame':
      return (
        <path
          d="M 50 22 C 62 36, 70 48, 64 64 C 60 72, 40 72, 36 64 C 30 50, 40 42, 42 32 C 44 40, 48 34, 50 22 Z"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.4"
        />
      );
    default:
      // star
      return (
        <polygon
          points="50,22 57,41 77,41 61,53 67,73 50,61 33,73 39,53 23,41 43,41"
          fill={color}
          stroke="#161B22"
          strokeWidth="1.4"
        />
      );
  }
};

export const HeraldryEmblem: React.FC<HeraldryEmblemProps> = ({
  spec,
  variant = 'shield',
  size = 56,
  className = '',
}) => {
  const clipId = React.useId();

  const renderPattern = () => {
    switch (spec.pattern) {
      case 'bicolor_v':
        return (
          <>
            <rect x="0" y="0" width="50" height="100" fill={spec.primaryColor} />
            <rect x="50" y="0" width="50" height="100" fill={spec.secondaryColor} />
          </>
        );
      case 'bicolor_h':
        return (
          <>
            <rect x="0" y="0" width="100" height="50" fill={spec.primaryColor} />
            <rect x="0" y="50" width="100" height="50" fill={spec.secondaryColor} />
          </>
        );
      case 'tricolor':
        return (
          <>
            <rect x="0" y="0" width="100" height="34" fill={spec.primaryColor} />
            <rect x="0" y="34" width="100" height="32" fill={spec.secondaryColor} />
            <rect x="0" y="66" width="100" height="34" fill={spec.primaryColor} />
          </>
        );
      case 'quartered':
        return (
          <>
            <rect x="0" y="0" width="50" height="50" fill={spec.primaryColor} />
            <rect x="50" y="0" width="50" height="50" fill={spec.secondaryColor} />
            <rect x="0" y="50" width="50" height="50" fill={spec.secondaryColor} />
            <rect x="50" y="50" width="50" height="50" fill={spec.primaryColor} />
          </>
        );
      case 'saltire':
        return (
          <>
            <rect x="0" y="0" width="100" height="100" fill={spec.primaryColor} />
            <line x1="0" y1="0" x2="100" y2="100" stroke={spec.secondaryColor} strokeWidth="18" />
            <line x1="100" y1="0" x2="0" y2="100" stroke={spec.secondaryColor} strokeWidth="18" />
          </>
        );
      case 'chevron':
        return (
          <>
            <rect x="0" y="0" width="100" height="100" fill={spec.primaryColor} />
            <polygon points="0,78 50,36 100,78 100,100 0,100" fill={spec.secondaryColor} />
          </>
        );
      case 'cross':
        return (
          <>
            <rect x="0" y="0" width="100" height="100" fill={spec.primaryColor} />
            <rect x="41" y="0" width="18" height="100" fill={spec.secondaryColor} />
            <rect x="0" y="41" width="100" height="18" fill={spec.secondaryColor} />
          </>
        );
      default:
        // sunburst
        return (
          <>
            <rect x="0" y="0" width="100" height="100" fill={spec.primaryColor} />
            <circle cx="50" cy="50" r="32" fill={spec.secondaryColor} />
          </>
        );
    }
  };

  if (variant === 'flag') {
    const w = Math.round(size * 1.45);
    const h = size;
    return (
      <svg
        width={w}
        height={h}
        viewBox="0 0 130 90"
        className={`shrink-0 ${className}`}
        aria-label="Флаг"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="10" y="6" width="114" height="76" rx="3" />
          </clipPath>
        </defs>
        <rect x="6" y="4" width="4" height="84" rx="2" fill="#4A3520" />
        <g clipPath={`url(#${clipId})`}>
          <g transform="translate(10, 6) scale(1.14, 0.76)">
            {renderPattern()}
          </g>
          <g transform="translate(29, 6) scale(.76)">
            <ChargeGlyph charge={spec.charge} color={spec.chargeColor} />
          </g>
        </g>
        <rect
          x="10"
          y="6"
          width="114"
          height="76"
          rx="3"
          fill="none"
          stroke="#2C1F14"
          strokeWidth="2"
        />
      </svg>
    );
  }

  const shapePath =
    spec.shieldShape === 'round'
      ? 'M 50 6 A 44 44 0 1 1 49.9 6 Z'
      : spec.shieldShape === 'lozenge'
      ? 'M 50 6 L 92 50 L 50 94 L 8 50 Z'
      : spec.shieldShape === 'kite'
      ? 'M 14 14 H 86 V 42 C 86 68, 50 92, 50 92 C 50 92, 14 68, 14 42 Z'
      : spec.shieldShape === 'banner'
      ? 'M 16 10 H 84 V 88 L 50 72 L 16 88 Z'
      : 'M 14 10 H 86 V 52 C 86 76, 50 92, 50 92 C 50 92, 14 76, 14 52 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${className}`}
      aria-label="Герб"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={shapePath} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {renderPattern()}
        <ChargeGlyph charge={spec.charge} color={spec.chargeColor} />
      </g>
      <path d={shapePath} fill="none" stroke="#2C1F14" strokeWidth="3.5" />
    </svg>
  );
};

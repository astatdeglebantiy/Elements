import React from 'react';
import { HeraldicCharge, HeraldrySpec } from '../types/city';

interface HeraldryEmblemProps {
  spec: HeraldrySpec;
  variant?: 'shield' | 'flag';
  size?: number;
  className?: string;
}

// All charges use the same 100×100 coordinate system on shield and flag.
const extraCharges:Partial<Record<HeraldicCharge,string>>={
 eagle:'M50 32L45 25 53 20 61 27 55 33 61 45 78 28 81 43 74 58 58 61 63 73 50 68 37 73 42 61 26 58 19 43 22 28 39 45Z',
 wolf:'M25 25L43 36 64 27 61 40 78 53 69 62 53 59 49 74 30 65 35 49Z M60 47L66 49 60 51Z',
 stag:'M46 44L32 35 25 22 29 20 35 31 40 32 37 22 42 22 46 37 50 40 54 37 58 22 63 22 60 32 65 31 71 20 75 22 68 35 54 44 66 49 58 55 56 67 50 76 44 67 42 55 34 49Z',
 owl:'M28 25L40 32Q50 27 60 32L72 25V51Q72 72 50 77Q28 72 28 51Z M36 43A7 7 0 1 0 50 43A7 7 0 1 0 36 43M50 43A7 7 0 1 0 64 43A7 7 0 1 0 50 43',
 raven:'M26 49Q40 29 57 35L65 23 72 32 83 36 69 41Q67 58 50 62L38 76 33 72 37 61 20 64Z',
 lion:'M30 70L34 48 28 33 43 23 58 29 66 42 59 53 48 52 45 61 66 63 73 43 80 45 75 66 59 77 47 70Z M44 36L51 36 48 42Z',
 serpent:'M63 22Q78 22 76 37Q74 45 53 49Q35 53 40 62Q45 68 64 60L70 66Q48 83 33 69Q16 52 49 43Q65 39 66 32L56 31Z',
 fish:'M23 50Q42 27 65 43L78 31 77 69 65 57Q42 73 23 50Z M37 45A3 3 0 1 0 43 45A3 3 0 1 0 37 45',
 oak_leaf:'M50 78L48 61Q29 62 30 49Q17 40 33 33Q28 20 44 29L50 19 56 29Q72 20 67 33Q83 40 70 49Q71 62 52 61L54 78Z',
 wheat:'M48 78V58Q22 58 27 43Q42 42 48 54V45Q26 39 32 25Q44 27 50 42Q56 27 68 25Q74 39 52 45V54Q58 42 73 43Q78 58 52 58V78Z',
 flower:'M50 38Q28 12 27 35Q4 48 32 56Q27 82 50 65Q73 82 68 56Q96 48 73 35Q72 12 50 38Z M50 43A7 7 0 1 0 50 57A7 7 0 1 0 50 43',
 mountain:'M20 70L42 34 52 48 63 24 81 70Z M35 45L42 34 52 48 45 46 41 50Z',
 tower:'M30 75V38H25V24H36V32H45V24H55V32H64V24H75V38H70V75Z M44 75V57Q50 47 56 57V75Z',
 bridge:'M20 68V50H25Q50 12 75 50H80V68H66V57Q50 32 34 57V68Z',
 anchor:'M50 20A8 8 0 1 0 50 36A8 8 0 1 0 50 20M47 37H53V65Q65 66 70 54L63 55 75 43 80 58 74 57Q68 76 50 78Q32 76 26 57L20 58 25 43 37 55 30 54Q35 66 47 65Z',
 ship:'M20 61H80L69 73H33Z M48 22V59H24Q38 45 48 22Z M53 25Q70 39 75 59H53Z',
 book:'M22 29Q39 26 50 39Q61 26 78 29V70Q62 67 50 76Q38 67 22 70Z M48 40H52V70H48Z',
 key:'M39 24A14 14 0 1 0 39 52A14 14 0 1 0 39 24M39 33A5 5 0 1 0 39 43A5 5 0 1 0 39 33M48 48L72 72 66 78 60 72 55 77 50 72 55 67 42 54Z',
 hourglass:'M29 21H71V28H65Q65 40 54 50Q65 60 65 72H71V79H29V72H35Q35 60 46 50Q35 40 35 28H29Z M40 32L50 44 60 32Z M40 68L50 56 60 68Z',
 hammer:'M24 25H63V42H48V76H40V42H24Z M63 25L76 33 63 42Z',
 arrow:'M50 19L68 44H55V77L50 72 45 77V44H32Z',
 shield:'M27 25L50 20 73 25V52Q70 69 50 80Q30 69 27 52Z M50 32V67L60 56V35Z',
 comet:'M68 24A15 15 0 1 0 68 54A15 15 0 1 0 68 24M57 49L22 76 44 43 20 51 50 30Z',
 lightning:'M52 18L28 55H47L42 82 73 40H54L63 18Z',
};
const ChargeGlyph: React.FC<{ charge: HeraldicCharge; color: string }> = ({ charge, color }) => {
  const custom=extraCharges[charge];
  if(custom)return <path d={custom} fill={color} stroke="#161B22" strokeWidth="1.5" strokeLinejoin="round" fillRule="evenodd"/>;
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

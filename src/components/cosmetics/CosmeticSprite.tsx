import type { CosmeticVisualId } from "@/lib/cosmetics/types";

type CosmeticSpriteProps = {
  visual: CosmeticVisualId;
  size?: number;
  className?: string;
};

const COMPANION_VISUALS = new Set<CosmeticVisualId>([
  "alien_soft",
  "alien_glow",
  "fireflies",
  "whisper_wisp",
  "tide_creature",
  "cloud_sheep",
  "pulse_orb",
  "quiet_satellite",
]);

function Face({
  cx,
  cy,
  sleepy = false,
}: {
  cx: number;
  cy: number;
  sleepy?: boolean;
}) {
  if (sleepy) {
    return (
      <>
        <path
          d={`M${cx - 6} ${cy}c1.4 1.2 3.2 1.2 4.6 0`}
          stroke="#5B4B8A"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${cx + 1.4} ${cy}c1.4 1.2 3.2 1.2 4.6 0`}
          stroke="#5B4B8A"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
        />
      </>
    );
  }
  return (
    <>
      <circle cx={cx - 4.2} cy={cy} r="1.7" fill="#5B4B8A" />
      <circle cx={cx + 4.2} cy={cy} r="1.7" fill="#5B4B8A" />
      <circle cx={cx - 3.6} cy={cy - 0.5} r="0.5" fill="#FFF8F0" />
      <circle cx={cx + 4.8} cy={cy - 0.5} r="0.5" fill="#FFF8F0" />
    </>
  );
}

/**
 * Cohesive illustrated Universe collectibles in Halo's violet, rose, and gold palette.
 */
export function CosmeticSprite({
  visual,
  size = 28,
  className,
}: CosmeticSpriteProps) {
  const id = `cx-${visual}`;
  const companion = COMPANION_VISUALS.has(visual);
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 64 64",
    className: [companion ? "cosmetic-companion" : "", className]
      .filter(Boolean)
      .join(" "),
    "aria-hidden": true as const,
  };

  switch (visual) {
    case "alien_soft":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="52" rx="12" ry="3.2" fill="#5B4B8A" opacity="0.12" />
          <ellipse cx="32" cy="36" rx="13" ry="14" fill="#C9B6E4" />
          <ellipse cx="32" cy="38" rx="9" ry="8" fill="#EDE6F5" />
          <path d="M24 22c-2-8 2-12 5-8" stroke="#C9B6E4" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M40 22c2-8-2-12-5-8" stroke="#C9B6E4" strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="29" cy="16" r="2.2" fill="#F6D365" />
          <circle cx="35" cy="16" r="2.2" fill="#F6D365" />
          <Face cx={32} cy={34} />
          <path d="M28 41c2.2 1.8 5.8 1.8 8 0" stroke="#5B4B8A" strokeWidth="1.3" fill="none" strokeLinecap="round" />
          <circle cx="24" cy="38" r="2" fill="#E8A0BF" opacity="0.55" />
          <circle cx="40" cy="38" r="2" fill="#E8A0BF" opacity="0.55" />
        </svg>
      );

    case "alien_glow":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="52" rx="13" ry="3.2" fill="#5B4B8A" opacity="0.12" />
          <ellipse cx="24" cy="22" rx="5" ry="10" fill="#F5F0FA" transform="rotate(-18 24 22)" />
          <ellipse cx="40" cy="22" rx="5" ry="10" fill="#F5F0FA" transform="rotate(18 40 22)" />
          <ellipse cx="24" cy="22" rx="2.4" ry="6" fill="#E8A0BF" transform="rotate(-18 24 22)" />
          <ellipse cx="40" cy="22" rx="2.4" ry="6" fill="#E8A0BF" transform="rotate(18 40 22)" />
          <ellipse cx="32" cy="38" rx="14" ry="13" fill="#F7F1FF" />
          <Face cx={32} cy={36} sleepy />
          <ellipse cx="32" cy="42" rx="3.2" ry="2" fill="#E8A0BF" opacity="0.7" />
          <path d="M46 40c6 2 8 8 4 12" stroke="#F6D365" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="51" cy="50" r="2.2" fill="#F6D365" />
        </svg>
      );

    case "fireflies":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="50" rx="16" ry="4" fill="#5B4B8A" opacity="0.1" />
          <rect x="18" y="34" width="6" height="12" rx="2" fill="#E8D7B8" />
          <ellipse cx="21" cy="32" rx="8" ry="6" fill="#E8A0BF" />
          <rect x="30" y="30" width="7" height="16" rx="2" fill="#E8D7B8" />
          <ellipse cx="33.5" cy="27" rx="10" ry="7" fill="#C9B6E4" />
          <rect x="42" y="36" width="5" height="10" rx="2" fill="#E8D7B8" />
          <ellipse cx="44.5" cy="34" rx="7" ry="5" fill="#F6D365" />
          <circle cx="21" cy="31" r="1.3" fill="#FFF8F0" />
          <circle cx="34" cy="26" r="1.5" fill="#FFF8F0" />
        </svg>
      );

    case "whisper_wisp":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="52" rx="13" ry="3.2" fill="#5B4B8A" opacity="0.12" />
          <path d="M18 40c2-12 10-18 18-16 8 2 12 10 10 18-6 4-20 4-28-2z" fill="#C9B6E4" />
          <path d="M20 28l-4-10 10 6z" fill="#C9B6E4" />
          <path d="M42 26l8-9-2 12z" fill="#C9B6E4" />
          <Face cx={33} cy={34} />
          <path d="M44 42c8 2 12 8 8 12" stroke="#E8A0BF" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M50 52l2.4-4.2 2.4 4.2-4.8 0z" fill="#F6D365" />
        </svg>
      );

    case "tide_creature":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="52" rx="12" ry="3.2" fill="#5B4B8A" opacity="0.12" />
          <ellipse cx="32" cy="36" rx="12" ry="15" fill="#5B4B8A" />
          <ellipse cx="32" cy="38" rx="8" ry="11" fill="#F7F1FF" />
          <Face cx={32} cy={32} />
          <path d="M29 38h6l-3 3z" fill="#F6D365" />
          <path d="M22 44c4 3 16 3 20 0" stroke="#E8A0BF" strokeWidth="3" fill="none" strokeLinecap="round" />
          <ellipse cx="24" cy="50" rx="4" ry="2" fill="#F6D365" />
          <ellipse cx="40" cy="50" rx="4" ry="2" fill="#F6D365" />
        </svg>
      );

    case "cloud_sheep":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="52" rx="13" ry="3.2" fill="#5B4B8A" opacity="0.12" />
          <circle cx="22" cy="34" r="8" fill="#F7F1FF" />
          <circle cx="33" cy="30" r="10" fill="#FFFFFF" />
          <circle cx="43" cy="35" r="8" fill="#F7F1FF" />
          <circle cx="28" cy="38" r="7" fill="#EDE6F5" />
          <ellipse cx="40" cy="36" rx="6" ry="5" fill="#FFF8F0" />
          <Face cx={40} cy={35} />
          <ellipse cx="46" cy="38" rx="2" ry="1.4" fill="#E8A0BF" />
        </svg>
      );

    case "lantern_ground":
      return (
        <svg {...common}>
          <circle cx="32" cy="34" r="16" fill="#F6D365" opacity="0.18" />
          <path d="M32 10v7" stroke="#5B4B8A" strokeWidth="1.8" strokeLinecap="round" />
          <rect x="23" y="18" width="18" height="24" rx="8" fill="#F6D365" />
          <rect x="27" y="23" width="10" height="12" rx="4" fill="#FFF8F0" opacity="0.55" />
          <path d="M24 42h16" stroke="#E8A0BF" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="32" cy="50" rx="9" ry="2.6" fill="#5B4B8A" opacity="0.12" />
        </svg>
      );

    case "crystal_cluster":
      return (
        <svg {...common}>
          <path d="M32 50V30" stroke="#7BA87B" strokeWidth="2" strokeLinecap="round" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="22"
              rx="4.2"
              ry="9"
              fill="#E8A0BF"
              transform={`rotate(${deg} 32 22)`}
            />
          ))}
          <circle cx="32" cy="22" r="4" fill="#F6D365" />
          <path d="M20 50V38" stroke="#7BA87B" strokeWidth="1.6" strokeLinecap="round" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={`b-${deg}`}
              cx="20"
              cy="34"
              rx="3"
              ry="6"
              fill="#C9B6E4"
              transform={`rotate(${deg} 20 34)`}
            />
          ))}
        </svg>
      );

    case "tide_pool":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="46" rx="20" ry="8" fill="#7BA87B" opacity="0.35" />
          <circle cx="20" cy="34" r="2" fill="#F6D365" />
          <circle cx="30" cy="26" r="2.2" fill="#E8A0BF" />
          <circle cx="42" cy="32" r="1.8" fill="#F6D365" />
          <circle cx="36" cy="40" r="1.6" fill="#C9B6E4" />
          <path d="M20 34 L30 26 L42 32 L36 40 Z" fill="none" stroke="#FFF8F0" strokeWidth="1" opacity="0.7" />
        </svg>
      );

    case "moss_bloom":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="50" rx="16" ry="4" fill="#5B4B8A" opacity="0.1" />
          <rect x="20" y="34" width="6" height="12" rx="2" fill="#E8D7B8" />
          <ellipse cx="23" cy="32" rx="8" ry="6" fill="#E8A0BF" />
          <rect x="34" y="30" width="7" height="16" rx="2" fill="#E8D7B8" />
          <ellipse cx="37.5" cy="27" rx="9" ry="6.5" fill="#C9B6E4" />
          <circle cx="23" cy="31" r="1.2" fill="#FFF8F0" />
        </svg>
      );

    case "garden_stone":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="52" rx="16" ry="3.4" fill="#5B4B8A" opacity="0.12" />
          <path d="M16 40 L32 22 L48 40 Z" fill="#E8A0BF" />
          <rect x="20" y="40" width="24" height="12" rx="2" fill="#F7F1FF" />
          <rect x="29" y="44" width="6" height="8" rx="1" fill="#5B4B8A" opacity="0.35" />
          <circle cx="40" cy="46" r="2" fill="#F6D365" />
          <path d="M32 18c4 0 6 3 6 6h-12c0-3 2-6 6-6z" fill="#F6D365" />
        </svg>
      );

    case "star_lily":
      return (
        <svg {...common}>
          <path d="M32 52V30" stroke="#7BA87B" strokeWidth="2.2" strokeLinecap="round" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="22"
              rx="3.6"
              ry="9"
              fill="#E8A0BF"
              transform={`rotate(${deg} 32 22)`}
            />
          ))}
          <circle cx="32" cy="22" r="4.5" fill="#F6D365" />
        </svg>
      );

    case "glow_fern":
      return (
        <svg {...common}>
          <path d="M32 54V16" stroke="#7BA87B" strokeWidth="2.2" strokeLinecap="round" />
          {[18, 26, 34, 42].map((y, i) => (
            <g key={y}>
              <path d={`M32 ${y}c-${8 - i} -3 -12 1 -8 5`} stroke="#9BC49B" strokeWidth="2" fill="none" strokeLinecap="round" />
              <path d={`M32 ${y}c${8 - i} -3 12 1 8 5`} stroke="#B5D9B5" strokeWidth="2" fill="none" strokeLinecap="round" />
            </g>
          ))}
          <circle cx="32" cy="14" r="2.6" fill="#F6D365" />
        </svg>
      );

    case "silver_moon":
      return (
        <svg {...common}>
          <path d="M40 14c-10 2-16 12-14 22 8-2 16-10 18-20-1-1-2-2-4-2z" fill="#F7F1FF" />
          <path d="M28 40c0 8 4 12 4 12" stroke="#C9B6E4" strokeWidth="1.6" fill="none" />
          <rect x="26" y="50" width="12" height="3" rx="1.5" fill="#E8A0BF" />
        </svg>
      );

    case "ember_moon":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="16" fill="#F6D365" />
          <circle cx="26" cy="28" r="3" fill="#FFF8F0" opacity="0.35" />
          <Face cx={32} cy={32} sleepy />
        </svg>
      );

    case "pearl_moon":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="16" fill="#F7F1FF" />
          <circle cx="26" cy="26" r="4" fill="#FFF" opacity="0.55" />
          <circle cx="38" cy="36" r="2" fill="#E8A0BF" opacity="0.35" />
        </svg>
      );

    case "mirror_moon":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="18" fill="none" stroke="#E8A0BF" strokeWidth="2" />
          <circle cx="32" cy="32" r="13" fill="#E8F0F8" />
          <path d="M22 32h20" stroke="#FFF8F0" strokeWidth="1.2" opacity="0.5" />
        </svg>
      );

    case "quiet_satellite":
      return (
        <svg {...common}>
          <circle cx="32" cy="34" r="12" fill="#7C6BB0" />
          <ellipse cx="32" cy="34" rx="18" ry="6" fill="none" stroke="#E8A0BF" strokeWidth="2" />
          <Face cx={32} cy={33} />
          <circle cx="44" cy="24" r="2" fill="#F6D365" />
        </svg>
      );

    case "soft_ring":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="34" rx="26" ry="9" fill="none" stroke="#EDE6F5" strokeWidth="4" />
        </svg>
      );

    case "ember_ring":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="34" rx="26" ry="9" fill="none" stroke="#F6D365" strokeWidth="4" />
        </svg>
      );

    case "aurora_ring":
      return (
        <svg {...common}>
          <defs>
            <linearGradient id={`${id}-a`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E8A0BF" />
              <stop offset="50%" stopColor="#7EB8C9" />
              <stop offset="100%" stopColor="#F6D365" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="34" rx="26" ry="10" fill="none" stroke={`url(#${id}-a)`} strokeWidth="3.5" />
        </svg>
      );

    case "halo_ring":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="22" fill="none" stroke="#F6D365" strokeWidth="2.4" />
          <circle cx="32" cy="32" r="18" fill="none" stroke="#FFF8F0" strokeWidth="1" opacity="0.45" />
        </svg>
      );

    case "mist_sky":
      return (
        <svg {...common}>
          <ellipse cx="24" cy="34" rx="14" ry="8" fill="#F7F1FF" />
          <ellipse cx="40" cy="36" rx="15" ry="8" fill="#EDE6F5" />
          <circle cx="28" cy="34" r="1.3" fill="#5B4B8A" />
          <circle cx="34" cy="34" r="1.3" fill="#5B4B8A" />
          <circle cx="42" cy="36" r="1.2" fill="#5B4B8A" />
        </svg>
      );

    case "aurora_veil":
      return (
        <svg {...common}>
          <path d="M8 46c8-18 14-10 22-24s12-6 26 12" stroke="#7EB8C9" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.7" />
          <path d="M12 48c7-14 12-8 18-18s10-3 22 8" stroke="#E8A0BF" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.55" />
        </svg>
      );

    case "sparkle_sky":
      return (
        <svg {...common}>
          {[
            [18, 20, 5],
            [40, 16, 4],
            [46, 36, 3.5],
            [28, 40, 3],
          ].map(([x, y, s], i) => (
            <path
              key={i}
              d={`M${x} ${y - s}l${s * 0.35} ${s * 0.65} ${s * 0.65} ${s * 0.35}-${s * 0.65} ${s * 0.35}-${s * 0.35} ${s * 0.65}-${s * 0.35}-${s * 0.65}-${s * 0.65}-${s * 0.35} ${s * 0.65}-${s * 0.35}z`}
              fill={i % 2 === 0 ? "#F6D365" : "#E8A0BF"}
            />
          ))}
        </svg>
      );

    case "dust_trail":
      return (
        <svg {...common}>
          <path d="M10 46c10-8 16-4 24-14s12-6 22-4" stroke="#F6D365" strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="50" cy="24" r="3" fill="#E8A0BF" />
        </svg>
      );

    case "pulse_orb":
      return (
        <svg {...common}>
          <circle cx="32" cy="34" r="13" fill="#7C6BB0" />
          <ellipse cx="32" cy="34" rx="20" ry="7" fill="none" stroke="#E8A0BF" strokeWidth="2.2" />
          <Face cx={32} cy={33} />
          <circle cx="38" cy="28" r="1.6" fill="#F6D365" />
        </svg>
      );

    case "distant_comet":
      return (
        <svg {...common}>
          <path d="M10 50c12-8 18-18 28-28" stroke="#E8A0BF" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.7" />
          <circle cx="44" cy="18" r="7" fill="#F6D365" />
          <circle cx="42" cy="16" r="2" fill="#FFF8F0" />
        </svg>
      );

    case "ribbon_comet":
      return (
        <svg {...common}>
          <path d="M8 52c12-10 18-8 28-20s12-8 22-6" stroke="#E8A0BF" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="50" cy="18" r="7" fill="#F6D365" />
        </svg>
      );

    case "nebula_haze":
      return (
        <svg {...common}>
          <ellipse cx="32" cy="36" rx="24" ry="14" fill="#C9B6E4" opacity="0.45" />
          <ellipse cx="24" cy="34" rx="12" ry="8" fill="#F7F1FF" />
          <ellipse cx="40" cy="36" rx="13" ry="8" fill="#EDE6F5" />
          <circle cx="28" cy="34" r="1.2" fill="#5B4B8A" />
          <circle cx="42" cy="36" r="1.2" fill="#5B4B8A" />
        </svg>
      );

    case "friend_beacon":
      return (
        <svg {...common}>
          <circle cx="32" cy="34" r="16" fill="#F6D365" opacity="0.2" />
          <rect x="26" y="20" width="12" height="20" rx="6" fill="#F6D365" />
          <circle cx="32" cy="28" r="3" fill="#FFF8F0" />
        </svg>
      );

    case "orbit_spark":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="16" fill="none" stroke="#E8A0BF" strokeWidth="1.4" opacity="0.5" />
          <circle cx="32" cy="32" r="6" fill="#F6D365" />
          <circle cx="46" cy="24" r="2.2" fill="#E8A0BF" />
        </svg>
      );

    default:
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="12" fill="#5B4B8A" opacity="0.35" />
        </svg>
      );
  }
}

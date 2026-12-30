import type { ReactNode } from "react";

const STAR = "M0 -10 Q1.7 -1.7 10 0 Q1.7 1.7 0 10 Q-1.7 1.7 -10 0 Q-1.7 -1.7 0 -10 Z";
const GOLD = "#F6D365", CREAM = "#FFF3D6", ROSE = "#F0A3C4", BLUE = "#8EC5F0", PEACH = "#F4B08E", LILAC = "#C3B1F2", MINT = "#9EE0C8";

const Star = ({ x, y, s = 1, c = GOLD }: { x: number; y: number; s?: number; c?: string }) => (
  <path d={STAR} transform={`translate(${x} ${y}) scale(${s})`} fill={c} />
);
const Dot = ({ x, y, r = 2, c = CREAM }: { x: number; y: number; r?: number; c?: string }) => <circle cx={x} cy={y} r={r} fill={c} />;
const Line = ({ d, c = CREAM, w = 2, o = 0.8 }: { d: string; c?: string; w?: number; o?: number }) => (
  <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={o} />
);
const Orb = ({ x = 60, y = 60, r = 20, c }: { x?: number; y?: number; r?: number; c: string }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={c} />
    <path d={`M${x + r * 0.5} ${y - r * 0.866} A${r} ${r} 0 0 1 ${x - r * 0.866} ${y + r * 0.5} A${r * 1.15} ${r * 1.15} 0 0 0 ${x + r * 0.5} ${y - r * 0.866}Z`} fill="#1d1636" opacity="0.28" />
    <ellipse cx={x - r * 0.38} cy={y - r * 0.42} rx={r * 0.24} ry={r * 0.14} transform={`rotate(-40 ${x - r * 0.38} ${y - r * 0.42})`} fill="#fff" opacity="0.55" />
  </g>
);
const Constellation = ({ pts, c, link = true }: { pts: [number, number][]; c: string; link?: boolean }) => (
  <g>
    {link ? <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={c} strokeWidth="1.5" opacity="0.6" strokeLinejoin="round" /> : null}
    {pts.map(([x, y], i) => (i % 2 ? <Dot key={i} x={x} y={y} r={3.2} c={c} /> : <Star key={i} x={x} y={y} s={0.75} c={CREAM} />))}
  </g>
);
const ring = (n: number, r: number, turn = -90): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((turn + (360 / n) * i) * Math.PI) / 180;
    return [Math.round((60 + r * Math.cos(a)) * 10) / 10, Math.round((60 + r * Math.sin(a)) * 10) / 10];
  });

type Art = { sky: [string, string]; rim: string; draw: ReactNode };

const ART: Record<string, Art> = {
  first_session: { sky: ["#4a3a7a", "#231a40"], rim: GOLD, draw: <><circle cx="60" cy="60" r="30" fill={GOLD} opacity="0.14" /><Star x={60} y={60} s={2.8} /><Star x={60} y={60} s={1.2} c={CREAM} /><Dot x={32} y={84} /><Dot x={88} y={36} r={2.5} c={ROSE} /></> },
  first_experiment: { sky: ["#6a3550", "#2c1830"], rim: PEACH, draw: <><Line d="M30 88 C40 60 50 70 60 60" c={PEACH} w={3} /><Line d="M60 60 C66 44 76 50 84 34" c={GOLD} w={3} /><path d="M60 60 C70 66 78 66 90 74" fill="none" stroke={ROSE} strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" /><Orb x={60} y={60} r={8} c={ROSE} /><Star x={85} y={33} s={1.3} /><Dot x={90} y={74} r={3} c={ROSE} /></> },
  first_orbit: { sky: ["#3b4a78", "#1a1f3d"], rim: LILAC, draw: <><path d="M72 30 A32 32 0 1 0 90 76 A27 27 0 0 1 72 30Z" fill="#E4DCF7" /><circle cx="44" cy="70" r="5" fill="#B7A9DC" /><circle cx="56" cy="84" r="3" fill="#B7A9DC" /><Star x={80} y={46} s={1.1} /></> },
  first_evolution_bloom: { sky: ["#7a3f6e", "#2e1a3a"], rim: ROSE, draw: <>{[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx="60" cy="38" rx="10" ry="16" transform={`rotate(${a} 60 60)`} fill={a % 120 ? LILAC : ROSE} opacity="0.85" />)}<Orb r={13} c={GOLD} /></> },
  first_all_planets: { sky: ["#3d3466", "#1c1733"], rim: CREAM, draw: <><circle cx="60" cy="60" r="26" fill="none" stroke={CREAM} strokeOpacity="0.4" strokeDasharray="3 4" strokeWidth="1.5" /><Orb x={60} y={34} r={11} c={ROSE} /><Orb x={86} y={60} r={11} c={BLUE} /><Orb x={60} y={86} r={11} c={PEACH} /><Orb x={34} y={60} r={11} c="#9C86E0" /><Star x={60} y={60} s={0.9} /></> },
  connect_thread: { sky: ["#2c5a85", "#16243f"], rim: BLUE, draw: <><ellipse cx="60" cy="60" rx="38" ry="12" transform="rotate(-20 60 60)" fill="none" stroke={CREAM} strokeWidth="2.5" /><Orb r={20} c={BLUE} /><path d="M22 60 A38 12 0 0 0 98 60" transform="rotate(-20 60 60)" fill="none" stroke={CREAM} strokeWidth="2.5" /><Dot x={88} y={34} r={5} c={GOLD} /><Dot x={34} y={88} r={4} c={ROSE} /></> },
  stand_lantern: { sky: ["#4b3a86", "#1d1640"], rim: LILAC, draw: <><circle cx="60" cy="64" r="32" fill={GOLD} opacity="0.16" /><Line d="M60 22 V34" /><rect x="50" y="33" width="20" height="6" rx="3" fill={LILAC} /><path d="M46 40 H74 L80 78 H40Z" fill={GOLD} /><path d="M60 48 C68 58 68 70 60 72 C52 70 52 58 60 48Z" fill="#FFF8E6" /><rect x="38" y="78" width="44" height="8" rx="4" fill={LILAC} /></> },
  explore_compass: { sky: ["#8a4a3a", "#341c26"], rim: PEACH, draw: <><circle cx="60" cy="60" r="32" fill="none" stroke={PEACH} strokeWidth="2.5" /><path d="M60 26 L68 60 L60 94 L52 60Z" fill={CREAM} /><path d="M30 60 L60 53 L90 60 L60 67Z" fill={PEACH} /><path d="M60 26 L68 60 H52Z" fill={GOLD} /><Dot x={60} y={60} r={4} c="#341c26" /></> },
  express_flare: { sky: ["#7c3d68", "#2a1838"], rim: ROSE, draw: <><Line d="M24 70 C36 30 50 90 62 54 S84 40 96 60" c={ROSE} w={9} o={0.75} /><Line d="M26 82 C40 56 52 96 66 70 S86 62 94 74" c={LILAC} w={6} o={0.7} /><Line d="M30 56 C40 30 52 66 62 40" c={GOLD} w={3} /><Star x={80} y={34} s={1.2} c={CREAM} /></> },
  experiments_5: { sky: ["#2f5f66", "#162a36"], rim: MINT, draw: <>{ring(5, 28).map(([x, y], i) => <g key={i}><Line d={`M60 60 L${x} ${y}`} c={MINT} w={1.5} o={0.5} /><Star x={x} y={y} s={1.15} c={[GOLD, MINT, ROSE, BLUE, PEACH][i]} /></g>)}<Orb r={7} c={CREAM} /></> },
  weekly_goal_x3: { sky: ["#5c4a2e", "#2a2030"], rim: GOLD, draw: <><path d="M60 32 L86 78 H34Z" fill={GOLD} fillOpacity="0.12" stroke={GOLD} strokeWidth="2" /><Star x={60} y={32} s={1.6} /><Star x={86} y={78} s={1.6} c={PEACH} /><Star x={34} y={78} s={1.6} c={ROSE} /><Dot x={60} y={63} r={3} /></> },
  reflections_25: { sky: ["#3a3f80", "#191a38"], rim: BLUE, draw: <Constellation c={BLUE} pts={[[28, 74], [42, 50], [58, 62], [70, 36], [90, 48], [82, 80]]} /> },
  reflections_50: { sky: ["#5a3c8c", "#1e1638"], rim: GOLD, draw: <><circle cx="60" cy="60" r="34" fill={LILAC} opacity="0.15" />{ring(8, 32, -70).map(([x, y], i) => <Dot key={i} x={x} y={y} r={i % 2 ? 2 : 3.2} c={[GOLD, ROSE, BLUE, CREAM][i % 4]} />)}{ring(5, 19, -40).map(([x, y], i) => <Star key={i} x={x} y={y} s={0.7} c={i % 2 ? CREAM : LILAC} />)}<Star x={60} y={60} s={1.6} /></> },
  "first_orbit_region:friendships_people": { sky: ["#7a3a5c", "#2c1830"], rim: ROSE, draw: <><Line d="M28 86 L62 52" c={ROSE} w={6} o={0.45} /><Line d="M44 94 L78 66" c={PEACH} w={5} o={0.45} /><Orb x={64} y={50} r={13} c={ROSE} /><Orb x={80} y={64} r={9} c={PEACH} /><Star x={40} y={38} s={0.8} /></> },
  "first_orbit_region:speaking_up": { sky: ["#40357a", "#1a1536"], rim: LILAC, draw: <><path d="M60 24 L88 34 V58 C88 76 76 88 60 96 C44 88 32 76 32 58 V34Z" fill={LILAC} fillOpacity="0.25" stroke={LILAC} strokeWidth="2.5" strokeLinejoin="round" /><Star x={60} y={58} s={1.9} /></> },
  "first_orbit_region:figuring_things_out": { sky: ["#2d5470", "#162236"], rim: MINT, draw: <><Line d="M60 60 a5 5 0 0 1 10 0 a10 10 0 0 1 -20 0 a16 16 0 0 1 32 0 a22 22 0 0 1 -44 0 a28 28 0 0 1 40 -25" c={MINT} w={3} /><Star x={82} y={36} s={1.3} /><Dot x={60} y={60} r={3.5} c={GOLD} /></> },
  "first_orbit_region:putting_yourself_out_there": { sky: ["#8a4b2e", "#331a24"], rim: GOLD, draw: <><path d="M60 22 C76 38 78 60 72 78 H48 C42 60 44 38 60 22Z" fill={CREAM} /><path d="M47 62 L36 82 L50 76Z M73 62 L84 82 L70 76Z" fill={ROSE} /><circle cx="60" cy="50" r="7" fill={BLUE} /><path d="M52 81 Q60 104 68 81Z" fill={GOLD} /></> },
  "first_orbit_region:life_in_a_digital_world": { sky: ["#27506e", "#141c36"], rim: BLUE, draw: <><Orb r={24} c={BLUE} /><ellipse cx="60" cy="60" rx="11" ry="24" fill="none" stroke="#141c36" strokeOpacity="0.4" strokeWidth="1.5" /><Line d="M36 60 H84" c="#141c36" w={1.5} o={0.4} /><Line d="M86 30 a14 14 0 0 1 8 8 M88 22 a22 22 0 0 1 14 14" c={GOLD} w={2.5} o={1} /><rect x="24" y="82" width="8" height="8" rx="1.5" fill={MINT} /><rect x="34" y="92" width="5" height="5" rx="1" fill={ROSE} /></> },
  skill_directness_range: { sky: ["#4a3a80", "#1c1638"], rim: GOLD, draw: <><Line d="M30 90 L82 38" c={GOLD} w={4} o={1} /><Line d="M62 36 H84 V58" c={GOLD} w={4} o={1} /><Line d="M30 72 L48 54" c={LILAC} w={3} /><Line d="M48 90 L66 72" c={LILAC} w={3} /></> },
  skill_listener_clarity_range: { sky: ["#2a4f7a", "#151f38"], rim: BLUE, draw: <><Orb x={38} y={60} r={10} c={BLUE} /><Line d="M56 46 a20 20 0 0 1 0 28" c={CREAM} w={3} o={1} /><Line d="M68 37 a32 32 0 0 1 0 46" c={BLUE} w={3} o={0.85} /><Line d="M80 30 a42 42 0 0 1 0 60" c={BLUE} w={3} o={0.55} /></> },
  skill_expressiveness_range: { sky: ["#74385e", "#2a1630"], rim: ROSE, draw: <><path d="M42 38 H78 L92 54 L60 90 L28 54Z" fill={ROSE} /><path d="M42 38 L50 54 H28Z M78 38 L70 54 H92Z" fill="#F8C8DC" /><path d="M50 54 H70 L60 90Z" fill="#D77FA8" /><path d="M60 38 L70 54 H50Z" fill={CREAM} /><Star x={88} y={30} s={0.8} /></> },
  skill_thought_clarity_range: { sky: ["#7a4638", "#2a1a2c"], rim: PEACH, draw: <><path d="M36 70 A24 24 0 0 1 84 70Z" fill={GOLD} />{[-60, -30, 0, 30, 60].map((a) => <path key={a} d="M60 30 V38" transform={`rotate(${a} 60 70)`} stroke={PEACH} strokeWidth="3" strokeLinecap="round" />)}<Line d="M26 72 H94" w={3} o={1} /><Line d="M40 82 H80" c={PEACH} w={3} /><Line d="M50 91 H70" c={PEACH} w={3} o={0.6} /></> },
  my_voice_unlocked: { sky: ["#6b4a3a", "#2a1c30"], rim: GOLD, draw: <><circle cx="60" cy="60" r="34" fill={GOLD} opacity="0.15" /><Orb r={24} c={GOLD} />{[-12, -6, 0, 6, 12].map((d, i) => <path key={d} d={`M${60 + d} ${60 - [4, 9, 13, 9, 4][i]!} v${[8, 18, 26, 18, 8][i]}`} stroke="#5a3a2a" strokeWidth="3" strokeLinecap="round" />)}<Star x={90} y={32} s={0.8} c={CREAM} /></> },
  first_thought: { sky: ["#3f5a6e", "#1a2236"], rim: CREAM, draw: <><path d="M84 28 C58 30 40 50 40 78 C66 76 84 56 84 28Z" fill={CREAM} /><Line d="M32 90 L72 44" c="#8a7a9a" w={2.5} o={1} /><Line d="M58 60 H74 M50 69 H64" c="#B7A9DC" w={2} /><Star x={80} y={84} s={0.9} /></> },
  all_planets_5: { sky: ["#3a3a6a", "#181830"], rim: LILAC, draw: <><path d="M60 30 L90 60 L60 90 L30 60Z" fill="none" stroke={GOLD} strokeWidth="2" /><Orb x={60} y={30} r={9} c={ROSE} /><Orb x={90} y={60} r={9} c={BLUE} /><Orb x={60} y={90} r={9} c={PEACH} /><Orb x={30} y={60} r={9} c="#9C86E0" /><circle cx="60" cy="60" r="9" fill="none" stroke={GOLD} strokeWidth="2.5" /><Dot x={60} y={60} r={3.5} c={GOLD} /></> },
  connect_25: { sky: ["#24507a", "#121e36"], rim: BLUE, draw: <><ellipse cx="60" cy="60" rx="34" ry="20" transform="rotate(30 60 60)" fill="none" stroke={BLUE} strokeOpacity="0.6" strokeWidth="1.5" /><Orb x={48} y={52} r={15} c={BLUE} /><Orb x={74} y={70} r={12} c="#CDE6FA" /><Star x={82} y={36} s={0.8} /></> },
  stand_25: { sky: ["#2f2a6e", "#12102c"], rim: LILAC, draw: <><path d="M60 18 L66 54 L96 60 L66 66 L60 102 L54 66 L24 60Z" fill={CREAM} /><path d="M60 42 L64 56 L78 60 L64 64 L60 78 L56 64 L42 60 L56 56Z" transform="rotate(45 60 60)" fill={LILAC} /><Dot x={60} y={60} r={5} c={GOLD} /></> },
  explore_25: { sky: ["#9a5a40", "#2c1a30"], rim: PEACH, draw: <><Orb x={70} y={50} r={14} c={GOLD} /><path d="M14 78 Q40 58 64 74 T106 72 A48 48 0 0 1 14 78Z" fill={PEACH} /><path d="M22 88 Q56 70 98 88 A48 48 0 0 1 22 88Z" fill="#B86A58" /><Star x={40} y={40} s={0.8} c={CREAM} /></> },
  express_25: { sky: ["#8a3a60", "#2c1430"], rim: ROSE, draw: <>{ring(16, 36).map(([x, y], i) => <path key={i} d={`M60 60 L${x} ${y}`} stroke={i % 2 ? ROSE : GOLD} strokeWidth={i % 2 ? 2 : 4} strokeLinecap="round" />)}<circle cx="60" cy="60" r="22" fill={ROSE} /><circle cx="60" cy="60" r="17" fill="#3a1a3c" /></> },
  connect_50: { sky: ["#1f4a78", "#0f1830"], rim: BLUE, draw: <Galaxy a={BLUE} b="#D6ECFF" turn={-25} /> },
  stand_50: { sky: ["#40308a", "#140f30"], rim: LILAC, draw: <><ellipse cx="52" cy="58" rx="30" ry="22" fill="#9C86E0" opacity="0.45" /><ellipse cx="70" cy="64" rx="24" ry="26" fill={ROSE} opacity="0.35" /><path d="M54 92 L57 52 H63 L66 92Z" fill={CREAM} /><path d="M58 50 L24 38 V58Z M62 50 L96 38 V58Z" fill={GOLD} opacity="0.7" /><Star x={60} y={48} s={1.2} /></> },
  explore_50: { sky: ["#8a4a36", "#26141f"], rim: PEACH, draw: <Galaxy a={PEACH} b={GOLD} turn={35} /> },
  express_50: { sky: ["#7a3468", "#22102c"], rim: ROSE, draw: <Galaxy a={ROSE} b={LILAC} turn={80} /> },
  reflections_10: { sky: ["#35507a", "#171f38"], rim: CREAM, draw: <>{ring(10, 30).map(([x, y], i) => <Star key={i} x={x} y={y} s={0.75} c={i % 2 ? CREAM : GOLD} />)}<Num n={10} /></> },
  reflections_100: { sky: ["#6a4a1e", "#241830"], rim: GOLD, draw: <><circle cx="60" cy="60" r="34" fill={GOLD} opacity="0.14" /><circle cx="60" cy="60" r="34" fill="none" stroke={GOLD} strokeWidth="2" />{ring(12, 41).map(([x, y], i) => <Dot key={i} x={x} y={y} r={2.2} c={GOLD} />)}<Num n={100} c={GOLD} /></> },
  reflections_200: { sky: ["#5a2a7a", "#160c2a"], rim: CREAM, draw: <>{ring(24, 40).map(([x, y], i) => <Dot key={i} x={x} y={y} r={i % 3 ? 1.6 : 3} c={[ROSE, GOLD, MINT, BLUE][i % 4]} />)}<ellipse cx="60" cy="60" rx="32" ry="32" fill={LILAC} opacity="0.18" /><Star x={60} y={36} s={0.9} /><Num n={200} y={70} /></> },
  experiments_10: { sky: ["#2a5e58", "#12262c"], rim: MINT, draw: <><path d="M52 28 H68 M54 28 V50 L36 82 Q33 90 42 90 H78 Q87 90 84 82 L66 50 V28" fill={MINT} fillOpacity="0.15" stroke={CREAM} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" /><path d="M44 70 H76 L83 83 Q84 88 78 88 H42 Q36 88 37 83Z" fill={MINT} /><Star x={60} y={79} s={0.7} c="#12262c" /><Dot x={62} y={60} r={3} c={GOLD} /><Dot x={78} y={36} r={3} c={ROSE} /></> },
  thoughts_10: { sky: ["#4a4a70", "#1c1c34"], rim: LILAC, draw: <><path d="M60 44 C50 36 38 36 28 40 V82 C38 78 50 78 60 86 C70 78 82 78 92 82 V40 C82 36 70 36 60 44Z" fill={CREAM} /><Line d="M60 44 V86 M36 52 Q46 50 53 54 M36 62 Q46 60 53 64 M67 54 Q74 50 84 52 M67 64 Q74 62 84 62" c="#9C86E0" w={2} o={1} /><Star x={60} y={26} s={0.9} /></> },
  weekly_goal_x10: { sky: ["#5e4a26", "#241a2a"], rim: GOLD, draw: <>{[[0, 0], [1, 0], [2, 0], [3, 0], [0.5, 1], [1.5, 1], [2.5, 1], [1, 2], [2, 2], [1.5, 3]].map(([c, r], i) => <Star key={i} x={36 + c! * 16} y={84 - r! * 16} s={0.85} c={[GOLD, PEACH, ROSE, CREAM][r!]} />)}</> },
  scenarios_5: { sky: ["#3a4a80", "#181c38"], rim: LILAC, draw: <><path d="M28 76 Q60 30 92 76" fill="none" stroke={LILAC} strokeWidth="1.5" strokeDasharray="3 4" />{[[28, 76], [42, 60], [60, 53], [78, 60], [92, 76]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="8" fill="#E4DCF7" /><circle cx={x! + [6, 3, 20, -3, -6][i]!} cy={y} r="7" fill="#2c3664" opacity={i === 2 ? 0 : 0.9} /></g>)}<Star x={60} y={82} s={1} /></> },
  scenarios_10: { sky: ["#2e3a70", "#12152e"], rim: GOLD, draw: <><circle cx="60" cy="60" r="30" fill="none" stroke={LILAC} strokeOpacity="0.5" />{ring(10, 30).map(([x, y], i) => <Orb key={i} x={x} y={y} r={6} c={i % 2 ? LILAC : CREAM} />)}<Orb r={13} c={GOLD} /></> },
  decorations_1: { sky: ["#6a3a70", "#261634"], rim: ROSE, draw: <><Orb x={54} y={66} r={22} c={LILAC} /><path d="M80 26 c-6 -8 -18 -2 -12 8 l12 12 12 -12 c6 -10 -6 -16 -12 -8Z" fill={ROSE} /><Star x={32} y={36} s={0.8} /></> },
  decorations_5: { sky: ["#3a5a70", "#18223a"], rim: MINT, draw: <><Line d="M18 50 Q60 84 102 50" w={2} />{[[28, 62], [43, 71], [60, 75], [77, 71], [92, 62]].map(([x, y], i) => <Star key={i} x={x!} y={y!} s={1.1} c={[GOLD, ROSE, MINT, BLUE, PEACH][i]} />)}<path d="M64 24 A12 12 0 1 0 72 42 A10 10 0 0 1 64 24Z" fill={CREAM} /></> },
  decorations_10: { sky: ["#6a3a5a", "#241430"], rim: GOLD, draw: <><path d="M30 84 L26 44 L46 60 L60 34 L74 60 L94 44 L90 84Z" fill={GOLD} /><rect x="30" y="78" width="60" height="10" rx="3" fill={PEACH} />{[[26, 42], [60, 32], [94, 42]].map(([x, y], i) => <Dot key={i} x={x!} y={y!} r={5} c={[ROSE, BLUE, MINT][i]} />)}<Star x={60} y={66} s={0.9} c="#7a3a5a" /></> },
  decorated_all_planets: { sky: ["#3c3468", "#1a1532"], rim: GOLD, draw: <>{([[44, 44, ROSE], [76, 44, BLUE], [44, 76, PEACH], [76, 76, "#9C86E0"]] as const).map(([x, y, c]) => <g key={c}><Orb x={x} y={y} r={10} c={c} /><ellipse cx={x} cy={y} rx="16" ry="5" transform={`rotate(-20 ${x} ${y})`} fill="none" stroke={GOLD} strokeWidth="2" /></g>)}</> },
};

function Galaxy({ a, b, turn }: { a: string; b: string; turn: number }) {
  return (
    <g transform={`rotate(${turn} 60 60)`}>
      <ellipse cx="60" cy="60" rx="40" ry="18" fill={a} opacity="0.2" />
      <path d="M60 60 C72 48 92 52 96 62 M60 60 C48 72 28 68 24 58" fill="none" stroke={a} strokeWidth="6" strokeLinecap="round" />
      <path d="M60 60 C70 54 82 58 84 66 M60 60 C50 66 38 62 36 54" fill="none" stroke={b} strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="60" cy="60" rx="9" ry="7" fill="#FFF8E6" />
      <Dot x={34} y={44} c={b} /><Dot x={86} y={76} c={b} />
    </g>
  );
}

function Num({ n, c = CREAM, y = 68 }: { n: number; c?: string; y?: number }) {
  return <text x="60" y={y} textAnchor="middle" fontSize={n > 99 ? 24 : 26} fill={c} style={{ fontFamily: "var(--font-fraunces), serif" }}>{n}</text>;
}

export const MILESTONE_ART_KEYS = Object.keys(ART);

export function milestoneRim(id: string): string {
  return (ART[id] ?? ART.first_session!).rim;
}

export function MilestoneBadge({ id, locked = false, className = "size-24" }: { id: string; locked?: boolean; className?: string }) {
  const art = ART[id] ?? ART.first_session!;
  const gid = `mb-${id.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      style={locked ? { filter: "grayscale(0.92) saturate(0.6)", opacity: 0.5 } : { filter: `drop-shadow(0 6px 14px ${art.rim}66)` }}
    >
      <defs>
        <radialGradient id={gid} cx="40%" cy="30%" r="80%">
          <stop offset="0" stopColor={art.sky[0]} />
          <stop offset="1" stopColor={art.sky[1]} />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="57" fill={`url(#${gid})`} stroke={art.rim} strokeWidth="3" />
      <circle cx="60" cy="60" r="51" fill="none" stroke={art.rim} strokeOpacity="0.3" strokeWidth="1" strokeDasharray="1 5" strokeLinecap="round" />
      <g opacity="0.5"><Dot x={26} y={44} r={1.2} /><Dot x={94} y={86} r={1.2} /><Dot x={70} y={18} r={1} /><Dot x={44} y={102} r={1} /></g>
      {art.draw}
    </svg>
  );
}

export function MilestonesIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="9.5" r="6.5" />
      <path d="M8.2 14.8 7 21.5l5-2.6 5 2.6-1.2-6.7" />
      <path d="M12 6.2c.3 1.9 1.3 3 3.3 3.3-2 .3-3 1.4-3.3 3.3-.3-1.9-1.3-3-3.3-3.3 2-.3 3-1.4 3.3-3.3Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

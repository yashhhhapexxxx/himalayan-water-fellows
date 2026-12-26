import { current, heightAt, hill, peak, random, river, type Point } from "./shapes";

/** Everything is drawn on a 1600 x 1000 picture. */
export const WIDTH = 1600;
export const HEIGHT = 1000;

const peaks = [
  peak(210, 392, 290, 660, 5),
  peak(545, 424, 270, 660, 17),
  peak(1440, 340, 320, 660, 23),
  peak(812, 352, 320, 660, 9),
  peak(1120, 226, 430, 660, 41),
];
const snowBehind: Point[] = [[0, 440], [90, 470], [370, 396], [470, 460], [690, 380], [800, 440], [960, 372], [1280, 330], [1390, 420], [1600, 372]];

const ridgeFar: Point[] = [[0, 540], [180, 500], [380, 560], [600, 520], [820, 590], [1040, 540], [1280, 500], [1460, 540], [1600, 500]];
const ridgeMid: Point[] = [[0, 560], [200, 590], [420, 560], [640, 640], [820, 672], [980, 630], [1200, 560], [1420, 580], [1600, 540]];
const valley: Point[] = [[0, 700], [500, 720], [800, 700], [1100, 710], [1600, 690]];
const leftHill: Point[] = [[0, 560], [150, 576], [330, 640], [480, 716], [610, 800], [700, 900], [760, 1010]];
const rightHill: Point[] = [[840, 1010], [880, 900], [960, 800], [1060, 716], [1190, 644], [1330, 590], [1470, 566], [1600, 540]];

const TERRACES = ["#7f9a4a", "#a9a24a", "#8ca653", "#c39a45", "#6f8f46", "#93a950", "#b99442", "#7a974a"];
/** Upper edge of terrace k at x. */
const terraceY = (k: number, x: number) =>
  668 + k * 44 + Math.sin(x / 130 + k * 0.9) * 9 - (x - 1200) * (0.1 - k * 0.012);
const terrace = (k: number) => {
  let d = "";
  for (let x = 840; x <= 1600; x += 40) d += `${d ? "L" : "M"}${x} ${Math.round(terraceY(k, x))}`;
  return d;
};

const stream: [number, number, number][] = [
  [812, 690, 10],
  [842, 730, 20],
  [790, 784, 34],
  [828, 850, 62],
  [776, 924, 108],
  [820, 1010, 190],
];

/** Rows of trees on the forest slope, back to front. */
const rand = random(77);
const forest = [0, 1, 2, 3].flatMap((row) =>
  Array.from({ length: 17 }, (_, i) => {
    const x = i * 46 + rand() * 34 - 20;
    const y = heightAt(leftHill, Math.max(1, x)) + 34 + row * 66 + rand() * 20;
    const size = 74 + row * 30 + rand() * 30;
    return { x, y, size, kind: Math.floor(rand() * 3), row };
  }),
).filter((t) => t.x < 560 + t.row * 20 && t.y < 1010);
const FOREST_TONES = ["#4a7058", "#3b6049", "#2f523e", "#254535"];

const upperTrees = Array.from({ length: 15 }, (_, i) => {
  const x = 1130 + i * 33 + rand() * 12;
  return { x, y: heightAt(rightHill, x) + 22 + rand() * 22, size: 60 + rand() * 30, kind: i % 3 };
});

const shrubs: [number, number, number, string][] = [
  [690, 706, 26, "#5d8049"], [724, 700, 20, "#6f9152"], [900, 712, 24, "#5d8049"], [936, 704, 30, "#4d7142"], [1000, 706, 34, "#5d8049"],
  [650, 748, 34, "#4d7142"], [866, 752, 28, "#4d7142"], [896, 828, 44, "#3f6238"], [716, 826, 36, "#3f6238"], [660, 838, 52, "#365732"], [862, 868, 34, "#4d7142"],
];

const houses: [x: number, y: number, size: number][] = [
  [1160, 690, 92],
  [1262, 662, 100],
  [1376, 644, 92],
  [1232, 742, 124],
  [1392, 716, 128],
];

const svg = {
  viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
  preserveAspectRatio: "xMidYMax slice",
  "aria-hidden": true,
  focusable: false,
  className: "absolute inset-0 h-full w-full",
} as const;

/**
 * The project's mountain: one Himalayan valley, drawn in layers so that
 * [data-depth] layers can shift against each other. Decoration and place only: it explains no process.
 */
export function MountainScene({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={`mountain ${className}`}>
      <div data-depth="0.1" className="absolute inset-0">
        <svg {...svg}>
          <defs>
            <linearGradient id="m-haze" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e9efe6" stopOpacity="0" />
              <stop offset="1" stopColor="#e4ece6" />
            </linearGradient>
            <radialGradient id="m-sun">
              <stop offset="0" stopColor="#fffaf0" />
              <stop offset=".12" stopColor="#fff0cd" stopOpacity=".9" />
              <stop offset=".45" stopColor="#f6e3b8" stopOpacity=".45" />
              <stop offset="1" stopColor="#f0e2c0" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="900" cy="330" r="620" fill="url(#m-sun)" />
          <path d={hill(snowBehind, { seed: 31, rough: 9, step: 16 })} fill="#cfdedb" />
          {peaks.map((p, i) => (
            <g key={i}>
              <path d={p.lit} fill="#f6f8f3" />
              <path d={p.shade} fill="#a5bcc0" />
              <path d={p.litRibs} fill="#d3dfdc" />
              <path d={p.litRock} fill="#b3c4c4" />
              <path d={p.shadeRibs} fill="#849fa6" />
              <path d={p.shadeLight} fill="#c3d2d2" />
            </g>
          ))}
          <rect y="400" width={WIDTH} height="250" fill="url(#m-haze)" />
        </svg>
      </div>

      <div data-depth="0.22" className="absolute inset-0">
        <svg {...svg}>
          <path d={hill(ridgeFar, { seed: 4, rough: 5, trees: 9, step: 8 })} fill="#9db8ac" />
        </svg>
      </div>
      <div className="mist mist-a" />

      <div data-depth="0.36" className="absolute inset-0">
        <svg {...svg}>
          <path d={hill(ridgeMid, { seed: 6, rough: 5, trees: 15, step: 9 })} fill="#6d9280" />
        </svg>
      </div>
      <div className="mist mist-b" />

      <div data-depth="0.55" className="absolute inset-0">
        <svg {...svg}>
          <defs>
            <clipPath id="m-right">
              <path d={hill(rightHill, { rough: 0 })} />
            </clipPath>
            <linearGradient id="m-right-shade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#1f3b2d" stopOpacity=".55" />
              <stop offset=".35" stopColor="#1f3b2d" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="m-left" x1="0" y1="0" x2="1" y2=".5">
              <stop offset="0" stopColor="#2f5038" />
              <stop offset="1" stopColor="#6d8d4b" />
            </linearGradient>
            <linearGradient id="m-valley" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#a3b77c" />
              <stop offset="1" stopColor="#4f6e3a" />
            </linearGradient>
          </defs>
          <path d={hill(valley, { rough: 2, step: 40 })} fill="url(#m-valley)" />

          {/* valley floor: small fields, a footpath, scattered shrubs */}
          {["#b9bf6a", "#8fae5c", "#cfae5a", "#7d9f50", "#a7b75f"].map((fill, i) => (
            <path key={fill} d={`M${560 + i * 26} ${738 + i * 26}q150 -${20 - i * 3} ${250 - i * 22} ${i * 3}l-14 20q-130 -10 -${222 - i * 20} 2z`} fill={fill} opacity=".8" />
          ))}
          {["#8fae5c", "#c5b562", "#9ab35c"].map((fill, i) => (
            <path key={fill} d={`M${880 + i * 8} ${742 + i * 24}q90 -14 ${180 - i * 34} -${6 + i * 4}l-24 22q-80 -4 -${150 - i * 26} 4z`} fill={fill} opacity=".85" />
          ))}
          {shrubs.map(([x, y, w, tone], i) => (
            <use key={i} href="#bush" x={x} y={y} width={w} height={w * 0.6} color={tone} />
          ))}

          {/* right slope: woodland, village, terraces, road */}
          <path d={hill(rightHill, { rough: 3, seed: 12 })} fill="#5d7d44" />
          {upperTrees.map((t, i) => (
            <use key={i} href={`#deodar-${t.kind}`} x={t.x - t.size / 4} y={t.y - t.size} width={t.size / 2} height={t.size} color={i % 2 ? "#3f6549" : "#355a42"} />
          ))}
          <g clipPath="url(#m-right)">
            {TERRACES.map((fill, k) => (
              <g key={k}>
                <path d={`${terrace(k)}L1600 1000L840 1000Z`} fill={fill} />
                <path d={terrace(k)} fill="none" stroke="#566445" strokeWidth={7 + k} />
                <path d={terrace(k)} fill="none" stroke="#dfe0a8" strokeWidth="2" opacity=".6" transform="translate(0 -5)" />
                {k > 1 && (
                  <path d={terrace(k)} fill="none" stroke={k % 2 ? "#4c6a34" : "#7c6a2c"} strokeWidth="9" strokeDasharray="3 13" opacity=".55" transform="translate(0 24)" />
                )}
              </g>
            ))}
            <path d="M1610 742C1500 758 1400 776 1300 782S1120 800 1110 834S1260 872 1390 880S1560 910 1620 960" fill="none" stroke="#6f6a58" strokeWidth="32" />
            <path d="M1610 738C1500 754 1400 772 1300 778S1120 796 1110 830S1260 868 1390 876S1560 906 1620 956" fill="none" stroke="#c9c2ae" strokeWidth="24" />
            <path d="M1610 738C1500 754 1400 772 1300 778S1120 796 1110 830S1260 868 1390 876S1560 906 1620 956" fill="none" stroke="#efeadb" strokeWidth="2" strokeDasharray="16 14" />
            <rect x="840" y="540" width="760" height="460" fill="url(#m-right-shade)" />
          </g>
          {houses.map(([x, y, size], i) => (
            <use key={i} href="#house" x={x - size / 2} y={y - size * 0.75} width={size} height={size * 0.75} />
          ))}

          {/* forest slope */}
          <path d={hill(leftHill, { rough: 3, seed: 2 })} fill="url(#m-left)" />
          {forest.map((t, i) => (
            <use key={i} href={`#deodar-${t.kind}`} x={Math.round(t.x - t.size / 4)} y={Math.round(t.y - t.size)} width={Math.round(t.size / 2)} height={Math.round(t.size)} color={FOREST_TONES[t.row]} />
          ))}

          {/* stream */}
          <path d={river(stream.map(([x, y, w], i) => [x + (i % 2 ? 4 : -4), y, w * 1.42 + 10]))} fill="#5f7a45" />
          <path d={river(stream.map(([x, y, w], i) => [x + (i % 2 ? -3 : 3), y, w * 1.2 + 5]))} fill="#a9aa92" />
          <path d={river(stream)} fill="#1e7fa8" />
          <path d={river(stream.map(([x, y, w]) => [x - w * 0.16, y, w * 0.42]))} fill="#3e9cc2" opacity=".7" />
          {[-0.3, -0.05, 0.2, 0.36].map((offset, i) => (
            <path key={offset} className="flow" style={{ animationDuration: `${5 + i}s` }} d={current(stream, offset)} fill="none" stroke="#d9eef5" strokeWidth={2 + (i % 2)} strokeLinecap="round" strokeDasharray={`${14 + i * 6} ${46 + i * 9}`} />
          ))}
          {[[742, 800, 30], [872, 812, 26], [700, 884, 46], [884, 900, 50], [650, 960, 64], [784, 880, 22], [818, 768, 16], [772, 756, 14], [862, 846, 20], [724, 850, 22], [716, 920, 34], [906, 936, 40], [600, 990, 58], [930, 986, 56]].map(([x, y, w]) => (
            <use key={`${x}-${y}`} href="#rock" x={x - w / 2} y={y - w * 0.4} width={w} height={w * 0.6} />
          ))}
        </svg>
      </div>
      <div className="mist mist-c" />
      {children}

      <div data-depth="0.9" className="absolute inset-0">
        <svg {...svg}>
          <path d={hill([[860, 1000], [920, 962], [1060, 936], [1240, 948], [1600, 910]], { seed: 9, rough: 4, step: 18 })} fill="#2c4a34" />
          <use href="#spring" x="912" y="800" width="230" height="166" />
          <path d={hill([[0, 850], [200, 880], [420, 946], [640, 1000]], { seed: 3, rough: 5, step: 16 })} fill="#1f3b2d" />
          <path d={hill([[1080, 1000], [1240, 960], [1420, 930], [1600, 880]], { seed: 5, rough: 6, step: 16 })} fill="#1f3b2d" />
          {[[330, 900, 90], [470, 936, 70], [1130, 936, 74], [1290, 918, 96], [890, 938, 58]].map(([x, y, w]) => (
            <use key={x} href="#fern" x={x} y={y} width={w} height={w * 0.67} color={x === 1290 ? "#4c6b3a" : "#3b5a3a"} />
          ))}
        </svg>
      </div>
      <div data-depth="1.1" className="absolute inset-0">
        <svg {...svg}>
          <g className="sway"><use href="#deodar-0" x="-60" y="548" width="206" height="412" color="#18301f" /></g>
          <g className="sway sway-b"><use href="#deodar-1" x="92" y="650" width="160" height="320" color="#1d3a28" /></g>
          <g className="sway sway-b"><use href="#burans" x="1330" y="640" width="290" height="320" /></g>
        </svg>
      </div>
    </div>
  );
}

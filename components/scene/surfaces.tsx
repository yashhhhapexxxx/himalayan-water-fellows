import { hill, random } from "./shapes";

export type Surface = "forest" | "field" | "road" | "roof";

const rand = random(44);
const litter = Array.from({ length: 46 }, () => [Math.round(rand() * 400), Math.round(400 + rand() * 90), Math.round(rand() * 180), Math.floor(rand() * 3)]);
/** Slate courses on a roof seen from above the eaves: rows get deeper and wider towards us. */
const courses = [250, 272, 298, 328, 364, 406, 456, 512];
const roofEdge = (y: number) => ({ left: 96 - (y - 250) * 0.62, right: 304 + (y - 250) * 0.62 });
const slates = courses.slice(0, -1).flatMap((y, row) => {
  const top = roofEdge(y);
  const low = roofEdge(courses[row + 1]);
  const count = 9;
  const at = (e: typeof top, t: number) => Math.round(e.left + (e.right - e.left) * t);
  return Array.from({ length: count + (row % 2) }, (_, i) => {
    const t0 = Math.max(0, (i - (row % 2) / 2) / count);
    const t1 = Math.min(1, (i + 1 - (row % 2) / 2) / count);
    const dip = Math.round(rand() * 5);
    return { d: `M${at(top, t0)} ${y}L${at(top, t1)} ${y}L${at(low, t1) - 2} ${courses[row + 1] + dip}L${at(low, t0) + 1} ${courses[row + 1] + dip}Z`, tone: Math.floor(rand() * 5) };
  });
}).reverse();

const ground: Record<Surface, React.ReactNode> = {
  forest: (
    <>
      <path d={hill([[0, 330], [200, 300], [400, 340]], { base: 500, trees: 34, step: 12, seed: 3 })} fill="#5f8a72" />
      {[[-30, 60, 0, "#3b6049"], [110, 96, 2, "#33573f"], [250, 40, 1, "#3b6049"], [30, 130, 1, "#234434"], [300, 120, 0, "#234434"]].map(([x, y, k, c]) => (
        <use key={`${x}`} href={`#deodar-${k}`} x={x} y={y} width="150" height="300" color={`${c}`} />
      ))}
      <path d={hill([[0, 396], [160, 380], [400, 402]], { base: 500, seed: 8, step: 20 })} fill="#4a4a2a" />
      {litter.map(([x, y, turn, tone], i) => (
        <ellipse key={i} cx={x} cy={y} rx="11" ry="3" transform={`rotate(${turn} ${x} ${y})`} fill={["#8c6a33", "#6e8b3d", "#a9803f"][tone]} />
      ))}
      <use href="#fern" x="20" y="350" width="96" height="64" color="#7fa04a" />
      <use href="#fern" x="290" y="362" width="84" height="56" color="#6e8b3d" />
    </>
  ),
  field: (
    <>
      <path d={hill([[0, 270], [220, 230], [400, 262]], { base: 500, trees: 16, step: 9, seed: 5 })} fill="#88a893" />
      {["#93a950", "#c39a45", "#7f9a4a", "#b08a3a"].map((fill, i) => (
        <g key={fill}>
          <path d={`M0 ${296 + i * 48}C120 ${270 + i * 48} 260 ${318 + i * 48} 400 ${284 + i * 48}V500H0Z`} fill={fill} />
          <path d={`M0 ${296 + i * 48}C120 ${270 + i * 48} 260 ${318 + i * 48} 400 ${284 + i * 48}`} fill="none" stroke="#5a6844" strokeWidth={7 + i * 2} />
          <path d={`M0 ${322 + i * 48}C120 ${296 + i * 48} 260 ${344 + i * 48} 400 ${310 + i * 48}`} fill="none" stroke={i % 2 ? "#6f5a22" : "#4c6a34"} strokeWidth={12 + i * 3} strokeDasharray="3 12" opacity=".7" />
        </g>
      ))}
      <use href="#house" x="236" y="176" width="140" height="105" />
    </>
  ),
  road: (
    <>
      <path d={hill([[0, 220], [180, 262], [400, 190]], { base: 500, trees: 22, step: 10, seed: 6 })} fill="#7d9f8c" />
      <path d="M0 330C90 300 260 290 400 250V500H0Z" fill="#6f8f46" />
      <use href="#deodar-1" x="292" y="70" width="110" height="220" color="#33573f" />
      <path d="M30 500C60 410 330 400 250 340S180 300 330 262l24 4C240 306 300 318 344 356S330 440 330 500Z" fill="#6f6a58" />
      <path d="M44 500C76 412 336 402 256 342S186 302 332 264l16 2C230 306 290 318 332 356S318 440 316 500Z" fill="#c9c2ae" />
      <path d="M180 500C190 430 330 410 296 352S214 306 338 266" fill="none" stroke="#fffdf4" strokeWidth="4" strokeDasharray="20 16" />
      <use href="#rock" x="10" y="410" width="76" height="46" />
      <use href="#bush" x="336" y="392" width="90" height="54" color="#4d7142" />
    </>
  ),
  roof: (
    <>
      <path d={hill([[0, 250], [200, 214], [400, 246]], { base: 500, trees: 18, step: 9, seed: 7 })} fill="#88a893" />
      <use href="#burans" x="-50" y="110" width="190" height="210" />
      <use href="#house" x="286" y="150" width="120" height="90" />
      <path d="M96 250h208l166 262H-70z" fill="#2f3a3e" />
      {slates.map(({ d, tone }, i) => (
        <path key={i} d={d} fill={["#5d6c72", "#4e5c62", "#6a797f", "#56656b", "#62706f"][tone]} stroke="#2f3a3e" strokeWidth="1.5" />
      ))}
      <path d="M88 243h224l5 14H83z" fill="#8b999c" />
      <path d="M128 243v14m44-14v14m44-14v14m44-14v14" stroke="#5d6c72" strokeWidth="2" />
    </>
  ),
};

/** A close view of one surface. The drop above it is the module's question, not an answer. */
export function SurfaceArt({ surface, delay = 0, sky = false, className = "" }: { surface: Surface; delay?: number; /** Keep the sky and the drop when the frame is wide */ sky?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio={sky ? "xMidYMin slice" : "xMidYMax slice"} className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="s-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9c4c1" />
          <stop offset=".55" stopColor="#e6ede4" />
        </linearGradient>
      </defs>
      <rect width="400" height="500" fill="url(#s-sky)" />
      {ground[surface]}
      <g className="tile-drop" style={{ animationDelay: `${delay}s` }}>
        <path d="M200 44c18 28 27 42 27 56a27 27 0 0 1-54 0c0-14 9-28 27-56z" fill="#1e7fa8" stroke="#fff" strokeWidth="4" />
        <path d="M186 100a15 15 0 0 0 12 15" fill="none" stroke="#d9eef5" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

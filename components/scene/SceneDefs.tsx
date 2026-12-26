import { deodar, random, stoneWall } from "./shapes";

const trees = [deodar(3), deodar(11), deodar(29)];

const rand = random(8);
/** Burans flowers grow in round trusses at the branch ends. */
const trusses = Array.from({ length: 30 }, () => {
  const angle = rand() * Math.PI * 2;
  const reach = Math.pow(rand(), 0.42);
  const x = 100 + Math.cos(angle) * reach * 84;
  const y = 76 + Math.sin(angle) * reach * 56;
  const size = 3.2 + rand() * 1.6;
  return Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + rand();
    const spread = i ? size * 0.95 : 0;
    return { x: (x + Math.cos(a) * spread).toFixed(1), y: (y + Math.sin(a) * spread * 0.8).toFixed(1), r: (size * 0.72).toFixed(1), top: Math.sin(a) < -0.2 };
  });
});
const leaves = Array.from({ length: 80 }, () => {
  const a = rand() * Math.PI * 2;
  const reach = Math.sqrt(rand());
  return { x: Math.round(100 + Math.cos(a) * reach * 80), y: Math.round(76 + Math.sin(a) * reach * 52), turn: Math.round(rand() * 180), light: rand() > 0.5 };
});

const wall = stoneWall(14, 58, 236, [18, 20, 19, 22, 20], 21);
const STONES = ["#8f9a93", "#7b867f", "#a3aca2", "#6d7872"];

/** Shapes reused by every drawing on the page. Rendered once, in the layout. */
export function SceneDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <defs>
        {trees.map((tree, i) => (
          <symbol key={i} id={`deodar-${i}`} viewBox="0 0 100 200">
            <path d="M47 170h6l2 30h-10z" fill="#4a3a2b" />
            <path d={tree.body} fill="currentColor" />
            <path d={tree.light} fill="#d9e6a4" opacity=".16" />
          </symbol>
        ))}

        <symbol id="house" viewBox="0 0 200 150">
          <path d="M20 146h166l8 4H12z" fill="#22312a" opacity=".35" />
          {/* side wall, front wall */}
          <path d="M22 72l44-26v98l-44-6z" fill="#b9b8aa" />
          <path d="M66 62h116v82H66z" fill="#f1efe4" />
          <path d="M66 122h116v22H66z" fill="#8d8f86" />
          <path d="M66 130h30m8 0h34m10 0h34M80 122v8m40-8v8m36-8v8M74 137h40m14 0h44" stroke="#6c7069" strokeWidth="1.5" />
          {/* balcony and openings */}
          <path d="M78 74h22v22H78zM112 74h22v22h-22zM146 74h22v22h-22z" fill="#5d3f28" />
          <path d="M89 74v22M123 74v22M157 74v22" stroke="#c98a2b" strokeWidth="2.5" />
          <path d="M70 100h108v5H70z" fill="#7a5230" />
          <path d="M72 88v12m9-12v12m9-12v12m9-12v12m9-12v12m9-12v12m9-12v12m9-12v12m9-12v12m9-12v12m9-12v12M70 88h108" stroke="#8f6338" strokeWidth="2" />
          <path d="M112 112h20v32h-20z" fill="#4b3322" />
          <path d="M34 84l14-6v18l-14 4z" fill="#5d3f28" />
          {/* slate roof */}
          <path d="M46 14h112l36 52H58z" fill="#4b585c" />
          <path d="M46 14L10 74l12 2 40-30z" fill="#364246" />
          <path d="M50 26h117M54 39h122M57 52h128" stroke="#2f3a3e" strokeWidth="2" />
          <path d="M70 14l5 12m18-12l6 12m18-12l7 12m-52 0l5 13m22-13l6 13m22-13l7 13m18-13l8 13m-92 0l4 13m24-13l6 13m24-13l7 13m20-13l8 13" stroke="#364246" strokeWidth="1.5" />
          <path d="M46 14h112l2 4H48z" fill="#7d8b8e" />
        </symbol>

        <symbol id="burans" viewBox="0 0 200 220">
          <path d="M96 218c2-46-4-70-26-96M100 218c0-50 6-84 34-106M98 170c-14-18-30-26-44-28M104 160c12-20 26-28 42-30" stroke="#4a3a2f" strokeWidth="8" fill="none" strokeLinecap="round" />
          <path d="M22 92c-14-26 6-48 26-48 6-24 40-34 58-20 24-12 50 4 52 24 24 4 32 32 16 48 2 22-26 34-44 24-16 14-40 12-52 0-22 12-52 0-56-28z" fill="#2f5136" />
          <path d="M40 66c12-20 34-26 52-18 20-16 46-6 54 10-20-6-34-2-46 8-20-8-40-8-60 0z" fill="#4c7345" opacity=".7" />
          {leaves.map((l, i) => (
            <ellipse key={i} cx={l.x} cy={l.y} rx="7" ry="2.4" transform={`rotate(${l.turn} ${l.x} ${l.y})`} fill={l.light ? "#5f8650" : "#24422c"} />
          ))}
          {trusses.map((truss, i) => (
            <g key={i}>
              {truss.map((f, j) => (
                <circle key={j} cx={f.x} cy={f.y} r={f.r} fill={f.top ? "#e2657a" : j % 2 ? "#c2334d" : "#a82840"} />
              ))}
            </g>
          ))}
        </symbol>

        {/* Stone spring outlet (dhara): a dry-stone wall set into the slope, with a carved spout and trough */}
        <symbol id="spring" viewBox="0 0 264 190">
          <path d="M0 176C-2 100 6 52 40 40c50-20 130-22 184-2 34 14 42 60 40 138z" fill="#3f5f38" />
          <path d="M12 56h240v106H12z" fill="#454f4b" />
          {wall.map((s, i) => (
            <path key={i} d={s.d} fill={STONES[s.tone]} />
          ))}
          <path d="M4 64c10-22 40-30 70-28 40-12 90-10 120 0 30-2 56 8 66 26-14-2-20 4-28 4-10-8-20 4-32 0s-22 4-34-2-26 6-40 0-22 6-34 2-22 4-34 0-20 6-30 2-16 0-24-4z" fill="#5c7f3f" />
          <path d="M20 52c20-14 60-14 90-12 40-10 90-4 124 10-40-6-80-10-120-4-34-4-66-2-94 6z" fill="#86a552" />
          <path d="M104 84h56v30h-56z" fill="#2b3437" />
          <path d="M112 92h40l7 20h-54z" fill="#c4c9bd" />
          <path d="M118 94h28l3 10h-34z" fill="#5e6965" />
          <path d="M121 108c-4 18-5 32-4 46h30c1-14 0-28-4-46z" fill="#1e7fa8" />
          <path d="M126 110c-3 16-3 30-2 44h8c-1-16 0-30 1-44z" fill="#8cc6dc" />
          <path className="flow-fast" d="M124 110l-2 42M139 110l3 42" stroke="#e6f4f8" strokeWidth="2.5" strokeDasharray="9 11" fill="none" />
          <path d="M66 148h132l10 34H56z" fill="#9aa49b" />
          <path d="M66 148h132l2 6H64z" fill="#c4c9bd" />
          <path d="M76 154h112l5 14H71z" fill="#1e7fa8" />
          <path d="M110 160h42M84 164h20m56 0h22" stroke="#cfe8f1" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M8 180c4-14 18-18 28-8 6-12 20-10 22 6zM206 182c4-16 20-18 28-6 8-8 20-2 22 8z" fill="#2c4a34" />
        </symbol>

        <symbol id="bush" viewBox="0 0 100 60">
          <path d="M4 58c-8-20 8-34 22-30 4-22 34-26 44-8 18-4 32 16 26 38z" fill="currentColor" />
          <path d="M26 28c4-22 34-26 44-8 8-2 16 2 21 8-14-4-24 0-30 8-12-10-24-10-35-8z" fill="#dce8a0" opacity=".28" />
        </symbol>

        <symbol id="rock" viewBox="0 0 100 60">
          <path d="M6 58C2 40 16 16 40 10c26-8 50 14 54 48z" fill="#66716e" />
          <path d="M40 10c-20 6-30 24-28 36 12-14 26-14 40-20 6-4 4-14-12-16z" fill="#98a39d" />
          <path d="M58 58c2-14 14-20 30-18 4 6 6 12 6 18z" fill="#4c5754" />
        </symbol>

        <symbol id="fern" viewBox="0 0 120 80">
          <path d="M60 80C54 50 34 30 8 26M60 80C58 44 48 20 34 4M60 80c2-38 10-58 26-74M60 80c6-30 26-46 52-50" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeDasharray="1 8" />
          <path d="M60 80C54 50 34 30 8 26M60 80C58 44 48 20 34 4M60 80c2-38 10-58 26-74M60 80c6-30 26-46 52-50" fill="none" stroke="currentColor" strokeWidth="2.5" />
        </symbol>
      </defs>
    </svg>
  );
}

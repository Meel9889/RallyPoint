// Top-down pickleball court used as faint background texture.
// Units are feet × 10: a 44 × 20 ft court with 7 ft non-volley zones.
const LEN = 440;
const WID = 200;
const KITCHEN = 70;
const NET = LEN / 2;
const PAD = 24;

const line = {
  stroke: 'currentColor',
  strokeOpacity: 0.13,
  strokeWidth: 1.5,
  fill: 'none',
  vectorEffect: 'non-scaling-stroke',
};

function Court({ portrait, className }) {
  // Drawn landscape; the portrait variant just swaps x and y.
  const p = (x, y) => (portrait ? [y, x] : [x, y]);
  const seg = (x1, y1, x2, y2) => {
    const [a, b] = p(x1, y1);
    const [c, d] = p(x2, y2);
    return { x1: a, y1: b, x2: c, y2: d };
  };
  const [cw, ch] = p(LEN, WID);
  const [kx, ky] = p(NET - KITCHEN, 0);
  const [kw, kh] = p(KITCHEN * 2, WID);
  const [post1x, post1y] = p(NET, -12);
  const [post2x, post2y] = p(NET, WID + 12);

  return (
    <svg
      className={className}
      viewBox={`${-PAD} ${-PAD} ${cw + PAD * 2} ${ch + PAD * 2}`}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="0" y="0" width={cw} height={ch} fill="var(--rp-court)" fillOpacity="0.14" />
      <rect x={kx} y={ky} width={kw} height={kh} fill="var(--rp-court)" fillOpacity="0.12" />
      <rect x="0" y="0" width={cw} height={ch} {...line} />
      <line {...seg(NET - KITCHEN, 0, NET - KITCHEN, WID)} {...line} />
      <line {...seg(NET + KITCHEN, 0, NET + KITCHEN, WID)} {...line} />
      <line {...seg(0, WID / 2, NET - KITCHEN, WID / 2)} {...line} />
      <line {...seg(NET + KITCHEN, WID / 2, LEN, WID / 2)} {...line} />
      <line {...seg(NET, -12, NET, WID + 12)} {...line} strokeOpacity="0.2" strokeWidth="2.5" />
      <circle cx={post1x} cy={post1y} r="2.5" fill="currentColor" fillOpacity="0.22" />
      <circle cx={post2x} cy={post2y} r="2.5" fill="currentColor" fillOpacity="0.22" />
    </svg>
  );
}

export default function CourtLines() {
  return (
    <>
      <Court className="lp-court lp-court--landscape" />
      <Court portrait className="lp-court lp-court--portrait" />
    </>
  );
}

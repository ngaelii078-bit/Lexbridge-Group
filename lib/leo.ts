// Leo, plotted from catalogue positions (J2000) on the Sanson-Flamsteed projection: north up, east to the left,
// the way the constellation is printed in an atlas. Glyph sizes follow magnitude. Only the label offsets are placed by eye.

export const VIEW = { w: 1200, h: 820 };
const K = 30; // drawing units per degree
const RA0 = 10.75; // hours
const DEC0 = 17.5; // degrees

const round = (n: number) => Math.round(n * 10) / 10;

export function project(ra: number, dec: number): [number, number] {
  const x = VIEW.w / 2 - (ra - RA0) * 15 * Math.cos((dec * Math.PI) / 180) * K;
  const y = VIEW.h / 2 - (dec - DEC0) * K;
  return [round(x), round(y)];
}

export function glyphFor(mag: number) {
  if (mag < 1.5) return { points: 8, R: 27, r: 10.5 };
  if (mag < 2.7) return { points: 8, R: 18.5, r: 7.4 };
  if (mag < 3.6) return { points: 5, R: 15, r: 6 };
  if (mag < 4.1) return { points: 4, R: 11, r: 4 };
  return { points: 0, R: 3.2, r: 0 };
}

export function starPath(cx: number, cy: number, points: number, R: number, r: number) {
  const step = Math.PI / points;
  let d = "";
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? R : r;
    const a = i * step - Math.PI / 2;
    d += `${i === 0 ? "M" : "L"}${round(cx + radius * Math.cos(a))} ${round(cy + radius * Math.sin(a))}`;
  }
  return `${d}Z`;
}

type Anchor = "start" | "middle" | "end";
type Plot = { id: string; ra: number; dec: number; mag: number };
export type FigureStar = Plot & { x: number; y: number; label: string; href: string; tag: { x: number; y: number; anchor: Anchor } };

const place = (s: Plot & { label: string; href: string; dx: number; dy: number; anchor: Anchor }): FigureStar => {
  const [x, y] = project(s.ra, s.dec);
  return { id: s.id, ra: s.ra, dec: s.dec, mag: s.mag, x, y, label: s.label, href: s.href, tag: { x: x + s.dx, y: y + s.dy, anchor: s.anchor } };
};

// The nine stars of the figure. Regulus is LexBridge; the other eight are the eight services.
export const FIGURE: FigureStar[] = [
  place({ id: "alpha", ra: 10.1394, dec: 11.967, mag: 1.36, label: "LexBridge", href: "/start#inquiry-form", dx: 0, dy: 68, anchor: "middle" }),
  place({ id: "eta", ra: 10.1222, dec: 16.763, mag: 3.48, label: "E-commerce", href: "/services#ecommerce", dx: 26, dy: 0, anchor: "start" }),
  place({ id: "gamma", ra: 10.3328, dec: 19.842, mag: 2.01, label: "Air and sea freight", href: "/services#international-freight", dx: 24, dy: -22, anchor: "start" }),
  place({ id: "zeta", ra: 10.2781, dec: 23.417, mag: 3.43, label: "Warehousing", href: "/services#warehousing", dx: -24, dy: 0, anchor: "end" }),
  place({ id: "mu", ra: 9.8794, dec: 26.007, mag: 3.88, label: "Mailroom", href: "/services#mailroom", dx: 20, dy: -4, anchor: "start" }),
  place({ id: "epsilon", ra: 9.7642, dec: 23.774, mag: 2.97, label: "International courier", href: "/services#international-courier", dx: 24, dy: 42, anchor: "middle" }),
  place({ id: "delta", ra: 11.235, dec: 20.524, mag: 2.56, label: "Courier", href: "/services#nationwide-courier", dx: 0, dy: -36, anchor: "middle" }),
  place({ id: "beta", ra: 11.8178, dec: 14.572, mag: 2.14, label: "Customs clearing", href: "/services#customs", dx: -22, dy: 40, anchor: "start" }),
  place({ id: "theta", ra: 11.2372, dec: 15.43, mag: 3.33, label: "Dedicated transport", href: "/services#dedicated-transport", dx: 22, dy: -26, anchor: "start" }),
];

const byId = Object.fromEntries(FIGURE.map((s) => [s.id, s]));

// Drawn in this order: out from Regulus, round the mane, along the back, and home to Regulus.
const ORDER: [string, string][] = [
  ["alpha", "eta"], ["eta", "gamma"], ["gamma", "zeta"], ["zeta", "mu"], ["mu", "epsilon"],
  ["gamma", "delta"], ["delta", "beta"], ["beta", "theta"], ["theta", "delta"], ["theta", "alpha"],
];

export const LINES = ORDER.map(([from, to]) => {
  const a = byId[from];
  const b = byId[to];
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const gapA = glyphFor(a.mag).R + 9;
  const gapB = glyphFor(b.mag).R + 9;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  return { from, to, x1: round(a.x + ux * gapA), y1: round(a.y + uy * gapA), x2: round(b.x - ux * gapB), y2: round(b.y - uy * gapB) };
});

// Fainter stars of the same field. They are not part of the figure and carry no gold.
const FIELD_PLOTS: Plot[] = [
  { id: "omicron", ra: 9.6858, dec: 9.892, mag: 3.52 },
  { id: "iota", ra: 11.3989, dec: 10.529, mag: 4.0 },
  { id: "sigma", ra: 11.3522, dec: 6.029, mag: 4.05 },
  { id: "kappa", ra: 9.4108, dec: 26.182, mag: 4.47 },
  { id: "54", ra: 10.9269, dec: 24.75, mag: 4.3 },
  { id: "72", ra: 11.2533, dec: 23.095, mag: 4.56 },
  { id: "93", ra: 11.8, dec: 20.219, mag: 4.5 },
  { id: "chi", ra: 11.0836, dec: 7.336, mag: 4.62 },
  { id: "psi", ra: 9.7289, dec: 14.022, mag: 5.36 },
  { id: "53", ra: 10.8208, dec: 10.545, mag: 5.3 },
];

export const FIELD = FIELD_PLOTS.map((s) => {
  const [x, y] = project(s.ra, s.dec);
  return { ...s, x, y };
});

// The flaw: 54 Leonis was first plotted off its grid, then struck out and moved in pen.
const corrected = FIELD.find((s) => s.id === "54")!;
export const CORRECTION = { wrongX: round(corrected.x + 31), wrongY: round(corrected.y + 17), x: corrected.x, y: corrected.y };

// Graticule: a meridian every 20 minutes of right ascension, a parallel every 5 degrees.
export const MERIDIANS = Array.from({ length: 11 }, (_, i) => {
  const ra = 9 + i / 3;
  let d = "";
  for (let dec = 0; dec <= 35; dec += 2.5) {
    const [x, y] = project(ra, dec);
    d += `${dec === 0 ? "M" : "L"}${x} ${y}`;
  }
  return { d, hour: Number.isInteger(Math.round(ra * 3) / 3) };
});

export const PARALLELS = [5, 10, 15, 20, 25, 30].map((dec) => ({ dec, y: project(RA0, dec)[1] }));

const topDec = DEC0 + (VIEW.h / 2 - 34) / K;
export const HOUR_MARKS = [
  { text: "X", x: project(10, topDec)[0] },
  { text: "XI", x: project(11, topDec)[0] },
  { text: "XII", x: project(12, topDec)[0] },
];

// Degree ticks round the inside of the plate: one per degree, a longer one every fifth.
export const TICKS = (() => {
  let d = "";
  for (let x = 30; x < VIEW.w; x += 30) {
    const long = (x / 30) % 5 === 0 ? 14 : 7;
    d += `M${x} 0v${long}M${x} ${VIEW.h}v${-long}`;
  }
  // Whole degrees of declination fall at y = 5, 35, 65 and so on; every fifth degree at 35, 185, 335.
  for (let y = 5; y < VIEW.h; y += 30) {
    const long = (y - 35) % 150 === 0 ? 14 : 7;
    d += `M0 ${y}h${long}M${VIEW.w} ${y}h${-long}`;
  }
  return d;
})();

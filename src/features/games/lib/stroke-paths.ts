export type StrokePoint = { x: number; y: number };
export type Stroke = StrokePoint[];

const CANVAS = 280;

function clamp01(value: number): number {
  return Math.max(0.05, Math.min(0.95, value));
}

function pt(x: number, y: number): StrokePoint {
  return { x: clamp01(x), y: clamp01(y) };
}

/** Cubic Bezier in y-down 0..1 space. */
export function cubicBezier(p0: StrokePoint, p1: StrokePoint, p2: StrokePoint, p3: StrokePoint, steps = 16): Stroke {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return pt(
      u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    );
  });
}

function line(x1: number, y1: number, x2: number, y2: number, steps = 12): Stroke {
  return Array.from({ length: steps + 1 }, (_, i) => pt(x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps));
}

function join(...parts: Stroke[]): Stroke {
  return parts.flatMap((part, index) => (index === 0 ? part : part.slice(1)));
}

function oval(cx: number, cy: number, rx: number, ry: number, clockwise = false): Stroke {
  const top = pt(cx, cy - ry);
  const right = pt(cx + rx, cy);
  const bottom = pt(cx, cy + ry);
  const left = pt(cx - rx, cy);
  const kx = rx * 0.5523;
  const ky = ry * 0.5523;
  if (!clockwise) {
    return join(
      cubicBezier(top, pt(cx - kx, cy - ry), pt(cx - rx, cy - ky), left),
      cubicBezier(left, pt(cx - rx, cy + ky), pt(cx - kx, cy + ry), bottom),
      cubicBezier(bottom, pt(cx + kx, cy + ry), pt(cx + rx, cy + ky), right),
      cubicBezier(right, pt(cx + rx, cy - ky), pt(cx + kx, cy - ry), top),
    );
  }
  return join(
    cubicBezier(top, pt(cx + kx, cy - ry), pt(cx + rx, cy - ky), right),
    cubicBezier(right, pt(cx + rx, cy + ky), pt(cx + kx, cy + ry), bottom),
    cubicBezier(bottom, pt(cx - kx, cy + ry), pt(cx - rx, cy + ky), left),
    cubicBezier(left, pt(cx - rx, cy - ky), pt(cx - kx, cy - ry), top),
  );
}

function dist(a: StrokePoint, b: StrokePoint): number {
  const dx = (a.x - b.x) * CANVAS;
  const dy = (a.y - b.y) * CANVAS;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Even waypoints, about 8–10px apart, usually 24–36 points. */
export function resampleStroke(stroke: Stroke): Stroke {
  if (stroke.length === 0) return stroke;
  if (stroke.length === 1) return [stroke[0], stroke[0]];
  const lengths = [0];
  for (let i = 1; i < stroke.length; i += 1) lengths.push(lengths[i - 1] + dist(stroke[i - 1], stroke[i]));
  const total = lengths[lengths.length - 1] || 1;
  const count = Math.max(total < 40 ? 10 : 24, Math.min(36, Math.round(total / 9)));
  const out: Stroke = [];
  for (let i = 0; i < count; i += 1) {
    const target = (total * i) / (count - 1);
    let seg = 1;
    while (seg < lengths.length - 1 && lengths[seg] < target) seg += 1;
    const span = lengths[seg] - lengths[seg - 1] || 1;
    const t = (target - lengths[seg - 1]) / span;
    const a = stroke[seg - 1];
    const b = stroke[seg];
    out.push(pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
  }
  return out;
}

function ready(strokes: Stroke[]): Stroke[] {
  return strokes.map(resampleStroke);
}

const UPPER: Record<string, Stroke[]> = {
  A: [line(0.28, 0.82, 0.5, 0.16), line(0.5, 0.16, 0.72, 0.82), line(0.38, 0.54, 0.62, 0.54)],
  B: [
    line(0.3, 0.16, 0.3, 0.84),
    join(
      cubicBezier(pt(0.3, 0.16), pt(0.62, 0.16), pt(0.66, 0.34), pt(0.3, 0.48)),
      cubicBezier(pt(0.3, 0.48), pt(0.68, 0.5), pt(0.7, 0.84), pt(0.3, 0.84)),
    ),
  ],
  C: [cubicBezier(pt(0.72, 0.28), pt(0.62, 0.12), pt(0.28, 0.16), pt(0.26, 0.5)).concat(cubicBezier(pt(0.26, 0.5), pt(0.28, 0.84), pt(0.62, 0.88), pt(0.72, 0.72)).slice(1))],
  D: [line(0.3, 0.16, 0.3, 0.84), cubicBezier(pt(0.3, 0.16), pt(0.78, 0.16), pt(0.78, 0.84), pt(0.3, 0.84))],
  E: [line(0.32, 0.16, 0.32, 0.84), line(0.32, 0.16, 0.72, 0.16), line(0.32, 0.5, 0.64, 0.5), line(0.32, 0.84, 0.72, 0.84)],
  F: [line(0.32, 0.16, 0.32, 0.84), line(0.32, 0.16, 0.72, 0.16), line(0.32, 0.48, 0.62, 0.48)],
  G: [
    join(
      cubicBezier(pt(0.72, 0.28), pt(0.62, 0.12), pt(0.28, 0.16), pt(0.26, 0.5)),
      cubicBezier(pt(0.26, 0.5), pt(0.28, 0.84), pt(0.64, 0.88), pt(0.74, 0.62)),
      line(0.74, 0.62, 0.74, 0.5),
      line(0.74, 0.5, 0.54, 0.5),
    ),
  ],
  H: [line(0.28, 0.16, 0.28, 0.84), line(0.72, 0.16, 0.72, 0.84), line(0.28, 0.5, 0.72, 0.5)],
  I: [line(0.5, 0.16, 0.5, 0.84), line(0.36, 0.16, 0.64, 0.16), line(0.36, 0.84, 0.64, 0.84)],
  J: [join(line(0.62, 0.16, 0.62, 0.66), cubicBezier(pt(0.62, 0.66), pt(0.62, 0.86), pt(0.34, 0.86), pt(0.32, 0.68)))],
  K: [line(0.3, 0.16, 0.3, 0.84), line(0.7, 0.16, 0.3, 0.5), line(0.3, 0.5, 0.72, 0.84)],
  L: [line(0.32, 0.16, 0.32, 0.84), line(0.32, 0.84, 0.72, 0.84)],
  M: [line(0.22, 0.84, 0.22, 0.16), line(0.22, 0.16, 0.5, 0.58), line(0.5, 0.58, 0.78, 0.16), line(0.78, 0.16, 0.78, 0.84)],
  N: [line(0.28, 0.84, 0.28, 0.16), line(0.28, 0.16, 0.72, 0.84), line(0.72, 0.84, 0.72, 0.16)],
  O: [oval(0.5, 0.5, 0.26, 0.32, false)],
  P: [line(0.3, 0.16, 0.3, 0.84), cubicBezier(pt(0.3, 0.16), pt(0.7, 0.16), pt(0.7, 0.5), pt(0.3, 0.5))],
  Q: [oval(0.5, 0.48, 0.26, 0.3, false), line(0.6, 0.64, 0.76, 0.84)],
  R: [line(0.3, 0.16, 0.3, 0.84), cubicBezier(pt(0.3, 0.16), pt(0.7, 0.16), pt(0.7, 0.5), pt(0.3, 0.5)), line(0.42, 0.5, 0.72, 0.84)],
  S: [
    join(
      cubicBezier(pt(0.7, 0.28), pt(0.66, 0.12), pt(0.32, 0.14), pt(0.32, 0.34)),
      cubicBezier(pt(0.32, 0.34), pt(0.32, 0.5), pt(0.7, 0.5), pt(0.7, 0.68)),
      cubicBezier(pt(0.7, 0.68), pt(0.7, 0.88), pt(0.32, 0.88), pt(0.3, 0.72)),
    ),
  ],
  T: [line(0.24, 0.16, 0.76, 0.16), line(0.5, 0.16, 0.5, 0.84)],
  U: [join(line(0.28, 0.16, 0.28, 0.62), cubicBezier(pt(0.28, 0.62), pt(0.28, 0.86), pt(0.72, 0.86), pt(0.72, 0.62)), line(0.72, 0.62, 0.72, 0.16))],
  V: [line(0.24, 0.16, 0.5, 0.84), line(0.5, 0.84, 0.76, 0.16)],
  W: [line(0.16, 0.16, 0.32, 0.84), line(0.32, 0.84, 0.5, 0.4), line(0.5, 0.4, 0.68, 0.84), line(0.68, 0.84, 0.84, 0.16)],
  X: [line(0.26, 0.16, 0.74, 0.84), line(0.74, 0.16, 0.26, 0.84)],
  Y: [line(0.26, 0.16, 0.5, 0.5), line(0.74, 0.16, 0.5, 0.5), line(0.5, 0.5, 0.5, 0.84)],
  Z: [line(0.26, 0.16, 0.74, 0.16), line(0.74, 0.16, 0.26, 0.84), line(0.26, 0.84, 0.74, 0.84)],
};

const LOWER: Record<string, Stroke[]> = {
  a: [oval(0.46, 0.6, 0.18, 0.18, false), line(0.64, 0.44, 0.64, 0.8)],
  b: [line(0.32, 0.16, 0.32, 0.84), oval(0.5, 0.64, 0.18, 0.18, true)],
  c: [cubicBezier(pt(0.68, 0.48), pt(0.6, 0.38), pt(0.32, 0.4), pt(0.3, 0.6)).concat(cubicBezier(pt(0.3, 0.6), pt(0.32, 0.82), pt(0.6, 0.84), pt(0.68, 0.72)).slice(1))],
  d: [oval(0.46, 0.64, 0.18, 0.18, false), line(0.64, 0.16, 0.64, 0.84)],
  e: [join(line(0.3, 0.6, 0.68, 0.6), cubicBezier(pt(0.68, 0.6), pt(0.68, 0.4), pt(0.32, 0.38), pt(0.3, 0.6)), cubicBezier(pt(0.3, 0.6), pt(0.32, 0.82), pt(0.64, 0.84), pt(0.7, 0.72)))],
  f: [join(cubicBezier(pt(0.62, 0.28), pt(0.62, 0.14), pt(0.4, 0.14), pt(0.4, 0.3)), line(0.4, 0.3, 0.4, 0.84)), line(0.28, 0.46, 0.58, 0.46)],
  g: [oval(0.46, 0.56, 0.18, 0.16, false), join(line(0.64, 0.42, 0.64, 0.78), cubicBezier(pt(0.64, 0.78), pt(0.64, 0.92), pt(0.36, 0.92), pt(0.34, 0.8)))],
  h: [line(0.32, 0.16, 0.32, 0.84), join(line(0.32, 0.52, 0.48, 0.44), cubicBezier(pt(0.48, 0.44), pt(0.68, 0.42), pt(0.68, 0.62), pt(0.68, 0.84)))],
  i: [line(0.5, 0.44, 0.5, 0.84), oval(0.5, 0.28, 0.035, 0.035, false)],
  j: [join(line(0.56, 0.44, 0.56, 0.76), cubicBezier(pt(0.56, 0.76), pt(0.56, 0.92), pt(0.34, 0.92), pt(0.32, 0.8))), oval(0.56, 0.28, 0.035, 0.035, false)],
  k: [line(0.32, 0.16, 0.32, 0.84), line(0.66, 0.44, 0.32, 0.64), line(0.4, 0.6, 0.68, 0.84)],
  l: [line(0.5, 0.16, 0.5, 0.84)],
  m: [
    line(0.2, 0.44, 0.2, 0.84),
    join(cubicBezier(pt(0.2, 0.52), pt(0.34, 0.4), pt(0.46, 0.44), pt(0.46, 0.56)), line(0.46, 0.56, 0.46, 0.84)),
    join(cubicBezier(pt(0.46, 0.52), pt(0.6, 0.4), pt(0.74, 0.44), pt(0.74, 0.56)), line(0.74, 0.56, 0.74, 0.84)),
  ],
  n: [line(0.3, 0.44, 0.3, 0.84), join(cubicBezier(pt(0.3, 0.52), pt(0.48, 0.4), pt(0.68, 0.44), pt(0.68, 0.58)), line(0.68, 0.58, 0.68, 0.84))],
  o: [oval(0.5, 0.62, 0.2, 0.2, false)],
  p: [line(0.32, 0.44, 0.32, 0.92), oval(0.5, 0.6, 0.18, 0.16, true)],
  q: [oval(0.46, 0.6, 0.18, 0.16, false), line(0.64, 0.44, 0.64, 0.92)],
  r: [line(0.34, 0.44, 0.34, 0.84), cubicBezier(pt(0.34, 0.56), pt(0.42, 0.42), pt(0.62, 0.42), pt(0.68, 0.5))],
  s: [
    join(
      cubicBezier(pt(0.66, 0.5), pt(0.62, 0.4), pt(0.34, 0.4), pt(0.34, 0.54)),
      cubicBezier(pt(0.34, 0.54), pt(0.34, 0.66), pt(0.66, 0.66), pt(0.66, 0.78)),
      cubicBezier(pt(0.66, 0.78), pt(0.66, 0.9), pt(0.34, 0.9), pt(0.32, 0.8)),
    ),
  ],
  t: [line(0.5, 0.22, 0.5, 0.8), line(0.34, 0.44, 0.66, 0.44)],
  u: [join(line(0.3, 0.44, 0.3, 0.68), cubicBezier(pt(0.3, 0.68), pt(0.3, 0.86), pt(0.7, 0.86), pt(0.7, 0.68)), line(0.7, 0.68, 0.7, 0.44))],
  v: [line(0.28, 0.44, 0.5, 0.84), line(0.5, 0.84, 0.72, 0.44)],
  w: [line(0.18, 0.44, 0.32, 0.84), line(0.32, 0.84, 0.5, 0.56), line(0.5, 0.56, 0.68, 0.84), line(0.68, 0.84, 0.82, 0.44)],
  x: [line(0.3, 0.44, 0.7, 0.84), line(0.7, 0.44, 0.3, 0.84)],
  y: [line(0.28, 0.44, 0.5, 0.72), join(line(0.72, 0.44, 0.42, 0.92))],
  z: [line(0.3, 0.44, 0.7, 0.44), line(0.7, 0.44, 0.3, 0.84), line(0.3, 0.84, 0.7, 0.84)],
};

const NUMBERS: Record<string, Stroke[]> = {
  '0': [oval(0.5, 0.5, 0.22, 0.32, false)],
  '1': [join(line(0.38, 0.3, 0.5, 0.16), line(0.5, 0.16, 0.5, 0.84))],
  '2': [
    join(
      cubicBezier(pt(0.3, 0.32), pt(0.32, 0.14), pt(0.7, 0.14), pt(0.7, 0.34)),
      line(0.7, 0.34, 0.3, 0.8),
      line(0.3, 0.8, 0.74, 0.8),
    ),
  ],
  '3': [
    join(
      cubicBezier(pt(0.32, 0.24), pt(0.5, 0.1), pt(0.74, 0.18), pt(0.7, 0.36)),
      cubicBezier(pt(0.7, 0.36), pt(0.66, 0.5), pt(0.46, 0.5), pt(0.42, 0.5)),
      cubicBezier(pt(0.42, 0.5), pt(0.7, 0.5), pt(0.76, 0.68), pt(0.68, 0.82)),
      cubicBezier(pt(0.68, 0.82), pt(0.56, 0.92), pt(0.32, 0.86), pt(0.3, 0.74)),
    ),
  ],
  '4': [join(line(0.62, 0.16, 0.28, 0.58), line(0.28, 0.58, 0.76, 0.58)), line(0.62, 0.16, 0.62, 0.84)],
  '5': [line(0.34, 0.16, 0.34, 0.42), join(cubicBezier(pt(0.34, 0.46), pt(0.7, 0.42), pt(0.76, 0.7), pt(0.5, 0.84)), cubicBezier(pt(0.5, 0.84), pt(0.32, 0.86), pt(0.28, 0.74), pt(0.3, 0.68))), line(0.34, 0.16, 0.72, 0.16)],
  '6': [
    join(
      cubicBezier(pt(0.66, 0.2), pt(0.4, 0.16), pt(0.28, 0.4), pt(0.3, 0.62)),
      oval(0.5, 0.66, 0.2, 0.18, false).slice(8),
    ),
  ],
  '7': [join(line(0.28, 0.16, 0.74, 0.16), line(0.74, 0.16, 0.38, 0.84))],
  '8': [
    join(
      cubicBezier(pt(0.62, 0.22), pt(0.4, 0.12), pt(0.28, 0.28), pt(0.4, 0.42)),
      cubicBezier(pt(0.4, 0.42), pt(0.58, 0.52), pt(0.74, 0.58), pt(0.68, 0.74)),
      cubicBezier(pt(0.68, 0.74), pt(0.6, 0.9), pt(0.32, 0.88), pt(0.3, 0.7)),
      cubicBezier(pt(0.3, 0.7), pt(0.28, 0.54), pt(0.5, 0.5), pt(0.58, 0.4)),
      cubicBezier(pt(0.58, 0.4), pt(0.7, 0.3), pt(0.7, 0.22), pt(0.62, 0.22)),
    ),
  ],
  '9': [oval(0.48, 0.34, 0.18, 0.16, true), line(0.66, 0.34, 0.58, 0.84)],
  '10': [join(line(0.22, 0.3, 0.32, 0.16), line(0.32, 0.16, 0.32, 0.84)), oval(0.66, 0.5, 0.16, 0.32, false)],
};

export const PREWRITING: Record<string, Stroke[]> = {
  straight: ready([line(0.16, 0.5, 0.84, 0.5, 18)]),
  diagonal: ready([line(0.18, 0.8, 0.82, 0.2, 18)]),
  wavy: ready([
    join(
      cubicBezier(pt(0.12, 0.5), pt(0.22, 0.28), pt(0.32, 0.28), pt(0.4, 0.5)),
      cubicBezier(pt(0.4, 0.5), pt(0.5, 0.72), pt(0.6, 0.72), pt(0.68, 0.5)),
      cubicBezier(pt(0.68, 0.5), pt(0.76, 0.28), pt(0.84, 0.28), pt(0.9, 0.5)),
    ),
  ]),
  zigzag: ready([join(line(0.14, 0.7, 0.3, 0.3), line(0.3, 0.3, 0.46, 0.7), line(0.46, 0.7, 0.62, 0.3), line(0.62, 0.3, 0.78, 0.7), line(0.78, 0.7, 0.88, 0.42))]),
  curvy: ready([
    join(
      cubicBezier(pt(0.12, 0.62), pt(0.24, 0.22), pt(0.38, 0.22), pt(0.5, 0.5)),
      cubicBezier(pt(0.5, 0.5), pt(0.62, 0.78), pt(0.76, 0.78), pt(0.88, 0.38)),
    ),
  ]),
  curved: ready([cubicBezier(pt(0.16, 0.7), pt(0.28, 0.22), pt(0.72, 0.22), pt(0.84, 0.7))]),
};

export const SHAPES: Record<string, Stroke[]> = {
  circle: ready([oval(0.5, 0.5, 0.3, 0.3, false)]),
  square: ready([line(0.24, 0.24, 0.76, 0.24), line(0.76, 0.24, 0.76, 0.76), line(0.76, 0.76, 0.24, 0.76), line(0.24, 0.76, 0.24, 0.24)]),
  triangle: ready([line(0.5, 0.18, 0.8, 0.8), line(0.8, 0.8, 0.2, 0.8), line(0.2, 0.8, 0.5, 0.18)]),
  rectangle: ready([line(0.16, 0.32, 0.84, 0.32), line(0.84, 0.32, 0.84, 0.68), line(0.84, 0.68, 0.16, 0.68), line(0.16, 0.68, 0.16, 0.32)]),
  star: ready([
    join(
      line(0.5, 0.14, 0.6, 0.4),
      line(0.6, 0.4, 0.86, 0.4),
      line(0.86, 0.4, 0.66, 0.56),
      line(0.66, 0.56, 0.74, 0.84),
      line(0.74, 0.84, 0.5, 0.66),
      line(0.5, 0.66, 0.26, 0.84),
      line(0.26, 0.84, 0.34, 0.56),
      line(0.34, 0.56, 0.14, 0.4),
      line(0.14, 0.4, 0.4, 0.4),
      line(0.4, 0.4, 0.5, 0.14),
    ),
  ]),
  heart: ready([
    join(
      cubicBezier(pt(0.5, 0.34), pt(0.5, 0.18), pt(0.22, 0.16), pt(0.22, 0.4)),
      cubicBezier(pt(0.22, 0.4), pt(0.22, 0.58), pt(0.5, 0.78), pt(0.5, 0.84)),
      cubicBezier(pt(0.5, 0.84), pt(0.5, 0.78), pt(0.78, 0.58), pt(0.78, 0.4)),
      cubicBezier(pt(0.78, 0.4), pt(0.78, 0.16), pt(0.5, 0.18), pt(0.5, 0.34)),
    ),
  ]),
};

export function letterStrokes(letter: string): Stroke[] {
  const raw = UPPER[letter] ?? LOWER[letter] ?? UPPER[letter.toUpperCase()] ?? PREWRITING.straight;
  return ready(raw);
}

export function numberStrokes(value: string): Stroke[] {
  return ready(NUMBERS[value] ?? NUMBERS['1']);
}

export const PICTURE_WORDS: Record<string, string> = {
  A: 'Apple',
  B: 'Ball',
  C: 'Cat',
  D: 'Dog',
  E: 'Egg',
  F: 'Fish',
  G: 'Grapes',
  H: 'Hat',
  I: 'Ice',
  J: 'Jam',
  K: 'Kite',
  L: 'Leaf',
  M: 'Milk',
  N: 'Nest',
  O: 'Orange',
  P: 'Pear',
  Q: 'Queen',
  R: 'Rain',
  S: 'Sun',
  T: 'Train',
  U: 'Umbrella',
  V: 'Van',
  W: 'Water',
  X: 'Fox',
  Y: 'Yoghurt',
  Z: 'Zebra',
};

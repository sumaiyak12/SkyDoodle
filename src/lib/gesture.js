const N = 64; // points per normalized stroke
const SIZE = 250; // normalized bounding size

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function pathLength(p) {
  let d = 0;
  for (let i = 1; i < p.length; i++) d += dist(p[i - 1], p[i]);
  return d;
}

function resample(pts, n = N) {
  const I = pathLength(pts) / (n - 1);
  const src = pts.map((p) => ({ ...p }));
  const out = [{ ...src[0] }];
  let D = 0;
  for (let i = 1; i < src.length; i++) {
    const d = dist(src[i - 1], src[i]);
    if (d > 0 && D + d >= I) {
      const t = (I - D) / d;
      const q = {
        x: src[i - 1].x + t * (src[i].x - src[i - 1].x),
        y: src[i - 1].y + t * (src[i].y - src[i - 1].y),
      };
      out.push(q);
      src.splice(i, 0, q);
      D = 0;
    } else {
      D += d;
    }
  }
  while (out.length < n) out.push({ ...src[src.length - 1] });
  return out.slice(0, n);
}

function centroid(p) {
  const c = p.reduce((a, q) => ({ x: a.x + q.x, y: a.y + q.y }), { x: 0, y: 0 });
  return { x: c.x / p.length, y: c.y / p.length };
}

// resample -> rotate -> scale -> center, so size, position and angle don't matter
function normalize(pts) {
  let p = resample(pts);
  let c = centroid(p);
  const angle = Math.atan2(c.y - p[0].y, c.x - p[0].x);
  const cos = Math.cos(-angle), sin = Math.sin(-angle);
  p = p.map((q) => ({
    x: (q.x - c.x) * cos - (q.y - c.y) * sin + c.x,
    y: (q.x - c.x) * sin + (q.y - c.y) * cos + c.y,
  }));
  const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-6);
  p = p.map((q) => ({ x: (q.x * SIZE) / size, y: (q.y * SIZE) / size }));
  c = centroid(p);
  return p.map((q) => ({ x: q.x - c.x, y: q.y - c.y }));
}

function distanceAtBestAngle(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += dist(a[i], b[i]);
  return d / a.length;
}

// ---------- template shapes ----------
const poly = (v) => v.map(([x, y]) => ({ x, y }));
const param = (fn, n = 80) => Array.from({ length: n + 1 }, (_, i) => fn((i / n) * Math.PI * 2));

const SHAPES = {
  circle: param((t) => ({ x: Math.cos(t), y: Math.sin(t) })),
  triangle: poly([[0, -1], [0.87, 0.5], [-0.87, 0.5], [0, -1]]),
  star: (() => {
    const v = Array.from({ length: 5 }, (_, k) => {
      const a = ((-90 + 72 * k) * Math.PI) / 180;
      return { x: Math.cos(a), y: Math.sin(a) };
    });
    return [0, 2, 4, 1, 3, 0].map((i) => v[i]);
  })(),
  heart: param((t) => ({
    x: 16 * Math.sin(t) ** 3,
    y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
  })),
  infinity: param((t) => ({
    x: Math.cos(t) / (1 + Math.sin(t) ** 2),
    y: (Math.sin(t) * Math.cos(t)) / (1 + Math.sin(t) ** 2),
  })),
  spiral: Array.from({ length: 120 }, (_, i) => {
    const th = (i / 119) * Math.PI * 6;
    return { x: th * Math.cos(th), y: th * Math.sin(th) };
  }),
  zigzag: poly([[0, 0], [1, 1], [2, 0], [3, 1], [4, 0], [5, 1]]),
  wave: Array.from({ length: 80 }, (_, i) => {
    const t = (i / 79) * Math.PI * 4;
    return { x: t, y: Math.sin(t) };
  }),
  line: poly([[0, 0], [1, 0]]),
};

// each template also gets a reversed copy, so drawing direction doesn't matter
const TEMPLATES = [];
for (const [name, pts] of Object.entries(SHAPES)) {
  TEMPLATES.push({ name, pts: normalize(pts) });
  TEMPLATES.push({ name, pts: normalize([...pts].reverse()) });
}

export const GESTURE_EMOJI = {
  heart: "❤️", star: "⭐", circle: "🌕", triangle: "🔺", spiral: "🌀",
  zigzag: "⚡", wave: "🌊", line: "➖", infinity: "♾️", freeform: "✨",
};

// points: [{x, y}] in PIXEL coordinates (so the aspect ratio isn't squashed)
export function recognize(points, threshold = 0.7) {
  if (points.length < 10) return { name: "freeform", score: 0 };

  const base = resample(points);
  const xs = base.map((p) => p.x), ys = base.map((p) => p.y);
  const diag = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const closed = dist(base[0], base[N - 1]) < diag * 0.3;

  // closed shapes can start anywhere, so try several start points
  const candidates = [];
  if (closed) {
    for (let k = 0; k < 8; k++) {
      const s = Math.floor((k * N) / 8);
      candidates.push(normalize([...base.slice(s), ...base.slice(0, s)]));
    }
  } else {
    candidates.push(normalize(base));
  }

  let best = Infinity, bestName = "freeform";
  for (const cand of candidates) {
    for (const t of TEMPLATES) {
      const d = distanceAtBestAngle(cand, t.pts);
      if (d < best) { best = d; bestName = t.name; }
    }
  }

  const score = 1 - best / (0.5 * Math.sqrt(2 * SIZE * SIZE));
  return score >= threshold ? { name: bestName, score } : { name: "freeform", score };
}
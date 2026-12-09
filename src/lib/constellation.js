// Turn a messy stroke into 5-9 evenly spaced "stars"
export function strokeToStars(points, maxStars = 9) {
  if (points.length < 12) return null;
  const n = Math.min(maxStars, Math.max(5, Math.floor(points.length / 10)));
  const stars = [];
  for (let i = 0; i < n; i++) {
    const p = points[Math.round((i * (points.length - 1)) / (n - 1))];
    stars.push({ x: p.x, y: p.y, size: 1.5 + Math.random() * 2.5, phase: Math.random() * 6.28 });
  }
  return stars;
}

// Short text description the LLM can use to invent a myth
export function describeShape(stars) {
  const xs = stars.map((s) => s.x), ys = stars.map((s) => s.y);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const first = stars[0], last = stars[stars.length - 1];
  const closed = Math.hypot(first.x - last.x, first.y - last.y) < 0.08;
  return `${stars.length} stars, ${w > h * 1.4 ? "wide" : h > w * 1.4 ? "tall" : "roughly square"}, ${closed ? "a closed loop" : "an open line"}`;
}
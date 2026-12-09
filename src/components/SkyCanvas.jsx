import { useEffect, useRef } from "react";
import { useHandTracking } from "../hooks/useHandTracking";
import { strokeToStars, describeShape } from "../lib/constellation";
import { chime } from "../lib/sound";
import { recognize } from "../lib/gesture";

export default function SkyCanvas({ constellations, onNewConstellation, stitch }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const stroke = useRef([]);
  const trace = useRef([]);
  const cursor = useRef(null);
  const comets = useRef([]);
  const all = useRef(constellations);
  const stitchRef = useRef(stitch);
  all.current = constellations;
  stitchRef.current = stitch;

  const spawnComet = (W, H) => {
    comets.current.push({
      x: W * (0.3 + Math.random() * 0.8),
      y: -20,
      vx: -(6 + Math.random() * 5),
      vy: 4 + Math.random() * 3,
    });
  };

    useHandTracking(videoRef, (hand) => {
    cursor.current = hand;
      if (hand) {
        trace.current.push({ x: hand.x, y: hand.y });
        if (trace.current.length > 24) trace.current.shift();
      } else {
        trace.current = [];
      }

    if (hand?.pinching) {
      stroke.current.push({ x: hand.x, y: hand.y });
    } else if (stroke.current.length) {
      const canvas = canvasRef.current;
      const raw = stroke.current.map((p) => ({
        x: p.x * canvas.width,
        y: p.y * canvas.height,
      }));
      const stars = strokeToStars(stroke.current);
      stroke.current = [];
      if (stars) {
        const g = recognize(raw);
        console.log("Gesture:", g.name, g.score.toFixed(2)); // handy for tuning
        stars.forEach((s, i) => chime(s.y, i * 0.15));
        spawnComet(canvas.width, canvas.height);
        onNewConstellation({
          stars,
          shape: describeShape(stars),
          gesture: g.name,
          score: g.score,
        });
      }
    }
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    let raf;
    const draw = (t) => {
      const W = canvas.width, H = canvas.height;
      ctx.fillStyle = "rgba(5, 8, 25, 0.35)";
      ctx.fillRect(0, 0, W, H);

      // random shooting stars
      if (Math.random() < 0.004) spawnComet(W, H);
      comets.current = comets.current.filter((c) => c.y < H + 50 && c.x > -50);
      for (const c of comets.current) {
        c.x += c.vx;
        c.y += c.vy;
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x - c.vx * 10, c.y - c.vy * 10);
        ctx.stroke();
      }

      // finished constellations
      const isStitch = stitchRef.current;
      for (const c of all.current) {
        if (isStitch) {
          ctx.setLineDash([7, 5]);
          ctx.strokeStyle = "rgba(255,240,215,0.85)";
          ctx.lineWidth = 1.5;
        } else {
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(150,180,255,0.5)";
          ctx.lineWidth = 1;
        }
        ctx.beginPath();
        c.stars.forEach((s, i) =>
          i ? ctx.lineTo(s.x * W, s.y * H) : ctx.moveTo(s.x * W, s.y * H)
        );
        ctx.stroke();
        ctx.setLineDash([]);

        for (const s of c.stars) {
          const px = s.x * W, py = s.y * H;
          const twinkle = 0.6 + 0.4 * Math.sin(t / 400 + s.phase);
          if (isStitch) {
            // little cross-stitch at each star
            const k = 3 + s.size;
            ctx.strokeStyle = `rgba(255,214,150,${twinkle})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px - k, py - k); ctx.lineTo(px + k, py + k);
            ctx.moveTo(px + k, py - k); ctx.lineTo(px - k, py + k);
            ctx.stroke();
          } else {
            ctx.fillStyle = `rgba(255,255,230,${twinkle})`;
            ctx.shadowColor = "#bcd0ff";
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(px, py, s.size, 0, 7);
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
        if (c.name) {
          ctx.fillStyle = "rgba(200,215,255,0.7)";
          ctx.font = "14px Georgia";
          ctx.fillText(c.name, c.stars[0].x * W + 10, c.stars[0].y * H - 10);
        }
      }

      // live stroke
      const pts = stroke.current;
      if (pts.length) {
        ctx.strokeStyle = "#ffd98a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((p, i) =>
          i ? ctx.lineTo(p.x * W, p.y * H) : ctx.moveTo(p.x * W, p.y * H)
        );
        ctx.stroke();
      }

      // fingertip trace
      const cur = cursor.current;
      const trail = trace.current;
      if (trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = cur?.pinching ? "#ffd98a" : "#71e7ff";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        trail.forEach((p, i) =>
          i ? ctx.lineTo(p.x * W, p.y * H) : ctx.moveTo(p.x * W, p.y * H)
        );
        ctx.stroke();
        ctx.restore();
      }

      if (cur) {
        ctx.fillStyle = cur.pinching ? "#ffd98a" : "#71e7ff";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(cur.x * W, cur.y * H, cur.pinching ? 12 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <>
      <video ref={videoRef} className="cam" playsInline muted />
      <canvas ref={canvasRef} className="sky" />
    </>
  );
}
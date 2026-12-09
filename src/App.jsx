import { useState, useEffect } from "react";
import SkyCanvas from "./components/SkyCanvas";
import { initAudio } from "./lib/sound";
import "./App.css";
import { GESTURE_EMOJI } from "./lib/gesture";

const API = import.meta.env.DEV ? "http://localhost:5000" : "";

export default function App() {
  const [started, setStarted] = useState(false);
  const [stitch, setStitch] = useState(false);
  const [constellations, setConstellations] = useState([]);
  const [latest, setLatest] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/constellations`)
      .then((r) => r.json())
      .then(setConstellations)
      .catch(() => {});
  }, []);

  const handleNew = async (c) => {
    setConstellations((prev) => [...prev, c]);
    setLatest({ name: "Naming the stars...", myth: "", gesture: c.gesture, score: c.score });
    try {
      const res = await fetch(`${API}/api/myth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(c),
      });
      const { name, myth } = await res.json();
      setConstellations((prev) => prev.map((x) => (x === c ? { ...x, name, myth } : x)));
      setLatest({ name, myth, gesture: c.gesture, score: c.score });
    } catch {
      setLatest({ name: "The stars are silent", myth: "Is the server running?", gesture: c.gesture });
    }
  };

  const savePng = () => {
    const a = document.createElement("a");
    a.download = "my-sky.png";
    a.href = document.querySelector("canvas.sky").toDataURL("image/png");
    a.click();
  };

  if (!started) {
    return (
      <div className="start">
        <h1>✨ Sky Doodle</h1>
        <p>Draw in the air. Make your own constellations.</p>
        <button onClick={() => { initAudio(); setStarted(true); }}>Begin</button>
      </div>
    );
  }

  return (
    <>
      <SkyCanvas
        constellations={constellations}
        onNewConstellation={handleNew}
        stitch={stitch}
      />
      <div className="hint">🤏 Pinch thumb + index finger to draw. Release to make a star pattern.</div>
      <div className="tools">
        <button onClick={() => setStitch((s) => !s)}>
          {stitch ? "🌌 Star mode" : "🧵 Stitch mode"}
        </button>
        <button onClick={savePng}>📸 Save sky</button>
      </div>
           {latest && (
        <div className="card">
          {latest.gesture && (
            <div className="badge">
              {GESTURE_EMOJI[latest.gesture]} {latest.gesture}
              {latest.gesture !== "freeform" && latest.score
                ? ` · ${Math.round(latest.score * 100)}% match`
                : ""}
            </div>
          )}
          <h2>{latest.name}</h2>
          <p>{latest.myth}</p>
        </div>
      )}
    </>
  );
}
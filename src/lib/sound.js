let ctx;

// Must be called from a click, because browsers block audio until then
export function initAudio() {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
}

const SCALE = [0, 2, 4, 7, 9]; // pentatonic, so it never sounds wrong

// Higher on screen = higher pitch
export function chime(y01, delay = 0) {
  if (!ctx) return;
  const idx = Math.max(0, Math.min(9, Math.floor((1 - y01) * 10)));
  const semis = SCALE[idx % 5] + 12 * Math.floor(idx / 5);
  const freq = 392 * Math.pow(2, semis / 12);
  const t = ctx.currentTime + delay;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.15, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 1.3);
}
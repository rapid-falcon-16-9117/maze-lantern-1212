// audio.js — tiny WebAudio bleeps, synthesised live; no sound files, no network.
let ctx = null;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.09, type = 'sine', gain = 0.05, slideTo = null, delay = 0) {
  const ac = ensure(); if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
export const sfx = {
  step:    () => tone(210 + Math.random() * 40, 0.05, 'triangle', 0.018),
  bump:    () => tone(90, 0.08, 'square', 0.025),
  chalk:   () => tone(1400, 0.06, 'sawtooth', 0.012, 900),
  flask:   () => { tone(660, 0.1, 'sine', 0.05); tone(990, 0.14, 'sine', 0.05, null, 0.08); },
  key:     () => { tone(880, 0.09, 'triangle', 0.06); tone(1320, 0.16, 'triangle', 0.06, null, 0.09); },
  gate:    () => tone(140, 0.35, 'sawtooth', 0.04, 70),
  deadEnd: () => tone(320, 0.22, 'sine', 0.045, 170),
  compass: () => tone(520, 0.4, 'sine', 0.04, 1040),
  win:     () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.06, null, i * 0.12)),
  dark:    () => tone(440, 0.5, 'sine', 0.05, 110),
};

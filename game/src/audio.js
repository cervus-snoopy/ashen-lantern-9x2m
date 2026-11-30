// audio.js — every sound is synthesized with WebAudio. No audio files.

let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** A short oscillator blip: freq slides from f0 to f1 over `dur` seconds. */
function blip(f0, f1, dur, type, gain) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain, lowpass) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = lowpass;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export const sfx = {
  swing() { noiseBurst(0.09, 0.12, 2400); },
  chop() { blip(220, 90, 0.08, 'square', 0.10); noiseBurst(0.05, 0.08, 1200); },
  gather() { blip(660, 990, 0.12, 'sine', 0.12); },
  craft() { blip(392, 523, 0.12, 'triangle', 0.12); blip(523, 784, 0.16, 'triangle', 0.10); },
  denied() { blip(160, 110, 0.18, 'sawtooth', 0.08); },
  eat() { blip(500, 700, 0.1, 'sine', 0.10); },
  feed() { blip(300, 900, 0.25, 'sine', 0.10); },
  banish() { blip(880, 220, 0.35, 'sawtooth', 0.10); noiseBurst(0.2, 0.10, 3000); },
  shove() { noiseBurst(0.12, 0.10, 900); },
  hurt() { blip(140, 60, 0.25, 'sawtooth', 0.14); },
  dawn() { blip(262, 392, 0.4, 'triangle', 0.08); blip(392, 523, 0.5, 'triangle', 0.07); },
  night() { blip(196, 98, 0.6, 'sine', 0.10); },
  gameOver() { blip(330, 55, 1.2, 'sawtooth', 0.10); },
};

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

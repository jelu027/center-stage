// Sounds of the crowd and the hall: chatter, coughs, applause and the time-up chime.
import { context, noiseBuffer, out, whenReady } from './context.js';

let murmurGain = null;

// Brown noise shaped into low chatter, with a few voices that swell and fade.
function startMurmur(ctx) {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  murmurGain = ctx.createGain();
  murmurGain.gain.value = 0;
  out(murmurGain);
  for (let v = 0; v < 4; v++) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = 0.8 + v * 0.15;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 300 + v * 180;
    band.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = 0.3;
    src.connect(band).connect(g).connect(murmurGain);
    src.start(0, Math.random() * 3);
    setInterval(
      () => g.gain.setTargetAtTime(0.1 + Math.random() * 0.5, ctx.currentTime, 0.4),
      700 + v * 230,
    );
  }
}
whenReady(startMurmur);

export function setMurmur(level) {
  if (murmurGain) murmurGain.gain.setTargetAtTime(level, context().currentTime, 0.9);
}

// A short filtered noise burst: the building block of claps and coughs.
function burst({ freq, q = 1, dur, peak, pan = 0, when = 0, rate = 1 }) {
  const ctx = context();
  const t0 = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.playbackRate.value = rate;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  src.connect(filter).connect(g).connect(panner);
  out(panner);
  src.start(t0, Math.random() * 1.5, dur + 0.05);
}

export function cough(pan = 0) {
  if (!context()) return;
  burst({ freq: 650, q: 2, dur: 0.16, peak: 0.05, pan });
  burst({ freq: 520, q: 2, dur: 0.2, peak: 0.035, pan, when: 0.2 });
}

// Applause from `n` people for `seconds`, swelling in and dying away.
let applauseTimer = null;
export function applause(n, seconds) {
  if (!context() || n === 0) return;
  const rate = Math.min(30 + n * 3, 380); // claps per second
  const start = performance.now();
  clearInterval(applauseTimer);
  applauseTimer = setInterval(() => {
    const t = (performance.now() - start) / 1000;
    if (t > seconds) {
      clearInterval(applauseTimer);
      return;
    }
    const envelope = Math.min(1, t / 0.5) * Math.min(1, (seconds - t) / 1.6);
    const count = Math.round(rate * 0.1 * envelope);
    for (let i = 0; i < count; i++) {
      burst({
        freq: 900 + Math.random() * 1700,
        q: 0.9,
        dur: 0.04 + Math.random() * 0.05,
        peak: 0.02 + Math.random() * 0.05,
        pan: Math.random() * 1.8 - 0.9,
        when: Math.random() * 0.1,
        rate: 0.8 + Math.random() * 0.5,
      });
    }
  }, 100);
}

export function chime() {
  const ctx = context();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const t0 = ctx.currentTime;
  osc.frequency.value = 880;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1);
  osc.connect(g);
  out(g);
  osc.start(t0);
  osc.stop(t0 + 1.05);
}

// The shared Web Audio graph: one context, a master gain and a hall reverb.
// Browsers only allow audio after a click, so it is created lazily by `audio()`.

let ctx = null;
let master = null;
let reverb = null;
let wet = null;
let noise = null;
const onReady = [];

export function audio() {
  if (ctx) return ctx;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  reverb = ctx.createConvolver();
  wet = ctx.createGain();
  reverb.connect(wet).connect(master);
  setRoom(1.2);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  onReady.forEach((fn) => fn(ctx));
  return ctx;
}

export const ready = () => !!ctx;
export const whenReady = (fn) => (ctx ? fn(ctx) : onReady.push(fn));
export const context = () => ctx;
export const masterBus = () => master;
export const reverbBus = () => reverb;
export const noiseBuffer = () => noise;

// How long the hall rings after a sound, in seconds.
export function setRoom(seconds) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * seconds);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  reverb.buffer = ir;
  wet.gain.value = 0.15 + seconds * 0.12;
}

// Send a sound both straight to the speakers and into the hall reverb.
export function out(node) {
  node.connect(master);
  node.connect(reverb);
}

// Room sound (chatter, coughs, applause, glass clinks), the microphone level, and speech-to-text.
let actx = null, master, reverb, wet, murmurGain, noiseBuf;

export function audio() {
  if (actx) return actx;
  actx = new (window.AudioContext || window.webkitAudioContext)();
  master = actx.createGain(); master.gain.value = 0.9; master.connect(actx.destination);
  reverb = actx.createConvolver();
  wet = actx.createGain(); wet.gain.value = 0.35; reverb.connect(wet).connect(master);
  setRoom(1.2);
  noiseBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
  const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  startMurmur();
  return actx;
}
export const ready = () => !!actx;

// how long the room rings: small classroom ~0.7s, theatre ~1.8s
export function setRoom(seconds) {
  if (!actx) return;
  const len = Math.floor(actx.sampleRate * seconds), ir = actx.createBuffer(2, len, actx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  reverb.buffer = ir;
  wet.gain.value = 0.15 + seconds * 0.12;
}
function out(node) { node.connect(master); node.connect(reverb); }

function startMurmur() {
  const len = actx.sampleRate * 4, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
  let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  murmurGain = actx.createGain(); murmurGain.gain.value = 0;
  out(murmurGain);
  for (let v = 0; v < 4; v++) {
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = 0.8 + v * 0.15;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300 + v * 180; bp.Q.value = 1.2;
    const g = actx.createGain(); g.gain.value = 0.3;
    src.connect(bp).connect(g).connect(murmurGain); src.start(0, Math.random() * 3);
    setInterval(() => g.gain.setTargetAtTime(0.1 + Math.random() * 0.5, actx.currentTime, 0.4), 700 + v * 230);
  }
}
export function setMurmur(level) {
  if (murmurGain) murmurGain.gain.setTargetAtTime(level, actx.currentTime, 0.9);
}

function burst({ freq, q = 1, dur, peak, pan = 0, when = 0, rate = 1 }) {
  const t0 = actx.currentTime + when;
  const src = actx.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = rate;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = actx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const pn = actx.createStereoPanner(); pn.pan.value = pan;
  src.connect(f).connect(g).connect(pn); out(pn);
  src.start(t0, Math.random() * 1.5, dur + 0.05);
}
export function cough(pan = 0) {
  if (!actx) return;
  burst({ freq: 650, q: 2, dur: 0.16, peak: 0.05, pan });
  burst({ freq: 520, q: 2, dur: 0.2, peak: 0.035, pan, when: 0.2 });
}
let applauseTimer = null;
export function applause(n, seconds) {
  if (!actx || n === 0) return;
  const rate = Math.min(30 + n * 3, 380);
  const start = performance.now();
  clearInterval(applauseTimer);
  applauseTimer = setInterval(() => {
    const el = (performance.now() - start) / 1000;
    if (el > seconds) { clearInterval(applauseTimer); return; }
    const env = Math.min(1, el / 0.5) * Math.min(1, (seconds - el) / 1.6);
    const count = Math.round(rate * 0.1 * env);
    for (let i = 0; i < count; i++) {
      burst({ freq: 900 + Math.random() * 1700, q: 0.9, dur: 0.04 + Math.random() * 0.05, peak: 0.02 + Math.random() * 0.05, pan: Math.random() * 1.8 - 0.9, when: Math.random() * 0.1, rate: 0.8 + Math.random() * 0.5 });
    }
  }, 100);
}
function tone(freq, when, dur, peak, type = 'sine') {
  const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + when;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); out(g); o.start(t0); o.stop(t0 + dur + 0.05);
}
export function chime() { if (actx) tone(880, 0, 1, 0.08); }
// a knife tapped on a wine glass, to quiet the room before a toast
export function clink() {
  if (!actx) return;
  for (let i = 0; i < 4; i++) { tone(2650, i * 0.32, 0.9, 0.05); tone(5300, i * 0.32, 0.4, 0.015); }
}

// --- microphone -------------------------------------------------------------
let stream = null, micSrc = null, analyser = null, timeData = null, noiseFloor = 0.01;
export async function startMic() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  micSrc = audio().createMediaStreamSource(stream);
  analyser = actx.createAnalyser(); analyser.fftSize = 1024;
  micSrc.connect(analyser);
  timeData = new Float32Array(analyser.fftSize);
}
export function stopMic() { stopVoice(); if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; micSrc = null; analyser = null; }

// --- your own voice, as the room gives it back --------------------------------
// pa: true sends your voice through speakers (mic tone, delay from distant speakers).
// Without a PA you only hear the room's reflections, since your own ears already get the direct sound.
let voice = null, howl = 0;
export function startVoice(p) {
  if (!micSrc || voice) return;
  const t = actx.currentTime;
  const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = p.pa ? 140 : 90;
  const presence = actx.createBiquadFilter(); presence.type = 'peaking'; presence.frequency.value = 3200; presence.Q.value = 0.9; presence.gain.value = p.pa ? 5 : 0;
  const top = actx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = p.pa ? 9000 : 6000;
  const comp = actx.createDynamicsCompressor(); comp.threshold.value = -24; comp.ratio.value = p.pa ? 5 : 2; comp.attack.value = 0.005; comp.release.value = 0.2;
  micSrc.connect(hp).connect(presence).connect(top).connect(comp);
  const dry = actx.createGain(); dry.gain.setValueAtTime(0, t); dry.gain.linearRampToValueAtTime(p.dry, t + 0.6);
  const delay = actx.createDelay(0.5); delay.delayTime.value = p.delay;
  comp.connect(delay).connect(dry).connect(master);
  const send = actx.createGain(); send.gain.setValueAtTime(0, t); send.gain.linearRampToValueAtTime(p.wet, t + 0.6);
  comp.connect(send).connect(reverb);
  voice = { nodes: [hp, presence, top, comp, dry, delay, send], dry, send };
  howl = 0;
}
export function stopVoice() {
  if (!voice) return;
  const v = voice; voice = null;
  const t = actx.currentTime;
  v.dry.gain.setTargetAtTime(0, t, 0.1); v.send.gain.setTargetAtTime(0, t, 0.1);
  setTimeout(() => v.nodes.forEach((n) => { try { n.disconnect(); } catch (_) { /* already gone */ } }), 600);
}
export const voiceOn = () => !!voice;
// a loud, unbroken signal for over a second means the speakers are feeding back into the mic
function checkHowl(rms, dt) {
  if (!voice) return false;
  howl = rms > 0.25 ? howl + dt : Math.max(0, howl - dt * 2);
  if (howl > 1.2) { stopVoice(); return true; }
  return false;
}
export const micOn = () => !!analyser;
export function readLevel(dt = 0.016) {
  if (!analyser) return { rms: 0, speaking: false, feedback: false };
  analyser.getFloatTimeDomainData(timeData);
  let s = 0; for (let i = 0; i < timeData.length; i++) s += timeData[i] * timeData[i];
  const rms = Math.sqrt(s / timeData.length);
  if (rms < noiseFloor * 1.6) noiseFloor = noiseFloor * 0.98 + rms * 0.02; else noiseFloor *= 1.0005;
  return { rms, speaking: rms > Math.max(0.012, noiseFloor * 3), feedback: checkHowl(rms, dt) };
}

// --- speech to text ---------------------------------------------------------
const FILLERS = ['um', 'umm', 'uh', 'uhh', 'er', 'erm', 'hmm', 'like', 'basically', 'actually', 'literally', 'you know', 'i mean', 'kind of', 'sort of'];
export const FILLER_RE = new RegExp(`\\b(${FILLERS.map((f) => f.replace(' ', '\\s+')).join('|')})\\b`, 'gi');
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const srSupported = !!SR;
let rec = null, finalText = '', interimText = '', recWanted = false;

export function startRecognition(onError) {
  if (!SR) return false;
  finalText = ''; interimText = '';
  rec = new SR();
  rec.continuous = true; rec.interimResults = true; rec.lang = 'en-US';
  rec.onresult = (e) => {
    interimText = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += ' ' + r[0].transcript.trim(); else interimText += ' ' + r[0].transcript;
    }
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { recWanted = false; onError?.(); } };
  rec.onend = () => { if (recWanted) { try { rec.start(); } catch (_) { /* already starting */ } } };
  recWanted = true;
  try { rec.start(); } catch (_) { return false; }
  return true;
}
export function stopRecognition() { recWanted = false; if (rec) { try { rec.stop(); } catch (_) { /* not running */ } } }
export const transcript = () => (finalText + ' ' + interimText).trim();
export const countWords = (t) => (t ? t.split(/\s+/).filter(Boolean).length : 0);
export function fillerCounts(t) {
  const counts = {};
  for (const m of t.toLowerCase().matchAll(FILLER_RE)) {
    let k = m[1].replace(/\s+/g, ' ');
    if (/^u+m+$/.test(k)) k = 'um'; else if (/^u+h+$/.test(k)) k = 'uh'; else if (/^e+r+m?$/.test(k)) k = 'er'; else if (/^h+m+$/.test(k)) k = 'hmm';
    counts[k] = (counts[k] || 0) + 1;
  }
  return counts;
}

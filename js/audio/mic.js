// The microphone: how loud you are, whether you are speaking, and feedback detection.
import { audio, context } from './context.js';
import { startVoice, stopVoice, voiceOn } from './voice.js';

let stream = null;
let source = null;
let analyser = null;
let samples = null;
let noiseFloor = 0.01;
let howl = 0;

export async function startMic() {
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  source = audio().createMediaStreamSource(stream);
  analyser = context().createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  samples = new Float32Array(analyser.fftSize);
}

export function stopMic() {
  stopVoice();
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  source = null;
  analyser = null;
}

export const micOn = () => !!analyser;

// Hear yourself through the hall (see voice.js).
export function startMicVoice(profile) {
  if (source) {
    startVoice(source, profile);
    howl = 0;
  }
}

// A loud, unbroken signal for over a second means the speakers are feeding back into the mic.
function feedbackDetected(rms, dt) {
  if (!voiceOn()) return false;
  howl = rms > 0.25 ? howl + dt : Math.max(0, howl - dt * 2);
  if (howl > 1.2) {
    stopVoice();
    return true;
  }
  return false;
}

export function readLevel(dt = 0.016) {
  if (!analyser) return { rms: 0, speaking: false, feedback: false };
  analyser.getFloatTimeDomainData(samples);
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  // track the background noise so "speaking" adapts to the room you are in
  if (rms < noiseFloor * 1.6) noiseFloor = noiseFloor * 0.98 + rms * 0.02;
  else noiseFloor *= 1.0005;
  return {
    rms,
    speaking: rms > Math.max(0.012, noiseFloor * 3),
    feedback: feedbackDetected(rms, dt),
  };
}

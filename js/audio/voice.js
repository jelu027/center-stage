// Your own voice, as the theatre gives it back: through the PA (mic tone, compression,
// a short delay from distant speakers) and into the hall reverb.
import { context, masterBus, reverbBus } from './context.js';

let voice = null;

// profile: { pa, dry, delay, wet } — see THEATRE.voice
export function startVoice(source, profile) {
  if (voice) return;
  const ctx = context();
  const t = ctx.currentTime;

  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = profile.pa ? 140 : 90;
  const presence = ctx.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.value = 3200;
  presence.Q.value = 0.9;
  presence.gain.value = profile.pa ? 5 : 0;
  const highCut = ctx.createBiquadFilter();
  highCut.type = 'lowpass';
  highCut.frequency.value = profile.pa ? 9000 : 6000;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24;
  comp.ratio.value = profile.pa ? 5 : 2;
  comp.attack.value = 0.005;
  comp.release.value = 0.2;
  source.connect(lowCut).connect(presence).connect(highCut).connect(comp);

  const dry = ctx.createGain();
  dry.gain.setValueAtTime(0, t);
  dry.gain.linearRampToValueAtTime(profile.dry, t + 0.6);
  const delay = ctx.createDelay(0.5);
  delay.delayTime.value = profile.delay;
  comp.connect(delay).connect(dry).connect(masterBus());

  const send = ctx.createGain();
  send.gain.setValueAtTime(0, t);
  send.gain.linearRampToValueAtTime(profile.wet, t + 0.6);
  comp.connect(send).connect(reverbBus());

  voice = { nodes: [lowCut, presence, highCut, comp, dry, delay, send], dry, send };
}

export function stopVoice() {
  if (!voice) return;
  const v = voice;
  voice = null;
  const t = context().currentTime;
  v.dry.gain.setTargetAtTime(0, t, 0.1);
  v.send.gain.setTargetAtTime(0, t, 0.1);
  setTimeout(() => {
    for (const node of v.nodes) {
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
    }
  }, 600);
}

export const voiceOn = () => !!voice;

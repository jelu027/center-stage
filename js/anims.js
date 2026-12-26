// Loads the baked Rocketbox clips (see tools/bake_anims.mjs) and splits them
// into upper-body and lower-body halves so reactions can play over a seated pose.
import * as THREE from 'three';

// Bip01_Spine is the parent of the thighs in a 3ds Max biped, so it belongs to the lower half.
const UPPER_RE = /Spine1|Spine2|Neck|Head|Clavicle|UpperArm|Forearm|Hand|Finger|Eye|Jaw|Pony|Hair/;
export const isUpper = (node) => node !== 'Bip01_Spine' && UPPER_RE.test(node);

const full = {}, upper = {}, lower = {};
let manifest = null;

export async function loadClips(names, onEach) {
  if (!manifest) manifest = await (await fetch('assets/anims/anims.json')).json();
  await Promise.all(names.map(async (name) => {
    if (full[name] || !manifest[name]) { onEach?.(); return; }
    const m = manifest[name];
    const buf = await (await fetch(`assets/anims/${name}.bin`)).arrayBuffer();
    const q = new Int16Array(buf, 0, m.q.length * m.frames * 4);
    const p = new Float32Array(buf, m.pOffset, m.p.length * m.frames * 3);
    const times = new Float32Array(m.frames);
    for (let i = 0; i < m.frames; i++) times[i] = i / m.fps;
    const tracks = [];
    m.q.forEach((node, ti) => {
      const vals = new Float32Array(m.frames * 4);
      const o = ti * m.frames * 4;
      for (let k = 0; k < vals.length; k++) vals[k] = q[o + k] / 32767;
      tracks.push(new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, vals));
    });
    m.p.forEach((node, ti) => {
      tracks.push(new THREE.VectorKeyframeTrack(`${node}.position`, times, p.slice(ti * m.frames * 3, (ti + 1) * m.frames * 3)));
    });
    const clip = new THREE.AnimationClip(name, m.duration, tracks);
    full[name] = clip;
    upper[name] = new THREE.AnimationClip(name + ':up', m.duration, tracks.filter((t) => isUpper(t.name.split('.')[0])));
    lower[name] = new THREE.AnimationClip(name + ':low', m.duration, tracks.filter((t) => !isUpper(t.name.split('.')[0])));
    onEach?.();
  }));
}

export const clip = (name) => full[name];
export const upperClip = (name) => upper[name];
export const lowerClip = (name) => lower[name];
export const has = (name) => !!full[name];

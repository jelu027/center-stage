// Loads the baked Rocketbox clips (see tools/bake_anims.mjs) and splits each one
// into upper-body and lower-body halves, so reactions can play over a seated pose.
import * as THREE from 'three';

// Bip01_Spine is the parent of the thighs in a 3ds Max biped, so it belongs to the lower half.
const UPPER_RE = /Spine1|Spine2|Neck|Head|Clavicle|UpperArm|Forearm|Hand|Finger|Eye|Jaw|Pony|Hair/;
const isUpper = (track) => {
  const node = track.name.split('.')[0];
  return node !== 'Bip01_Spine' && UPPER_RE.test(node);
};

const full = {};
const upper = {};
const lower = {};
let manifest = null;

// A .bin file holds 16-bit quaternions for every bone, then 32-bit positions for the hips.
function decode(info, buffer) {
  const { frames, fps } = info;
  const quats = new Int16Array(buffer, 0, info.q.length * frames * 4);
  const positions = new Float32Array(buffer, info.pOffset, info.p.length * frames * 3);
  const times = new Float32Array(frames);
  for (let i = 0; i < frames; i++) times[i] = i / fps;

  const tracks = info.q.map((node, t) => {
    const values = new Float32Array(frames * 4);
    const offset = t * frames * 4;
    for (let k = 0; k < values.length; k++) values[k] = quats[offset + k] / 32767;
    return new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, values);
  });
  info.p.forEach((node, t) => {
    const values = positions.slice(t * frames * 3, (t + 1) * frames * 3);
    tracks.push(new THREE.VectorKeyframeTrack(`${node}.position`, times, values));
  });
  return tracks;
}

export async function loadClips(names, onEach) {
  if (!manifest) manifest = await (await fetch('assets/anims/anims.json')).json();
  await Promise.all(
    names.map(async (name) => {
      const info = manifest[name];
      if (info && !full[name]) {
        const buffer = await (await fetch(`assets/anims/${name}.bin`)).arrayBuffer();
        const tracks = decode(info, buffer);
        full[name] = new THREE.AnimationClip(name, info.duration, tracks);
        upper[name] = new THREE.AnimationClip(`${name}:up`, info.duration, tracks.filter(isUpper));
        lower[name] = new THREE.AnimationClip(
          `${name}:low`,
          info.duration,
          tracks.filter((t) => !isUpper(t)),
        );
      }
      onEach?.();
    }),
  );
}

export const clip = (name) => full[name];
export const upperClip = (name) => upper[name];
export const lowerClip = (name) => lower[name];
export const has = (name) => !!full[name];
// How fast a walk moves, in centimetres per second (see tools/bake_anims.mjs).
export const stride = (name) => manifest?.[name]?.stride || 0;

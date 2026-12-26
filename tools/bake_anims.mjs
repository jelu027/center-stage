// Turns the large Rocketbox animation FBX files into small binary clips.
// Keeps bone rotations (as 16-bit numbers) and the hip/root positions, resampled to 20 fps.
// Walks are baked on the spot, with their speed saved as `stride`.
// Output: assets/anims/<clip>.bin and assets/anims/anims.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const cacheDir = path.join(here, '.cache', 'anims');
const outDir = path.join(here, '..', 'assets', 'anims');
fs.mkdirSync(outDir, { recursive: true });

const FPS = 20;
const KEEP_POSITION = new Set(['Bip01', 'Bip01_Pelvis']);
const clips = JSON.parse(fs.readFileSync(path.join(here, '.cache', 'anim_list.json'), 'utf8'));
const loader = new FBXLoader();
const manifest = {};

for (const name of clips) {
  const buf = fs.readFileSync(path.join(cacheDir, name + '.fbx'));
  const group = loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const clip = group.animations[0];
  const frames = Math.max(2, Math.round(clip.duration * FPS) + 1);
  const quats = [];
  const poss = [];
  for (const track of clip.tracks) {
    const [node, prop] = track.name.split('.');
    if (!node.startsWith('Bip01')) continue; // skip 3ds Max helper objects
    if (prop === 'quaternion') quats.push({ node, track });
    else if (prop === 'position' && KEEP_POSITION.has(node)) poss.push({ node, track });
  }
  const qData = new Int16Array(quats.length * frames * 4);
  const pData = new Float32Array(poss.length * frames * 3);
  quats.forEach(({ track }, ti) => {
    const interp = track.createInterpolant();
    for (let f = 0; f < frames; f++) {
      const v = interp.evaluate(Math.min(f / FPS, clip.duration));
      let [x, y, z, w] = v;
      const len = Math.hypot(x, y, z, w) || 1;
      // keep one hemisphere so quantising is stable
      if (w < 0) {
        x = -x;
        y = -y;
        z = -z;
        w = -w;
      }
      const o = (ti * frames + f) * 4;
      qData[o] = Math.round((x / len) * 32767);
      qData[o + 1] = Math.round((y / len) * 32767);
      qData[o + 2] = Math.round((z / len) * 32767);
      qData[o + 3] = Math.round((w / len) * 32767);
    }
  });
  let stride = 0;
  poss.forEach(({ node, track }, ti) => {
    const interp = track.createInterpolant();
    const at = (f) => Array.from(interp.evaluate(Math.min(f / FPS, clip.duration)));
    // a walk carries the body forward; take that out so it walks on the spot,
    // and remember the speed so the page can move the person instead
    const first = at(0);
    const last = at(frames - 1);
    const drift = node === 'Bip01' ? [last[0] - first[0], 0, last[2] - first[2]] : [0, 0, 0];
    const distance = Math.hypot(drift[0], drift[2]);
    if (distance > 20) stride = distance / clip.duration;
    else drift.fill(0);
    for (let f = 0; f < frames; f++) {
      const v = at(f);
      const k = f / (frames - 1);
      pData.set([v[0] - drift[0] * k, v[1], v[2] - drift[2] * k], (ti * frames + f) * 3);
    }
  });
  const qBytes = Buffer.from(qData.buffer);
  const pad = Buffer.alloc((4 - (qBytes.length % 4)) % 4);
  fs.writeFileSync(
    path.join(outDir, name + '.bin'),
    Buffer.concat([qBytes, pad, Buffer.from(pData.buffer)]),
  );
  manifest[name] = {
    duration: +(frames - 1) / FPS,
    fps: FPS,
    frames,
    q: quats.map((t) => t.node),
    p: poss.map((t) => t.node),
    pOffset: qBytes.length + pad.length,
    ...(stride && { stride: Math.round(stride) }), // centimetres per second
  };
  const kb = ((qBytes.length + pData.byteLength) / 1024).toFixed(0);
  console.log(`  ${name}: ${frames} frames, ${quats.length} bones, ${kb} KB`);
}
fs.writeFileSync(path.join(outDir, 'anims.json'), JSON.stringify(manifest));
console.log(`Baked ${clips.length} clips into assets/anims`);

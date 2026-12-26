// Renderer, camera and shared helpers for building the theatre.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const canvas = document.getElementById('scene');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(60, 1, 0.03, 200);

const pmrem = new THREE.PMREMGenerator(renderer);
const hdrCache = new Map();
// The photographed lighting of a real room, scaled so it lights people and walls evenly.
export async function environment(name, intensity = 1) {
  const key = `${name}|${intensity}`;
  if (!hdrCache.has(key)) {
    const hdr = await new RGBELoader().setDataType(THREE.FloatType).loadAsync(`assets/hdri/${name}.hdr`);
    const d = hdr.image.data;
    for (let i = 0; i < d.length; i++) if (i % 4 !== 3) d[i] *= intensity;
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    hdr.needsUpdate = true;
    hdrCache.set(key, pmrem.fromEquirectangular(hdr).texture);
    hdr.dispose();
  }
  return hdrCache.get(key);
}

const texLoader = new THREE.TextureLoader();
const texCache = new Map();
function tex(url, srgb, repeat = [1, 1]) {
  const key = `${url}|${repeat}`;
  if (!texCache.has(key)) {
    const t = texLoader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
  }
  return texCache.get(key);
}

// A scanned Poly Haven material (colour, normal, and AO/roughness/metal packed in one map).
export function pbr(name, { repeat = [1, 1], color = 0xffffff, rough = 1, normal = 1, env = 1, side } = {}) {
  const dir = `assets/textures/${name}/`;
  const arm = tex(dir + 'arm.jpg', false, repeat);
  const m = new THREE.MeshStandardMaterial({
    color, map: tex(dir + 'diff.jpg', true, repeat), normalMap: tex(dir + 'nor.jpg', false, repeat),
    roughnessMap: arm, aoMap: arm, roughness: rough, metalness: 0, envMapIntensity: env,
  });
  m.normalScale.set(normal, normal);
  if (side) m.side = side;
  return m;
}

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });

// Boxes and planes that receive shadows, with UVs scaled to real-world size.
export function box(parent, w, h, d, mat, x, y, z, { cast = true, receive = true, ry = 0, uvScale = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (uvScale) scaleBoxUV(g, w, h, d, uvScale);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m);
  return m;
}
function scaleBoxUV(g, w, h, d, s) {
  // box faces: +x, -x, +y, -y, +z, -z — 4 verts each
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0] / s, uv.getY(k) * dims[f][1] / s);
  }
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 74 : 60;
  camera.updateProjectionMatrix();
}

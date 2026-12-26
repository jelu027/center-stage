// The WebGL renderer, the scene and the camera (your eyes).
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export const canvas = document.getElementById('scene');

export const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(60, 1, 0.03, 200);

export function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 74 : 60; // wider on phones held upright
  camera.updateProjectionMatrix();
}

const pmrem = new THREE.PMREMGenerator(renderer);
const hdrCache = new Map();

// The photographed lighting of a real room, scaled by `intensity`
// so it lights people and walls evenly.
export async function environment(name, intensity = 1) {
  const key = `${name}|${intensity}`;
  if (!hdrCache.has(key)) {
    const hdr = await new RGBELoader()
      .setDataType(THREE.FloatType)
      .loadAsync(`assets/hdri/${name}.hdr`);
    const data = hdr.image.data;
    for (let i = 0; i < data.length; i++) if (i % 4 !== 3) data[i] *= intensity;
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    hdr.needsUpdate = true;
    hdrCache.set(key, pmrem.fromEquirectangular(hdr).texture);
    hdr.dispose();
  }
  return hdrCache.get(key);
}

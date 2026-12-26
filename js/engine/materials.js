// Materials: scanned Poly Haven surfaces, plain colours, and textures drawn on a canvas.
import * as THREE from 'three';
import { renderer } from './renderer.js';

const loader = new THREE.TextureLoader();
const cache = new Map();

// Each repeat size gets its own texture, so a clone never waits on an unloaded image.
function texture(url, srgb, repeat = [1, 1]) {
  const key = `${url}|${repeat}`;
  if (!cache.has(key)) {
    const t = loader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, t);
  }
  return cache.get(key);
}

// A scanned material: colour, normal, and AO/roughness/metal packed into one map.
// `color` tints it, `rough` scales roughness, `env` scales reflections.
export function pbr(
  name,
  { repeat = [1, 1], color = 0xffffff, rough = 1, normal = 1, env = 1, side } = {},
) {
  const dir = `assets/textures/${name}/`;
  const arm = texture(dir + 'arm.jpg', false, repeat);
  const m = new THREE.MeshStandardMaterial({
    color,
    map: texture(dir + 'diff.jpg', true, repeat),
    normalMap: texture(dir + 'nor.jpg', false, repeat),
    roughnessMap: arm,
    aoMap: arm,
    roughness: rough,
    metalness: 0,
    envMapIntensity: env,
  });
  m.normalScale.set(normal, normal);
  if (side) m.side = side;
  return m;
}

export const std = (color, options = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...options });

export function canvasTex(width, height, draw) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  draw(c.getContext('2d'), width, height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

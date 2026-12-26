// Loads the Rocketbox avatars once. Each becomes a template that people are cloned from.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { loadClips } from './anims.js';
import { allClipNames } from './clips.js';

export const templates = [];

const textureLoader = new THREE.TextureLoader();
const textureCache = new Map();
function texture(url, srgb) {
  if (!textureCache.has(url)) {
    const t = textureLoader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    textureCache.set(url, t);
  }
  return textureCache.get(url);
}

// FBXLoader asks for the original .tga files; we assign our compressed textures ourselves.
const ignoreTextures = new THREE.LoadingManager();
ignoreTextures.addHandler(/\.(tga|png|jpe?g|dds)$/i, {
  setPath() {
    return this;
  },
  setCrossOrigin() {
    return this;
  },
  load: () => new THREE.Texture(),
});

// Replace the FBX materials with physically based ones using our textures.
function dressUp(root, dir, textures) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = true;
    const materials = [].concat(o.material).map((m) => {
      const name = (m.name || '').toLowerCase();
      const part = name.includes('opacity') ? 'opacity' : name.includes('head') ? 'head' : 'body';
      const t = textures[part] || {};
      const mat = new THREE.MeshStandardMaterial({
        name: m.name,
        roughness: part === 'head' ? 0.52 : 0.82,
        metalness: 0,
      });
      if (t.map) mat.map = texture(dir + t.map, true);
      if (t.normal) {
        mat.normalMap = texture(dir + t.normal, false);
        mat.normalScale.set(0.8, -0.8);
      }
      if (part === 'opacity') {
        // hair and eyelashes
        mat.alphaTest = 0.4;
        mat.side = THREE.DoubleSide;
        mat.roughness = 0.7;
      }
      return mat;
    });
    o.material = materials.length === 1 ? materials[0] : materials;
  });
}

// Which way the avatar faces: left hip minus right hip, crossed with up.
function facingYaw(root) {
  root.updateMatrixWorld(true);
  const left = root.getObjectByName('Bip01_L_Thigh').getWorldPosition(new THREE.Vector3());
  const right = root.getObjectByName('Bip01_R_Thigh').getWorldPosition(new THREE.Vector3());
  const up = new THREE.Vector3(0, 1, 0);
  const fwd = left.sub(right).cross(up).normalize();
  return Math.atan2(fwd.x, fwd.z);
}

export async function loadPeople(onProgress) {
  if (templates.length) return;
  const list = await (await fetch('assets/avatars/avatars.json')).json();
  const clipNames = allClipNames();
  const total = list.length + clipNames.length;
  let done = 0;
  const tick = () => onProgress?.(++done / total);
  const loader = new FBXLoader(ignoreTextures);
  const clipsLoaded = loadClips(clipNames, tick);

  await Promise.all(
    list.map(async (a) => {
      const dir = `assets/avatars/${a.name}/`;
      const root = await loader.loadAsync(dir + a.fbx);
      // the FBX files carry an ambient light from 3ds Max; with a crowd those add up to floodlighting
      const extras = [];
      root.traverse((o) => {
        if (o.isLight || o.isCamera) extras.push(o);
      });
      extras.forEach((o) => o.removeFromParent());
      dressUp(root, dir, a.textures);
      templates.push({ name: a.name, gender: a.gender, root, baseYaw: facingYaw(root) });
      tick();
    }),
  );
  await clipsLoaded;
  templates.sort((x, y) => x.name.localeCompare(y.name));
}

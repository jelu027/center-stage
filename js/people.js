// Realistic audience members: Rocketbox avatars with seated animations,
// eye contact with the speaker, nods, phones, yawns, coughs and applause.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as A from './anims.js';

const SEATED = {
  chair: { base: ['sit_chair_idle_neutral_01', 'sit_chair_idle_neutral_02', 'sit_chair_idle_relaxed_01', 'sit_chair_breathe_01'],
    distract: ['sit_chair_idle_look_around', 'sit_chair_idle_touch_face', 'sit_chair_gestic_thoughtful', 'sit_chair_idle_scratch_head'],
    yawn: 'sit_chair_idle_yawn', cough: 'sit_chair_idle_cough' },
};
const REACT = ['claphands_01', 'claphands_02', 'cell_phone_textmessage', 'cheer_03'];

export function clipNames() {
  const out = [];
  for (const g of ['f', 'm']) {
    for (const k of Object.values(SEATED)) for (const n of [...k.base, ...k.distract, k.yawn, k.cough]) out.push(`${g}_${n}`);
    for (const n of REACT) out.push(`${g}_${n}`);
  }
  return out;
}

// --- loading ----------------------------------------------------------------
const templates = [];
const texLoader = new THREE.TextureLoader();
const texCache = new Map();
function tex(url, srgb) {
  if (!texCache.has(url)) {
    const t = texLoader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texCache.set(url, t);
  }
  return texCache.get(url);
}

// FBXLoader asks for the original .tga files; we assign our compressed textures ourselves.
const ignoreTextures = new THREE.LoadingManager();
ignoreTextures.addHandler(/\.(tga|png|jpe?g|dds)$/i, { setPath() { return this; }, setCrossOrigin() { return this; }, load: () => new THREE.Texture() });

function dressUp(root, dir, textures) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = true;
    const mats = [].concat(o.material).map((m) => {
      const n = (m.name || '').toLowerCase();
      const part = n.includes('opacity') ? 'opacity' : n.includes('head') ? 'head' : 'body';
      const t = textures[part] || {};
      const mat = new THREE.MeshStandardMaterial({ name: m.name, roughness: part === 'head' ? 0.52 : 0.82, metalness: 0 });
      if (t.map) mat.map = tex(dir + t.map, true);
      if (t.normal) { mat.normalMap = tex(dir + t.normal, false); mat.normalScale.set(0.8, -0.8); }
      if (part === 'opacity') { mat.alphaTest = 0.4; mat.side = THREE.DoubleSide; mat.roughness = 0.7; }
      return mat;
    });
    o.material = mats.length === 1 ? mats[0] : mats;
  });
}

export async function loadPeople(onProgress) {
  if (templates.length) return;
  const list = await (await fetch('assets/avatars/avatars.json')).json();
  const names = clipNames();
  const total = list.length + names.length;
  let done = 0;
  const tick = () => onProgress?.(++done / total);
  const loader = new FBXLoader(ignoreTextures);
  const clipsP = A.loadClips(names, tick);
  await Promise.all(list.map(async (a) => {
    const dir = `assets/avatars/${a.name}/`;
    const root = await loader.loadAsync(dir + a.fbx);
    // the FBX files carry an ambient light from 3ds Max; with a crowd those add up to floodlighting
    const extras = [];
    root.traverse((o) => { if (o.isLight || o.isCamera) extras.push(o); });
    extras.forEach((o) => o.removeFromParent());
    dressUp(root, dir, a.textures);
    // which way does this avatar face? left hip minus right hip, crossed with up
    root.updateMatrixWorld(true);
    const l = root.getObjectByName('Bip01_L_Thigh').getWorldPosition(new THREE.Vector3());
    const r = root.getObjectByName('Bip01_R_Thigh').getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3().subVectors(l, r).cross(new THREE.Vector3(0, 1, 0)).normalize();
    templates.push({ name: a.name, gender: a.gender, root, baseYaw: Math.atan2(fwd.x, fwd.z) });
    tick();
  }));
  await clipsP;
  templates.sort((x, y) => x.name.localeCompare(y.name));
}

// --- helpers for aiming bones -----------------------------------------------
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _dq = new THREE.Quaternion(), _id = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

function rotateBoneWorld(bone, dq) {
  bone.getWorldQuaternion(_q);
  _q.premultiply(dq);
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(_q));
  bone.updateMatrixWorld(true);
}
function aimBone(bone, localF, target, weight, maxAngle) {
  if (!bone || weight <= 0.001) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldPosition(_v);
  bone.getWorldQuaternion(_q);
  const cur = _v2.copy(localF).applyQuaternion(_q);
  const want = _v3.subVectors(target, _v).normalize();
  _dq.setFromUnitVectors(cur, want);
  const ang = 2 * Math.acos(Math.min(1, Math.abs(_dq.w)));
  const k = weight * Math.min(1, maxAngle / Math.max(ang, 1e-5));
  _dq.copy(_id.identity().slerp(_dq, k));
  rotateBoneWorld(bone, _dq);
}
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// --- a person ---------------------------------------------------------------
export class Person {
  constructor(tpl, seat, opts) {
    this.tpl = tpl;
    this.seat = seat;
    this.kind = 'chair';
    this.g = tpl.gender;
    this.root = SkeletonUtils.clone(tpl.root);
    this.root.scale.setScalar(0.01 * (0.96 + Math.random() * 0.07));
    this.root.rotation.y = seat.yaw - tpl.baseYaw;
    if (!opts.shadows) this.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.mixer = new THREE.AnimationMixer(this.root);
    this.mixer.addEventListener('finished', (e) => this.onFinished(e));

    const set = SEATED[this.kind];
    this.baseName = this.n(pick(set.base));
    this.distractName = Math.random() < 0.45 ? this.n('cell_phone_textmessage') : this.n(pick(set.distract));
    this.lower = this.mixer.clipAction(A.lowerClip(this.baseName));
    this.upper = this.mixer.clipAction(A.upperClip(this.baseName));
    const t0 = Math.random() * A.clip(this.baseName).duration;
    const speed = 0.85 + Math.random() * 0.3;
    for (const a of [this.lower, this.upper]) { a.time = t0; a.timeScale = speed; a.play(); }
    this.upperName = this.baseName;
    this.lowerName = this.baseName;

    this.bones = {
      head: this.root.getObjectByName('Bip01_Head'),
      neck: this.root.getObjectByName('Bip01_Neck'),
      eyeL: this.root.getObjectByName('Bip01_LEye') || this.root.getObjectByName('Bip01_L_Eye'),
      eyeR: this.root.getObjectByName('Bip01_REye') || this.root.getObjectByName('Bip01_R_Eye'),
      pelvis: this.root.getObjectByName('Bip01_Pelvis'),
      footL: this.root.getObjectByName('Bip01_L_Foot'),
      footR: this.root.getObjectByName('Bip01_R_Foot'),
    };
    this.eyeRest = { L: this.bones.eyeL?.quaternion.clone(), R: this.bones.eyeR?.quaternion.clone() };

    // sit the pelvis on the seat
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
    const pel = this.bones.pelvis.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(Math.sin(seat.yaw), 0, Math.cos(seat.yaw));
    this.root.position.x += seat.x - pel.x + fwd.x * 0.04;
    this.root.position.z += seat.z - pel.z + fwd.z * 0.04;
    this.root.position.y += seat.y + 0.09 - pel.y;
    this.seatY = this.root.position.y;
    this.root.updateMatrixWorld(true);

    // what "straight ahead" means for the neck, head and eyes in their own space
    const localF = (bone) => { if (!bone) return null; bone.getWorldQuaternion(_q); return fwd.clone().applyQuaternion(_q.invert()); };
    this.fwdLocal = { neck: localF(this.bones.neck), head: localF(this.bones.head), eyeL: localF(this.bones.eyeL), eyeR: localF(this.bones.eyeR) };

    this.thresh = Math.random();          // how easily they drift off
    this.mode = 'watch';
    this.look = 0; this.lookGoal = 0;
    this.lookTarget = new THREE.Vector3(seat.x + fwd.x * 3, seat.y + 0.8, seat.z + fwd.z * 3);
    this.goalTarget = this.lookTarget.clone();
    this.nodT = 0; this.stand = 0; this.standGoal = 0;
    this.neighbor = null;
    this.skip = 0; this.acc = 0;
    this.far = opts.far || false;
  }

  n(base) { return `${this.g}_${base}`; }

  setUpper(name, fade = 0.6, once = false) {
    if (!A.has(name) || (this.upperName === name && !once)) return;
    const next = this.mixer.clipAction(A.upperClip(name));
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    next.enabled = true;
    next.fadeIn(fade).play();
    if (this.upper !== next) this.upper.fadeOut(fade);
    this.upper = next;
    this.upperName = name;
    this.oneShot = once;
  }
  setLower(name, fade = 0.8) {
    if (!A.has(name) || this.lowerName === name) return;
    const next = this.mixer.clipAction(A.lowerClip(name));
    next.reset(); next.enabled = true; next.fadeIn(fade).play();
    this.lower.fadeOut(fade);
    this.lower = next;
    this.lowerName = name;
  }
  onFinished(e) {
    if (e.action === this.upper && this.oneShot) { this.oneShot = false; this.applyMode(true); }
  }
  playOnce(kind) {
    if (this.oneShot || this.mode === 'clap' || this.mode === 'stand') return false;
    const name = this.n(SEATED[this.kind][kind]);
    this.setUpper(name, 0.4, true);
    return true;
  }
  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.applyMode(false);
  }
  applyMode() {
    if (this.oneShot) return;
    switch (this.mode) {
      case 'watch': case 'chat':
        this.setUpper(this.baseName); this.setLower(this.baseName); this.standGoal = 0; break;
      case 'distract':
        this.setUpper(this.distractName); this.setLower(this.baseName); this.standGoal = 0; break;
      case 'clap':
        this.setUpper(this.n(Math.random() < 0.5 ? 'claphands_01' : 'claphands_02'), 0.35); this.setLower(this.baseName); this.standGoal = 0; break;
      case 'stand': {
        const c = this.n(Math.random() < 0.5 ? 'claphands_01' : 'claphands_02');
        this.setUpper(c, 0.5); this.setLower(c, 0.9); this.standGoal = 1; break;
      }
    }
  }
  nod() { if (this.nodT <= 0 && this.mode === 'watch' && !this.oneShot) this.nodT = 1.1; }

  update(dt, speakerHead) {
    // people far from the speaker are animated at a lower rate
    this.acc += dt;
    if (this.far && ++this.skip % 2) return;
    const step = this.acc; this.acc = 0;
    this.mixer.update(step);

    // standing up and sitting down: keep the feet on the floor while standing
    this.stand = damp(this.stand, this.standGoal, 2.5, step);
    if (this.stand > 0.01) {
      this.root.updateMatrixWorld(true);
      const fy = Math.min(this.bones.footL.getWorldPosition(_v).y, this.bones.footR.getWorldPosition(_v2).y);
      const lock = this.root.position.y + (this.seat.floorY + 0.09 - fy);
      this.root.position.y = this.seatY + (lock - this.seatY) * this.stand;
    } else this.root.position.y = this.seatY;
    this.root.updateMatrixWorld(true);

    // where to look
    let goal = 0;
    if (this.mode === 'watch' && !this.oneShot) { this.goalTarget.copy(speakerHead); goal = 1; }
    else if (this.mode === 'chat' && this.neighbor) { this.neighbor.bones.head.getWorldPosition(this.goalTarget); goal = 0.85; }
    else if (this.mode === 'clap' || this.mode === 'stand') { this.goalTarget.copy(speakerHead); goal = 0.7; }
    this.lookGoal = goal;
    this.look = damp(this.look, this.lookGoal, 2.2, step);
    this.lookTarget.lerp(this.goalTarget, 1 - Math.exp(-4 * step));

    const w = this.look;
    const f = this.fwdLocal;
    aimBone(this.bones.neck, f.neck, this.lookTarget, 0.4 * w, 0.7);
    aimBone(this.bones.head, f.head, this.lookTarget, w, 0.9);

    // a small nod while they listen
    if (this.nodT > 0) {
      this.nodT = Math.max(0, this.nodT - step);
      const phase = (1.1 - this.nodT) / 1.1;
      const ang = Math.sin(phase * Math.PI * 3) * 0.12 * (1 - phase);
      const h = this.bones.head;
      h.getWorldQuaternion(_q);
      const facing = _v.copy(f.head).applyQuaternion(_q);
      const axis = _v2.crossVectors(UP, facing).normalize();
      rotateBoneWorld(h, _dq.setFromAxisAngle(axis, -ang));
    }

    // eyes: always reset, then look at the speaker (this is the eye contact)
    for (const s of ['L', 'R']) {
      const eye = this.bones['eye' + s];
      if (!eye || !this.eyeRest[s]) continue;
      eye.quaternion.copy(this.eyeRest[s]);
      aimBone(eye, f['eye' + s], this.lookTarget, Math.min(1, w * 1.2), 0.45);
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.root.removeFromParent();
  }
}

// Spread genders and avatars so neighbours rarely look identical.
export function makeCrowd(seats, n, opts, parent) {
  const people = [];
  const order = [];
  for (let i = 0; i < n; i++) order.push(templates[(i * 7 + Math.floor(i / templates.length) * 3) % templates.length]);
  for (let i = order.length - 1; i > 0; i--) {
    if (Math.random() < 0.5) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  }
  for (let i = 0; i < n && i < seats.length; i++) {
    const s = seats[i];
    const p = new Person(order[i], s, { shadows: opts.shadows, far: Math.hypot(s.x, s.z) > (opts.farDist || 99) });
    parent.add(p.root);
    people.push(p);
  }
  // each person's chat partner is whoever sits closest
  for (const p of people) {
    let best = null, bd = 1e9;
    for (const q of people) {
      if (q === p) continue;
      const d = Math.hypot(q.seat.x - p.seat.x, q.seat.z - p.seat.z);
      if (d < bd) { bd = d; best = q; }
    }
    p.neighbor = bd < 2.5 ? best : null;
  }
  return people;
}

export const templateCount = () => templates.length;

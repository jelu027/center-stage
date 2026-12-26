// One audience member: a cloned avatar sitting in a seat, with seated animations,
// eye contact with the speaker, nods, phones, yawns, coughs and applause.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as clips from './anims.js';
import { SEATED, PHONE, CLAPS } from './clips.js';
import { aimBone, rotateBoneWorld, localForward } from './bones.js';
import { damp, pick } from '../util.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _dq = new THREE.Quaternion();
const NOD_TIME = 1.1;

// modes: watch (look at you) | chat (look at a neighbour) | distract (phone, look around)
//        clap (clap in the seat) | stand (stand up and clap)
export class Person {
  constructor(template, seat, { shadows = false, far = false } = {}) {
    this.seat = seat;
    this.gender = template.gender;
    this.root = SkeletonUtils.clone(template.root);
    this.root.scale.setScalar(0.01 * (0.96 + Math.random() * 0.07)); // FBX is in centimetres
    this.root.rotation.y = seat.yaw - template.baseYaw;
    if (!shadows) {
      this.root.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
      });
    }

    this.mixer = new THREE.AnimationMixer(this.root);
    this.mixer.addEventListener('finished', (e) => this.onFinished(e));
    this.baseName = this.clip(pick(SEATED.base));
    this.distractName = this.clip(Math.random() < 0.45 ? PHONE : pick(SEATED.distract));
    // the lower body keeps sitting while reactions play on the upper body
    this.lower = this.mixer.clipAction(clips.lowerClip(this.baseName));
    this.upper = this.mixer.clipAction(clips.upperClip(this.baseName));
    const startAt = Math.random() * clips.clip(this.baseName).duration;
    const speed = 0.85 + Math.random() * 0.3;
    for (const action of [this.lower, this.upper]) {
      action.time = startAt;
      action.timeScale = speed;
      action.play();
    }
    this.upperName = this.baseName;
    this.lowerName = this.baseName;

    const bone = (name) => this.root.getObjectByName(name);
    this.bones = {
      head: bone('Bip01_Head'),
      neck: bone('Bip01_Neck'),
      eyeL: bone('Bip01_LEye') || bone('Bip01_L_Eye'),
      eyeR: bone('Bip01_REye') || bone('Bip01_R_Eye'),
      pelvis: bone('Bip01_Pelvis'),
      footL: bone('Bip01_L_Foot'),
      footR: bone('Bip01_R_Foot'),
    };
    this.eyeRest = {
      L: this.bones.eyeL?.quaternion.clone(),
      R: this.bones.eyeR?.quaternion.clone(),
    };

    const forward = new THREE.Vector3(Math.sin(seat.yaw), 0, Math.cos(seat.yaw));
    this.sitDown(forward);
    // what "straight ahead" means for the neck, head and eyes in their own space
    this.forward = {
      neck: localForward(this.bones.neck, forward),
      head: localForward(this.bones.head, forward),
      eyeL: localForward(this.bones.eyeL, forward),
      eyeR: localForward(this.bones.eyeR, forward),
    };

    this.thresh = Math.random(); // how easily they drift off
    this.mode = 'watch';
    this.oneShot = false;
    this.look = 0;
    this.lookTarget = new THREE.Vector3(
      seat.x + forward.x * 3,
      seat.y + 0.8,
      seat.z + forward.z * 3,
    );
    this.goalTarget = this.lookTarget.clone();
    this.nodT = 0;
    this.stand = 0;
    this.standGoal = 0;
    this.neighbor = null;
    this.far = far; // far people animate at half rate
    this.skip = 0;
    this.acc = 0;
  }

  clip(base) {
    return `${this.gender}_${base}`;
  }

  // Put the pelvis on the seat cushion.
  sitDown(forward) {
    const seat = this.seat;
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
    const pelvis = this.bones.pelvis.getWorldPosition(new THREE.Vector3());
    this.root.position.x += seat.x - pelvis.x + forward.x * 0.04;
    this.root.position.z += seat.z - pelvis.z + forward.z * 0.04;
    this.root.position.y += seat.y + 0.09 - pelvis.y;
    this.seatY = this.root.position.y;
    this.root.updateMatrixWorld(true);
  }

  setUpper(name, fade = 0.6, once = false) {
    if (!clips.has(name) || (this.upperName === name && !once)) return;
    const next = this.mixer.clipAction(clips.upperClip(name));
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
    if (!clips.has(name) || this.lowerName === name) return;
    const next = this.mixer.clipAction(clips.lowerClip(name));
    next.reset();
    next.enabled = true;
    next.fadeIn(fade).play();
    this.lower.fadeOut(fade);
    this.lower = next;
    this.lowerName = name;
  }

  onFinished(e) {
    if (e.action === this.upper && this.oneShot) {
      this.oneShot = false;
      this.applyMode();
    }
  }

  // A single cough or yawn; returns false if they are busy.
  playOnce(kind) {
    if (this.oneShot || this.mode === 'clap' || this.mode === 'stand') return false;
    this.setUpper(this.clip(SEATED[kind]), 0.4, true);
    return true;
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.applyMode();
  }

  applyMode() {
    if (this.oneShot) return;
    const clap = this.clip(pick(CLAPS));
    switch (this.mode) {
      case 'watch':
      case 'chat':
        this.setUpper(this.baseName);
        this.setLower(this.baseName);
        this.standGoal = 0;
        break;
      case 'distract':
        this.setUpper(this.distractName);
        this.setLower(this.baseName);
        this.standGoal = 0;
        break;
      case 'clap':
        this.setUpper(clap, 0.35);
        this.setLower(this.baseName);
        this.standGoal = 0;
        break;
      case 'stand':
        this.setUpper(clap, 0.5);
        this.setLower(clap, 0.9);
        this.standGoal = 1;
        break;
    }
  }

  nod() {
    if (this.nodT <= 0 && this.mode === 'watch' && !this.oneShot) this.nodT = NOD_TIME;
  }

  update(dt, speakerHead) {
    this.acc += dt;
    if (this.far && ++this.skip % 2) return;
    const step = this.acc;
    this.acc = 0;
    this.mixer.update(step);
    this.keepFeetOnFloor(step);
    this.lookAround(step, speakerHead);
  }

  // While standing, lift the body so the feet stay on the floor.
  keepFeetOnFloor(step) {
    this.stand = damp(this.stand, this.standGoal, 2.5, step);
    if (this.stand > 0.01) {
      this.root.updateMatrixWorld(true);
      const footY = Math.min(
        this.bones.footL.getWorldPosition(_a).y,
        this.bones.footR.getWorldPosition(_b).y,
      );
      const lock = this.root.position.y + (this.seat.floorY + 0.09 - footY);
      this.root.position.y = this.seatY + (lock - this.seatY) * this.stand;
    } else {
      this.root.position.y = this.seatY;
    }
    this.root.updateMatrixWorld(true);
  }

  lookAround(step, speakerHead) {
    let weight = 0;
    if (this.mode === 'watch' && !this.oneShot) {
      this.goalTarget.copy(speakerHead);
      weight = 1;
    } else if (this.mode === 'chat' && this.neighbor) {
      this.neighbor.bones.head.getWorldPosition(this.goalTarget);
      weight = 0.85;
    } else if (this.mode === 'clap' || this.mode === 'stand') {
      this.goalTarget.copy(speakerHead);
      weight = 0.7;
    }
    this.look = damp(this.look, weight, 2.2, step);
    this.lookTarget.lerp(this.goalTarget, 1 - Math.exp(-4 * step));

    const w = this.look;
    const f = this.forward;
    aimBone(this.bones.neck, f.neck, this.lookTarget, 0.4 * w, 0.7);
    aimBone(this.bones.head, f.head, this.lookTarget, w, 0.9);
    if (this.nodT > 0) this.nodHead(step);

    // eyes: reset, then look at the target (this is the eye contact)
    for (const side of ['L', 'R']) {
      const eye = this.bones['eye' + side];
      if (!eye || !this.eyeRest[side]) continue;
      eye.quaternion.copy(this.eyeRest[side]);
      aimBone(eye, f['eye' + side], this.lookTarget, Math.min(1, w * 1.2), 0.45);
    }
  }

  nodHead(step) {
    this.nodT = Math.max(0, this.nodT - step);
    const phase = (NOD_TIME - this.nodT) / NOD_TIME;
    const angle = Math.sin(phase * Math.PI * 3) * 0.12 * (1 - phase);
    const head = this.bones.head;
    head.getWorldQuaternion(_q);
    const facing = _a.copy(this.forward.head).applyQuaternion(_q);
    const axis = _b.crossVectors(UP, facing).normalize();
    rotateBoneWorld(head, _dq.setFromAxisAngle(axis, -angle));
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.root.removeFromParent();
  }
}

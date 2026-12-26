// One audience member: a cloned avatar sitting in a seat, with seated animations,
// eye contact with the speaker, nods, phones, yawns, coughs and applause. They can
// also get up and walk somewhere: to the front to say hi, or out of the hall.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import * as clips from './anims.js';
import { SEATED, STANDING, PHONE, CLAPS } from './clips.js';
import { aimBone, rotateBoneWorld, localForward } from './bones.js';
import { damp, pick } from '../util.js';

const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _dq = new THREE.Quaternion();
const NOD_TIME = 1.1;
const ARRIVED = 0.03; // metres

// The shortest turn from angle `a` to angle `b`.
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// modes: watch (look at you) | chat (look at a neighbour) | distract (phone, look around)
//        clap (clap in the seat) | stand (stand up and clap)
export class Person {
  constructor(template, seat, { shadows = false, far = false } = {}) {
    this.seat = seat;
    this.gender = template.gender;
    this.root = SkeletonUtils.clone(template.root);
    this.root.scale.setScalar(0.01 * (0.96 + Math.random() * 0.07)); // FBX is in centimetres
    this.baseYaw = template.baseYaw;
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
      root: bone('Bip01'),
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
    this.seatPos = this.root.position.clone();
    this.seatBip = this.bones.root.getWorldPosition(new THREE.Vector3());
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
    this.farSeat = far;
    this.skip = 0;
    this.acc = 0;

    // on their feet (see standUp): where they stand, which way they face, where they're going
    this.onFeet = false;
    this.away = false; // walked out of the hall
    this.pos = new THREE.Vector3();
    this.floorY = seat.floorY;
    this.heading = seat.yaw;
    this.headingGoal = seat.yaw;
    this.trip = null;
    this.feetUpper = STANDING.idle;
    this.settle = -1; // seconds until they sit back down
    this.settleFrom = new THREE.Vector3();
    this.oneShotT = 0;
    this.glanceAt = null;
    this.glanceT = 0;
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
    if (e.action === this.upper && this.oneShot) this.endOneShot();
  }

  endOneShot() {
    this.oneShot = false;
    this.oneShotT = 0;
    if (this.onFeet) this.setUpper(this.clip(this.feetUpper));
    else this.applyMode();
  }

  get busy() {
    return this.onFeet || this.away;
  }

  // A single cough, yawn or fidget; returns false if they are busy.
  playOnce(kind) {
    if (this.oneShot || this.busy || this.mode === 'clap' || this.mode === 'stand') return false;
    const clip = SEATED[kind];
    this.setUpper(this.clip(Array.isArray(clip) ? pick(clip) : clip), 0.4, true);
    return true;
  }

  // Their phone goes off: they dig it out and fumble with it for `seconds`.
  answerPhone(seconds) {
    if (this.oneShot || this.busy) return false;
    this.setUpper(this.clip(PHONE), 0.3, true);
    this.oneShotT = seconds;
    return true;
  }

  // Look at someone else for a few seconds: the phone that went off, the person leaving.
  glance(person, seconds) {
    if (person === this || this.busy) return;
    this.glanceAt = person;
    this.glanceT = seconds;
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    if (!this.busy) this.applyMode();
  }

  applyMode() {
    if (this.oneShot || this.busy) return;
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
    const listening = this.onFeet ? !this.trip : this.mode === 'watch';
    if (this.nodT <= 0 && listening && !this.oneShot) this.nodT = NOD_TIME;
  }

  // ---- on their feet ----

  standUp() {
    if (this.onFeet) return;
    this.oneShot = false;
    this.oneShotT = 0;
    this.onFeet = true;
    this.far = false;
    this.settle = -1;
    this.bones.root.getWorldPosition(this.pos);
    this.feetUpper = STANDING.idle;
    this.setUpper(this.clip(STANDING.idle), 0.8);
    this.setLower(this.clip(STANDING.idle), 0.8);
    this.standGoal = 1;
  }

  // Walk through `points` ([x, floorY, z] each), then call `done`.
  walkTo(points, done) {
    this.standUp();
    this.trip = {
      points: points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      from: new THREE.Vector3(this.pos.x, this.floorY, this.pos.z),
      done,
    };
  }

  // Turn to face a point while standing still.
  face(target) {
    this.headingGoal = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
  }

  // Standing and chatting: a wave, then talking with their hands (or just listening).
  wave() {
    if (!this.onFeet || this.trip) return;
    this.setUpper(this.clip(STANDING.wave), 0.4, true);
  }

  chat(talking) {
    this.feetUpper = talking ? STANDING.talk : STANDING.idle;
    if (this.onFeet && !this.trip && !this.oneShot) this.setUpper(this.clip(this.feetUpper), 0.6);
  }

  // Back in front of their seat: turn to the stage and sit down.
  sitBack() {
    this.headingGoal = this.seat.yaw;
    this.settle = 0.6;
  }

  // Out of the door: gone until the next talk.
  leave() {
    this.trip = null;
    this.onFeet = false;
    this.away = true;
    this.root.visible = false;
  }

  // Straight back to sitting in their seat, as if they never moved.
  reset() {
    this.trip = null;
    this.onFeet = false;
    this.away = false;
    this.root.visible = true;
    this.settle = -1;
    this.stand = this.standGoal = 0;
    this.far = this.farSeat;
    this.heading = this.headingGoal = this.seat.yaw;
    this.floorY = this.seat.floorY;
    this.root.position.copy(this.seatPos);
    this.root.rotation.y = this.seat.yaw - this.baseYaw;
    this.mixer.stopAllAction();
    this.oneShot = false;
    this.oneShotT = 0;
    this.glanceT = 0;
    this.upper = this.mixer.clipAction(clips.upperClip(this.baseName));
    this.lower = this.mixer.clipAction(clips.lowerClip(this.baseName));
    for (const action of [this.upper, this.lower]) {
      action.reset().setLoop(THREE.LoopRepeat, Infinity).play();
    }
    this.upperName = this.lowerName = this.baseName;
    this.applyMode();
  }

  // Move along the trip, turn, and pin the body to where they stand.
  steer(step) {
    if (this.trip && this.stand > 0.85) this.walk(step);
    if (this.settle >= 0) this.sitDownAgain(step);
    this.heading += turn(this.heading, this.headingGoal) * (1 - Math.exp(-5 * step));
    this.root.rotation.y = this.heading - this.baseYaw;
    this.root.updateMatrixWorld(true);
    const bip = this.bones.root.getWorldPosition(_b);
    this.root.position.x += this.pos.x - bip.x;
    this.root.position.z += this.pos.z - bip.z;
  }

  walk(step) {
    const trip = this.trip;
    const walk = this.clip(STANDING.walk);
    this.setUpper(walk, 0.35);
    this.setLower(walk, 0.35);
    const next = trip.points[0];
    _a.set(next.x - this.pos.x, 0, next.z - this.pos.z);
    const left = _a.length();
    const moved = Math.min(left, clips.stride(walk) * this.root.scale.x * step);
    if (left > 1e-4) {
      this.pos.addScaledVector(_a.normalize(), moved);
      this.headingGoal = Math.atan2(_a.x, _a.z);
    }
    // the floor climbs or drops with the steps along the way
    const length = Math.hypot(next.x - trip.from.x, next.z - trip.from.z) || 1;
    const k = Math.min(1, 1 - (left - moved) / length);
    this.floorY = trip.from.y + (next.y - trip.from.y) * k;
    if (left - moved > ARRIVED) return;
    trip.from.copy(next);
    trip.points.shift();
    if (trip.points.length) return;
    this.trip = null;
    this.setUpper(this.clip(this.feetUpper), 0.4);
    this.setLower(this.clip(STANDING.idle), 0.4);
    trip.done?.();
  }

  sitDownAgain(step) {
    if (this.settle > 0) {
      this.settle = Math.max(0, this.settle - step);
      if (this.settle > 0) return;
      this.setUpper(this.clip(this.baseName), 0.9);
      this.setLower(this.clip(this.baseName), 0.9);
      this.standGoal = 0;
      this.settleFrom.copy(this.pos);
    }
    // slide back over the seat as they sit
    this.pos.lerpVectors(this.seatBip, this.settleFrom, this.stand);
    if (this.stand > 0.02) return;
    this.onFeet = false;
    this.settle = -1;
    this.far = this.farSeat;
    this.heading = this.seat.yaw;
    this.root.position.copy(this.seatPos);
    this.root.rotation.y = this.seat.yaw - this.baseYaw;
    this.applyMode();
  }

  update(dt, speakerHead) {
    if (this.away) return;
    this.acc += dt;
    if (this.far && ++this.skip % 2) return;
    const step = this.acc;
    this.acc = 0;
    this.mixer.update(step);
    if (this.oneShotT > 0) {
      this.oneShotT -= step;
      if (this.oneShotT <= 0 && this.oneShot) this.endOneShot();
    }
    if (this.onFeet) this.steer(step);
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
      const lock = this.root.position.y + (this.floorY + 0.09 - footY);
      this.root.position.y = this.seatY + (lock - this.seatY) * this.stand;
    } else {
      this.root.position.y = this.seatY;
    }
    this.root.updateMatrixWorld(true);
  }

  lookAround(step, speakerHead) {
    let weight = 0;
    if (this.glanceT > 0) this.glanceT -= step;
    if (this.onFeet) {
      // walking: eyes on the way ahead; standing: on you
      if (!this.trip && this.settle < 0 && !this.oneShot) {
        this.goalTarget.copy(speakerHead);
        weight = 1;
      }
    } else if (this.glanceT > 0 && !this.oneShot && this.mode !== 'clap' && this.mode !== 'stand') {
      this.glanceAt.bones.head.getWorldPosition(this.goalTarget);
      weight = 0.9;
    } else if (this.mode === 'watch' && !this.oneShot) {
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

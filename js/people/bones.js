// Turning bones toward a point on top of the animation: how people look at you.
import * as THREE from 'three';

const _pos = new THREE.Vector3();
const _cur = new THREE.Vector3();
const _want = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _parent = new THREE.Quaternion();
const _delta = new THREE.Quaternion();
const _identity = new THREE.Quaternion();

// Apply a world-space rotation `dq` to a bone, keeping its parent where it is.
export function rotateBoneWorld(bone, dq) {
  bone.getWorldQuaternion(_q);
  _q.premultiply(dq);
  bone.parent.getWorldQuaternion(_parent);
  bone.quaternion.copy(_parent.invert().multiply(_q));
  bone.updateMatrixWorld(true);
}

// Rotate `bone` so its local forward axis points at `target`.
// weight: 0 = leave as animated, 1 = fully aimed. maxAngle limits the turn (radians).
export function aimBone(bone, localForward, target, weight, maxAngle) {
  if (!bone || weight <= 0.001) return;
  bone.updateWorldMatrix(true, false);
  bone.getWorldPosition(_pos);
  bone.getWorldQuaternion(_q);
  _cur.copy(localForward).applyQuaternion(_q);
  _want.subVectors(target, _pos).normalize();
  _delta.setFromUnitVectors(_cur, _want);
  const angle = 2 * Math.acos(Math.min(1, Math.abs(_delta.w)));
  const k = weight * Math.min(1, maxAngle / Math.max(angle, 1e-5));
  _delta.copy(_identity.identity().slerp(_delta, k));
  rotateBoneWorld(bone, _delta);
}

// The bone's local axis that points along `worldForward` right now.
export function localForward(bone, worldForward) {
  if (!bone) return null;
  bone.getWorldQuaternion(_q);
  return worldForward.clone().applyQuaternion(_q.invert());
}

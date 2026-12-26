// Your eyes: a slight breathing sway, and turning your head with the mouse or a finger.
import * as THREE from 'three';
import { camera } from './renderer.js';
import { damp } from '../util.js';

const MAX_YAW = 0.55; // radians left/right
const MAX_PITCH = 0.28; // radians up/down

let pointerX = 0;
let pointerY = 0;
let lookX = 0;
let lookY = 0;
const dir = new THREE.Vector3();
const target = new THREE.Vector3();

window.addEventListener('pointermove', (e) => {
  if (e.target.closest?.('.panel')) return; // not while using a panel
  pointerX = (e.clientX / window.innerWidth) * 2 - 1;
  pointerY = (e.clientY / window.innerHeight) * 2 - 1;
});

// view: { pos, look } from the theatre; t: seconds since start
export function updateCamera(view, dt, t) {
  lookX = damp(lookX, pointerX, 2.5, dt);
  lookY = damp(lookY, pointerY, 2.5, dt);
  camera.position.set(
    view.pos.x + Math.sin(t * 0.5) * 0.01,
    view.pos.y + Math.sin(t * 1.3) * 0.005,
    view.pos.z,
  );
  dir.subVectors(view.look, view.pos).normalize();
  const yaw = Math.atan2(dir.x, -dir.z) + lookX * MAX_YAW;
  const pitch = Math.asin(dir.y) - lookY * MAX_PITCH;
  target
    .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    .add(camera.position);
  camera.lookAt(target);
}

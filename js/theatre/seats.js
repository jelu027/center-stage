// Tiered rows of velvet seats, drawn as instanced meshes, and the order they fill up in.
import * as THREE from 'three';
import { pbr, std } from '../engine/materials.js';
import { box } from '../engine/geometry.js';
import { FLOOR_Y } from './hall.js';

const ROWS = 11;
const ROW_DEPTH = 1.0;
const ROW_RISE = 0.22;
const FIRST_ROW_Z = -5.3;
const SEATS_PER_ROW = 27;
const SEAT_SPACING = 0.6;
const AISLE_HALF_WIDTH = 0.7;
const CUSHION_TOP = 0.46;

function seatSlots() {
  const slots = [];
  for (let r = 0; r < ROWS; r++) {
    const z = FIRST_ROW_Z - r * ROW_DEPTH;
    const y = FLOOR_Y + r * ROW_RISE;
    for (let k = 0; k < SEATS_PER_ROW; k++) {
      const x = -7.8 + k * SEAT_SPACING;
      if (Math.abs(x) >= AISLE_HALF_WIDTH) slots.push({ x, y, z, row: r });
    }
  }
  return slots;
}

function risers(g) {
  const carpet = pbr('dirty_carpet', { color: 0x6e2a2a, env: 0.3 });
  for (let r = 1; r < ROWS; r++) {
    const h = r * ROW_RISE;
    // wall to wall, so the side aisles and the exit doors sit on the same steps
    box(g, 24, h, ROW_DEPTH, carpet, 0, FLOOR_Y + h / 2, FIRST_ROW_Z - r * ROW_DEPTH, {
      uvScale: 2,
      cast: false,
    });
  }
}

function seatMeshes(g, slots) {
  const velvet = pbr('velour_velvet', { color: 0x7c1220, env: 0.35 });
  const n = slots.length;
  const cushion = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.12, 0.46), velvet, n);
  const back = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.62, 0.09), velvet, n);
  const arm = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.06, 0.2, 0.46),
    std(0x241814, { roughness: 0.5 }),
    n,
  );
  const m = new THREE.Matrix4();
  slots.forEach((s, i) => {
    cushion.setMatrixAt(i, m.makeTranslation(s.x, s.y + 0.4, s.z));
    back.setMatrixAt(i, m.makeRotationX(-0.12).setPosition(s.x, s.y + 0.72, s.z - 0.26));
    arm.setMatrixAt(i, m.makeTranslation(s.x + 0.3, s.y + 0.58, s.z));
  });
  for (const mesh of [cushion, back, arm]) {
    mesh.receiveShadow = true;
    g.add(mesh);
  }
}

// The floor height of the row of steps at depth z.
export function floorAt(z) {
  const row = Math.round((FIRST_ROW_Z - z) / ROW_DEPTH);
  return FLOOR_Y + Math.min(ROWS - 1, Math.max(0, row)) * ROW_RISE;
}
// Depth of the walkway in front of a row's seats, and the side aisles beyond the seats.
export const rowGap = (row) => FIRST_ROW_Z - row * ROW_DEPTH + 0.38;
export const SIDE_AISLE_X = 8.6;

// Returns seats for people, front and centre first, with some randomness so it looks natural.
export function buildSeats(g) {
  const slots = seatSlots();
  risers(g);
  seatMeshes(g, slots);
  return slots
    .map((s) => ({
      x: s.x,
      y: s.y + CUSHION_TOP,
      z: s.z,
      yaw: 0, // facing the stage
      floorY: s.y,
      row: s.row,
      score: s.row * 0.9 + Math.abs(s.x) * 0.35 + Math.random() * 5,
    }))
    .sort((a, b) => a.score - b.score);
}

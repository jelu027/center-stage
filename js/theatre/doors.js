// The two side doors halfway up the hall, the way out for anyone who leaves mid-talk.
import * as THREE from 'three';
import { pbr, std } from '../engine/materials.js';
import { box } from '../engine/geometry.js';
import { exitSign } from './hall.js';
import { floorAt } from './seats.js';
import { damp } from '../util.js';

const DOOR_Z = -10.3; // in line with the sixth row
const WALL_X = 12;
const WIDTH = 1.0;
const HEIGHT = 2.1;
const OPEN_ANGLE = 1.3; // radians, swinging into the hall

function door(g, side, wood, metal) {
  const y = floorAt(DOOR_Z);
  const x = side * (WALL_X - 0.02);
  const ry = -side * (Math.PI / 2); // facing into the hall
  // the lit corridor behind it: in a dark hall, the light from an opening door catches your eye
  const corridor = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH, HEIGHT),
    new THREE.MeshBasicMaterial({ color: 0xb08a5c, fog: false }),
  );
  corridor.position.set(x, y + HEIGHT / 2, DOOR_Z);
  corridor.rotation.y = ry;
  g.add(corridor);
  // the frame: two jambs and the lintel
  const frame = std(0x1a1210);
  for (const dz of [-1, 1]) {
    box(g, 0.1, HEIGHT, 0.08, frame, x, y + HEIGHT / 2, DOOR_Z + dz * (WIDTH / 2 + 0.04), {
      cast: false,
    });
  }
  box(g, 0.1, 0.08, WIDTH + 0.16, frame, x, y + HEIGHT + 0.04, DOOR_Z, { cast: false });

  // the leaf hangs from its hinge on the stage side
  const hinge = new THREE.Group();
  hinge.position.set(side * (WALL_X - 0.06), y, DOOR_Z + WIDTH / 2);
  const leaf = box(hinge, 0.05, HEIGHT, WIDTH, wood, 0, HEIGHT / 2, -WIDTH / 2, { uvScale: 1 });
  box(leaf, 0.06, 0.04, WIDTH * 0.7, metal, -side * 0.05, 0, 0, { cast: false });
  g.add(hinge);
  exitSign(g, side * (WALL_X - 0.03), y + HEIGHT + 0.35, DOOR_Z, ry, 0.6);
  return { hinge, side, open: 0, goal: 0, timer: null };
}

export function buildDoors(g) {
  const wood = pbr('rosewood_veneer1', { color: 0x3a2a20, rough: 0.6 });
  const metal = std(0x9a9a9e, { metalness: 0.8, roughness: 0.35 });
  const doors = { [-1]: door(g, -1, wood, metal), [1]: door(g, 1, wood, metal) };
  return {
    // Where to stand just inside the door on side -1 (left) or 1 (right), and the doorway.
    inside: (side) => new THREE.Vector3(side * (WALL_X - 0.9), floorAt(DOOR_Z), DOOR_Z),
    through: (side) => new THREE.Vector3(side * (WALL_X - 0.15), floorAt(DOOR_Z), DOOR_Z),
    // Open the door, and let it swing shut on its own after `seconds`.
    open(side, seconds = 2.5) {
      const d = doors[side];
      d.goal = 1;
      clearTimeout(d.timer);
      d.timer = setTimeout(() => (d.goal = 0), seconds * 1000);
    },
    update(dt) {
      for (const d of Object.values(doors)) {
        d.open = damp(d.open, d.goal, d.goal ? 5 : 3, dt);
        d.hinge.rotation.y = d.side * d.open * OPEN_ANGLE;
      }
    },
  };
}

// The room itself: carpet, wood-panelled walls, the stage, curtains, sconces and exit signs.
import * as THREE from 'three';
import { pbr, std, canvasTex } from '../engine/materials.js';
import { box, surface } from '../engine/geometry.js';

export const FLOOR_Y = -1.1; // the hall floor; the stage top is at 0

function curtain(g, material, w, h, x, y, z) {
  const geo = new THREE.PlaneGeometry(w, h, 90, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, Math.sin(pos.getX(i) * 8) * 0.09); // folds
    uv.setXY(i, (uv.getX(i) * w) / 0.8, (uv.getY(i) * h) / 0.8);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  g.add(mesh);
}

let exitMaterial = null;
// A green EXIT sign facing into the hall.
export function exitSign(g, x, y, z, ry = 0, width = 0.9) {
  exitMaterial ??= new THREE.MeshBasicMaterial({
    fog: false,
    map: canvasTex(256, 96, (c, w, h) => {
      c.fillStyle = '#0a3d1c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#5dff9a';
      c.font = 'bold 64px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('EXIT', w / 2, h / 2 + 4);
    }),
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.38), exitMaterial);
  sign.position.set(x, y, z);
  sign.rotation.y = ry;
  g.add(sign);
}

function exitSigns(g) {
  for (const x of [-8.5, 8.5]) exitSign(g, x, FLOOR_Y + 6.2, -25.9);
}

export function buildHall(g) {
  const wall = pbr('rosewood_veneer1', { color: 0x4a362b, rough: 0.75, env: 0.6 });
  const carpet = pbr('dirty_carpet', { color: 0x8a3a3a, env: 0.3 });
  surface(g, 24, 34, carpet, [0, FLOOR_Y + 0.001, -9], [-Math.PI / 2, 0], 2);
  surface(g, 34, 11, wall, [-12, FLOOR_Y + 5.5, -9], [0, Math.PI / 2], 2.5);
  surface(g, 34, 11, wall, [12, FLOOR_Y + 5.5, -9], [0, -Math.PI / 2], 2.5);
  surface(g, 24, 11, wall, [0, FLOOR_Y + 5.5, -26], [0, 0], 2.5);
  surface(g, 24, 34, std(0x120e10, { roughness: 1 }), [0, FLOOR_Y + 11, -9], [Math.PI / 2, 0], 4);

  // stage floor, its front edge and the footlights along it
  const stageWood = pbr('wood_floor', { color: 0x9a7a5c, rough: 0.8, env: 0.5 });
  surface(g, 16, 9, stageWood, [0, 0, 1.5], [-Math.PI / 2, 0], 2.5);
  box(g, 16, 1.1, 0.06, std(0x140e0b), 0, -0.55, -3.0);
  const footlight = new THREE.MeshBasicMaterial({ color: 0xffcf8a });
  for (let x = -7; x <= 7.01; x += 0.9) {
    box(g, 0.2, 0.05, 0.08, footlight, x, 0.03, -2.93, { cast: false, receive: false });
  }

  const velvet = pbr('velour_velvet', { color: 0x8a1222, env: 0.4, side: THREE.DoubleSide });
  curtain(g, velvet, 3.4, 7.5, -6.4, 3.75, -2.7);
  curtain(g, velvet, 3.4, 7.5, 6.4, 3.75, -2.7);
  curtain(g, velvet, 16, 1.6, 0, 6.9, -2.75);

  // wall sconces climb with the rows of seats
  const sconce = new THREE.MeshBasicMaterial({ color: 0xffb870 });
  for (let z = -4; z >= -22; z -= 4.5) {
    for (const x of [-11.95, 11.95]) {
      box(g, 0.06, 0.35, 0.22, sconce, x, FLOOR_Y + 3.2 - z * 0.06, z, { cast: false });
    }
  }
  exitSigns(g);
}

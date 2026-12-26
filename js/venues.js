// The theatre you practise in. The builder adds the hall to `g` and returns the seats
// (in the order they fill up), the camera, and how the lights change when you go live.
// The speaker stands on stage near the origin looking toward -z.
import * as THREE from 'three';
import { pbr, std, box, canvasTex } from './world.js';

// A flat surface with texture tiles of `tile` metres.
function surf(g, w, h, mat, x, y, z, rx, ry, tile = 2, { receive = true, cast = false } = {}) {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
  m.receiveShadow = receive; m.castShadow = cast;
  g.add(m);
  return m;
}
// Floor, ceiling and the walls of a box-shaped room, facing inward.

// Paper notes with your topic on them.
function notesPaper(topic) {
  return canvasTex(700, 500, (c, w, h) => {
    c.fillStyle = '#f6f2e7'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(80,120,200,.22)'; c.lineWidth = 2;
    for (let y = 120; y < h; y += 44) { c.beginPath(); c.moveTo(30, y); c.lineTo(w - 30, y); c.stroke(); }
    c.fillStyle = '#2b2418'; c.font = 'bold 40px Georgia';
    const words = topic.split(/\s+/); const lines = []; let line = '';
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w - 80 && line) { lines.push(line); line = wd; } else line = t; }
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((l, i) => c.fillText(l, 40, 70 + i * 44));
    c.font = '30px Georgia'; c.fillStyle = '#5a4a32';
    ['1. Hook: why should they care?', '2. One story or example', '3. Your main point', '4. Close: say it again, simply'].forEach((l, i) => c.fillText(l, 50, 210 + i * 66));
  });
}
function makeNotes(parent, x, y, z, rx, scale = 1) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.297 * scale, 0.21 * scale), mat);
  m.position.set(x, y, z); m.rotation.set(rx, 0, 0.05);
  m.receiveShadow = true;
  parent.add(m);
  return (topic) => { mat.map?.dispose(); mat.map = notesPaper(topic); mat.needsUpdate = true; };
}

// A gooseneck microphone, pointing at the speaker's mouth.
function makeMic(g, base, mouth) {
  const metal = std(0x18181b, { metalness: 0.85, roughness: 0.32 });
  const end = new THREE.Vector3().lerpVectors(base, mouth, 0.36);
  end.y = mouth.y - 0.2;
  const curve = new THREE.CatmullRomCurve3([base.clone(), base.clone().add(new THREE.Vector3(0, 0.12, 0.02)),
    new THREE.Vector3().lerpVectors(base, end, 0.7).add(new THREE.Vector3(0, 0.08, 0)), end]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.007, 8), metal));
  const head = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.08, 18), metal);
  cap.rotation.x = Math.PI / 2;
  const foam = new THREE.Mesh(new THREE.SphereGeometry(0.024, 18, 14), std(0x161618, { roughness: 1 }));
  foam.scale.set(1, 1, 1.3); foam.position.z = 0.045;
  head.add(cap, foam);
  head.position.copy(end); head.lookAt(mouth);
  g.add(head);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x401014 });
  const led = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 20), ledMat);
  led.position.copy(base).add(new THREE.Vector3(0, 0.02, 0)); led.rotation.x = Math.PI / 2;
  g.add(led);
  return ledMat;
}

function glare() {
  return canvasTex(128, 128, (c, w, h) => {
    const grd = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,248,230,1)'); grd.addColorStop(0.2, 'rgba(255,220,160,.55)'); grd.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
  });
}

export const THEATRE = {
  name: 'Theatre', blurb: 'The big one. Lights, a stage and a full house.',
  sizes: [0, 20, 50, 100], hdri: 'theater_02', env: 0.1, exposure: 0.85, reverb: 1.8, shadows: false, farDist: 9,
  voice: { pa: true, dry: 0.75, delay: 0.045, wet: 1.1 },
  async build(g) {
    const FLOOR = -1.1;
    const wall = pbr('rosewood_veneer1', { color: 0x4a362b, rough: 0.75, env: 0.6 });
    const carpet = pbr('dirty_carpet', { color: 0x8a3a3a, env: 0.3 });
    // hall
    surf(g, 24, 34, carpet, 0, FLOOR + 0.001, -9, -Math.PI / 2, 0, 2);
    surf(g, 34, 11, wall, -12, FLOOR + 5.5, -9, 0, Math.PI / 2, 2.5);
    surf(g, 34, 11, wall, 12, FLOOR + 5.5, -9, 0, -Math.PI / 2, 2.5);
    surf(g, 24, 11, wall, 0, FLOOR + 5.5, -26, 0, 0, 2.5);
    surf(g, 24, 34, std(0x120e10, { roughness: 1 }), 0, FLOOR + 11, -9, Math.PI / 2, 0, 4);
    // stage
    const stageWood = pbr('wood_floor', { color: 0x9a7a5c, rough: 0.8, env: 0.5 });
    surf(g, 16, 9, stageWood, 0, 0, 1.5, -Math.PI / 2, 0, 2.5);
    box(g, 16, 1.1, 0.06, std(0x140e0b), 0, -0.55, -3.0);
    const foot = new THREE.MeshBasicMaterial({ color: 0xffcf8a });
    for (let x = -7; x <= 7.01; x += 0.9) box(g, 0.2, 0.05, 0.08, foot, x, 0.03, -2.93, { cast: false, receive: false });
    // curtains
    const velvetRed = pbr('velour_velvet', { color: 0x8a1222, env: 0.4 });
    const curtain = (w, hh, x, y, z) => {
      const geo = new THREE.PlaneGeometry(w, hh, 90, 1);
      const p = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) { p.setZ(i, Math.sin(p.getX(i) * 8) * 0.09); uv.setXY(i, uv.getX(i) * w / 0.8, uv.getY(i) * hh / 0.8); }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, velvetRed); m.material.side = THREE.DoubleSide;
      m.position.set(x, y, z); g.add(m);
    };
    curtain(3.4, 7.5, -6.4, 3.75, -2.7); curtain(3.4, 7.5, 6.4, 3.75, -2.7); curtain(16, 1.6, 0, 6.9, -2.75);

    // tiered rows of velvet seats
    const ROWS = 11, ROW_D = 1.0, RISE = 0.22, FIRST_Z = -5.3;
    const seatMat = pbr('velour_velvet', { color: 0x7c1220, env: 0.35 });
    const riserMat = pbr('dirty_carpet', { color: 0x6e2a2a, env: 0.3 });
    const slots = [];
    for (let r = 0; r < ROWS; r++) {
      const z = FIRST_Z - r * ROW_D, y = FLOOR + r * RISE;
      if (r > 0) box(g, 22, r * RISE, ROW_D, riserMat, 0, FLOOR + (r * RISE) / 2, z, { uvScale: 2, cast: false });
      for (let k = 0; k < 27; k++) {
        const x = -7.8 + k * 0.6;
        if (Math.abs(x) < 0.7) continue;
        slots.push({ x, y, z, r });
      }
    }
    const cushGeo = new THREE.BoxGeometry(0.5, 0.12, 0.46), backGeo = new THREE.BoxGeometry(0.5, 0.62, 0.09), armGeo = new THREE.BoxGeometry(0.06, 0.2, 0.46);
    const cush = new THREE.InstancedMesh(cushGeo, seatMat, slots.length), back = new THREE.InstancedMesh(backGeo, seatMat, slots.length);
    const arms = new THREE.InstancedMesh(armGeo, std(0x241814, { roughness: 0.5 }), slots.length);
    const m4 = new THREE.Matrix4();
    slots.forEach((s, i) => {
      m4.makeTranslation(s.x, s.y + 0.4, s.z); cush.setMatrixAt(i, m4);
      m4.makeRotationX(-0.12).setPosition(s.x, s.y + 0.72, s.z - 0.26); back.setMatrixAt(i, m4);
      m4.makeTranslation(s.x + 0.3, s.y + 0.58, s.z); arms.setMatrixAt(i, m4);
    });
    for (const m of [cush, back, arms]) { m.receiveShadow = true; g.add(m); }

    // sconces and exit signs
    const sconce = new THREE.MeshBasicMaterial({ color: 0xffb870 });
    for (let z = -4; z >= -22; z -= 4.5) for (const x of [-11.95, 11.95]) box(g, 0.06, 0.35, 0.22, sconce, x, FLOOR + 3.2 + (-z) * 0.06, z, { cast: false });
    const exitTex = canvasTex(256, 96, (c, w, hh) => { c.fillStyle = '#0a3d1c'; c.fillRect(0, 0, w, hh); c.fillStyle = '#5dff9a'; c.font = 'bold 64px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', w / 2, hh / 2 + 4); });
    for (const x of [-8.5, 8.5]) { const e = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: exitTex, fog: false })); e.position.set(x, FLOOR + 6.2, -25.9); g.add(e); }

    // lectern with notes and a microphone
    const lectWood = pbr('rosewood_veneer1', { color: 0x7a5a44, rough: 0.5 });
    box(g, 0.8, 1.0, 0.5, lectWood, 0, 0.5, 0, { uvScale: 1 });
    const board = box(g, 0.88, 0.04, 0.58, lectWood, 0, 1.04, 0.03, { uvScale: 1 });
    board.rotation.x = 0.25;
    const setTopic = makeNotes(board, -0.08, 0.022, 0.02, -Math.PI / 2, 1.4);
    const led = makeMic(g, new THREE.Vector3(0.3, 1.08, 0.18), new THREE.Vector3(0, 1.58, 1.1));

    // lights
    // house lights, plus the glow that spills off the stage onto the first rows
    const hemi = new THREE.HemisphereLight(0x8c7aa8, 0x1a0c0c, 0.2);
    // falls off with distance: front rows catch the stage light, the back rows sit in the dark
    const wash = new THREE.SpotLight(0xffd2a0, 40, 0, 0.7, 0.9, 2); wash.position.set(0, 5.5, 2.5); wash.target.position.set(0, -0.5, -12);
    const fill = new THREE.PointLight(0xffe2c0, 2.2, 5, 2); fill.position.set(0, 2.6, 1.6);
    g.add(hemi, wash, wash.target, fill);
    const glareTex = glare();
    const spots = [];
    for (const x of [-4.5, 4.5]) {
      const pos = new THREE.Vector3(x, 8.6, -11), target = new THREE.Vector3(0, 0.6, 1);
      const s = new THREE.SpotLight(0xfff0d8, 1.5, 0, 0.2, 0.5, 0); s.position.copy(pos); s.target.position.copy(target); g.add(s, s.target);
      const L = pos.distanceTo(target);
      const cone = new THREE.ConeGeometry(2.2, L, 40, 1, true); cone.translate(0, -L / 2, 0); cone.rotateX(-Math.PI / 2);
      const beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.copy(pos); beam.lookAt(target); g.add(beam);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      gl.position.copy(pos); gl.scale.set(1.8, 1.8, 1); g.add(gl);
      spots.push({ s, beam, gl });
    }
    const seats = slots.map((s) => ({ x: s.x, y: s.y + 0.46, z: s.z, yaw: 0, type: 'chair', floorY: s.y, score: s.r * 0.9 + Math.abs(s.x) * 0.35 + Math.random() * 5 }))
      .sort((a, b) => a.score - b.score);
    return {
      seats, cam: { pos: new THREE.Vector3(0, 1.62, 1.1), look: new THREE.Vector3(0, 0.6, -14) },
      fog: new THREE.FogExp2(0x0d0a12, 0.026),
      setLive(k) {
        hemi.intensity = 0.3 - 0.18 * k; wash.intensity = 55 - 15 * k;
        for (const sp of spots) { sp.s.intensity = 1.5 + 2.5 * k; sp.beam.material.opacity = 0.025 + 0.045 * k; const s = 1.2 + 1.2 * k; sp.gl.scale.set(s, s, 1); }
      },
      setTopic, led,
    };
  },
};

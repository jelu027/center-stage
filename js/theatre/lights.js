// House lights, the glow that spills off the stage, and the two spotlights with visible beams.
import * as THREE from 'three';
import { canvasTex } from '../engine/materials.js';

function glareTexture() {
  return canvasTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,248,230,1)');
    g.addColorStop(0.2, 'rgba(255,220,160,.55)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

// A spotlight high at the back of the hall, aimed at you, with a faint beam and lens glare.
function spotlight(g, from, to, glareTex) {
  const light = new THREE.SpotLight(0xfff0d8, 1.5, 0, 0.2, 0.5, 0);
  light.position.copy(from);
  light.target.position.copy(to);
  g.add(light, light.target);

  const length = from.distanceTo(to);
  const cone = new THREE.ConeGeometry(2.2, length, 40, 1, true);
  cone.translate(0, -length / 2, 0);
  cone.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(
    cone,
    new THREE.MeshBasicMaterial({
      color: 0xffe0b0,
      transparent: true,
      opacity: 0.03,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.copy(from);
  beam.lookAt(to);
  g.add(beam);

  const glare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glareTex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
    }),
  );
  glare.position.copy(from);
  glare.scale.set(1.8, 1.8, 1);
  g.add(glare);
  return { light, beam, glare };
}

// Returns setLive(k): k = 0 house lights up, 1 = you're on (house dark, spots bright).
export function buildLights(g) {
  const house = new THREE.HemisphereLight(0x8c7aa8, 0x1a0c0c, 0.2);
  // falls off with distance: front rows catch the stage light, back rows sit in the dark
  const spill = new THREE.SpotLight(0xffd2a0, 40, 0, 0.7, 0.9, 2);
  spill.position.set(0, 5.5, 2.5);
  spill.target.position.set(0, -0.5, -12);
  // lights the lectern and your notes
  const desk = new THREE.PointLight(0xffe2c0, 2.2, 5, 2);
  desk.position.set(0, 2.6, 1.6);
  g.add(house, spill, spill.target, desk);

  const glareTex = glareTexture();
  const target = new THREE.Vector3(0, 0.6, 1);
  const spots = [-4.5, 4.5].map((x) =>
    spotlight(g, new THREE.Vector3(x, 8.6, -11), target, glareTex),
  );

  return function setLive(k) {
    house.intensity = 0.3 - 0.18 * k;
    spill.intensity = 55 - 15 * k;
    for (const s of spots) {
      s.light.intensity = 1.5 + 2.5 * k;
      s.beam.material.opacity = 0.025 + 0.045 * k;
      const size = 1.2 + 1.2 * k;
      s.glare.scale.set(size, size, 1);
    }
  };
}

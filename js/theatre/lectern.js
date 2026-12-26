// The lectern you stand behind, your notes on it, and the gooseneck microphone.
import * as THREE from 'three';
import { pbr, std, canvasTex } from '../engine/materials.js';
import { box } from '../engine/geometry.js';

const OUTLINE = [
  '1. Hook: why should they care?',
  '2. One story or example',
  '3. Your main point',
  '4. Close: say it again, simply',
];

function wrap(c, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (c.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function notesTexture(topic) {
  return canvasTex(700, 500, (c, w, h) => {
    c.fillStyle = '#f6f2e7';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(80,120,200,.22)';
    c.lineWidth = 2;
    for (let y = 120; y < h; y += 44) {
      c.beginPath();
      c.moveTo(30, y);
      c.lineTo(w - 30, y);
      c.stroke();
    }
    c.fillStyle = '#2b2418';
    c.font = 'bold 40px Georgia';
    wrap(c, topic, w - 80)
      .slice(0, 2)
      .forEach((l, i) => c.fillText(l, 40, 70 + i * 44));
    c.font = '30px Georgia';
    c.fillStyle = '#5a4a32';
    OUTLINE.forEach((l, i) => c.fillText(l, 50, 210 + i * 66));
  });
}

// A sheet of A4 lying on `parent`. Returns a function that rewrites the topic.
function notes(parent) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const scale = 1.4;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.297 * scale, 0.21 * scale), material);
  sheet.position.set(-0.08, 0.022, 0.02);
  sheet.rotation.set(-Math.PI / 2, 0, 0.05);
  sheet.receiveShadow = true;
  parent.add(sheet);
  return (topic) => {
    material.map?.dispose();
    material.map = notesTexture(topic);
    material.needsUpdate = true;
  };
}

// A gooseneck mic from `base`, its head pointing at `mouth`. Returns the LED material.
function microphone(g, base, mouth) {
  const metal = std(0x18181b, { metalness: 0.85, roughness: 0.32 });
  const end = new THREE.Vector3().lerpVectors(base, mouth, 0.36);
  end.y = mouth.y - 0.2;
  const neck = new THREE.CatmullRomCurve3([
    base.clone(),
    base.clone().add(new THREE.Vector3(0, 0.12, 0.02)),
    new THREE.Vector3().lerpVectors(base, end, 0.7).add(new THREE.Vector3(0, 0.08, 0)),
    end,
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 40, 0.007, 8), metal));

  const head = new THREE.Group();
  const capsule = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.08, 18), metal);
  capsule.rotation.x = Math.PI / 2;
  const foam = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 18, 14),
    std(0x161618, { roughness: 1 }),
  );
  foam.scale.set(1, 1, 1.3);
  foam.position.z = 0.045;
  head.add(capsule, foam);
  head.position.copy(end);
  head.lookAt(mouth);
  g.add(head);

  const ledMaterial = new THREE.MeshBasicMaterial({ color: 0x401014 });
  const led = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 20), ledMaterial);
  led.position.copy(base).add(new THREE.Vector3(0, 0.02, 0));
  led.rotation.x = Math.PI / 2;
  g.add(led);
  return ledMaterial;
}

export function buildLectern(g, mouth) {
  const wood = pbr('rosewood_veneer1', { color: 0x7a5a44, rough: 0.5 });
  box(g, 0.8, 1.0, 0.5, wood, 0, 0.5, 0, { uvScale: 1 });
  const top = box(g, 0.88, 0.04, 0.58, wood, 0, 1.04, 0.03, { uvScale: 1 });
  top.rotation.x = 0.25; // slanted toward you
  return {
    setTopic: notes(top),
    led: microphone(g, new THREE.Vector3(0.3, 1.08, 0.18), mouth),
  };
}

// The theatre you practise in. You stand on stage near the origin, looking toward -z.
import * as THREE from 'three';
import { buildHall } from './hall.js';
import { buildSeats } from './seats.js';
import { buildLectern } from './lectern.js';
import { buildLights } from './lights.js';
import { buildDoors } from './doors.js';

const EYE = new THREE.Vector3(0, 1.62, 1.1); // your head, behind the lectern

export const THEATRE = {
  sizes: [0, 20, 50, 100], // the fear ladder: empty hall, then bigger crowds
  hdri: 'theater_02', // photographed lighting from a real theatre (Poly Haven)
  env: 0.1, // how strongly that lighting is used
  exposure: 0.85,
  reverb: 1.8, // seconds the hall rings
  shadows: false,
  farDist: 9, // people further than this animate at half rate
  voice: { pa: true, dry: 0.75, delay: 0.045, wet: 1.1 }, // your voice through the PA

  build(g) {
    buildHall(g);
    const seats = buildSeats(g);
    const { setTopic, led } = buildLectern(g, new THREE.Vector3(0, 1.58, EYE.z));
    const setLive = buildLights(g);
    const doors = buildDoors(g);
    return {
      seats,
      doors,
      cam: { pos: EYE.clone(), look: new THREE.Vector3(0, 0.6, -14) },
      fog: new THREE.FogExp2(0x0d0a12, 0.026),
      setLive,
      setTopic,
      led,
    };
  },
};

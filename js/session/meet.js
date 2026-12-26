// Before the talk: a few people from the front row come down to the stage to say hi,
// and you say hi back into the mic. Afterwards they're the friendly faces in the crowd.
import { GUEST_NAMES, INTROS, REPLIES, COOL_REPLIES } from '../config.js';
import { session, stage } from '../state.js';
import { camera } from '../engine/renderer.js';
import { readLevel, micOn } from '../audio/mic.js';
import { say, stopTalking } from '../audio/talkback.js';
import { setMurmur } from '../audio/effects.js';
import { FLOOR_Y } from '../theatre/hall.js';
import { rowGap } from '../theatre/seats.js';
import { chatterLevel } from './crowd.js';
import * as card from '../ui/meet.js';
import { pick, wait } from '../util.js';

const FRONT_Z = -3.75; // the floor just below the stage edge
const SPACING = 1.15; // metres between them
const HELLO_SECONDS = 0.6; // say something for this long...
const DONE_SILENCE = 0.8; // ...then pause, and they answer
const LISTEN_TIMEOUT = 12;

let guests = []; // { person, name, warm, thresh }

const guestCount = (crowd) => (crowd >= 100 ? 3 : crowd ? 2 : 0);

// "Maya", "Maya and Sam", "Maya, Sam and Leo"
export const listNames = (names) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] || '';

// The people you met who are on your side, for a reminder once you start.
export const friendlyFaces = () => guests.filter((g) => g.warm).map((g) => g.name);

// Undo the last talk's guests: they go back to being ordinary audience members.
export function forgetGuests() {
  for (const g of guests) {
    g.person.guest = false;
    g.person.thresh = g.thresh;
  }
  guests = [];
}

// Front row, near the middle, so the walk to the stage is short; ordered left to right
// so their paths don't cross.
function pickGuests(n) {
  const front = stage.people
    .filter((p) => p.seat.row === 0 && !p.busy)
    .sort((a, b) => Math.abs(a.seat.x) - Math.abs(b.seat.x))
    .slice(0, 8);
  for (let i = front.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [front[i], front[j]] = [front[j], front[i]];
  }
  return front.slice(0, n).sort((a, b) => a.seat.x - b.seat.x);
}

function nameEach(people) {
  const used = new Set();
  return people.map((p) => {
    const name = pick(GUEST_NAMES[p.gender].filter((n) => !used.has(n)));
    used.add(name);
    return name;
  });
}

const walk = (p, points) => new Promise((resolve) => p.walkTo(points, resolve));

function walkBack(p) {
  walk(p, [[p.seat.x, p.seat.floorY, rowGap(p.seat.row)]]).then(() => p.sitBack());
}

// Listens for you to say something and pause. Resolves true if it heard you.
function hearHello() {
  let stop = false;
  const heard = new Promise((resolve) => {
    let talked = 0;
    let quiet = 0;
    let waited = 0;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      waited += dt;
      const { rms, speaking } = readLevel(dt);
      card.level(rms);
      if (speaking) {
        talked += dt;
        quiet = 0;
      } else {
        quiet += dt;
      }
      const done = talked > HELLO_SECONDS && quiet > DONE_SILENCE;
      if (done || stop || waited > LISTEN_TIMEOUT) {
        clearInterval(timer);
        card.level(0);
        resolve(done);
      }
    }, 50);
  });
  return { heard, stop: () => (stop = true) };
}

export async function meetAudience() {
  const people = pickGuests(guestCount(stage.people.length));
  if (!people.length) return;
  session.phase = 'meet';
  setMurmur(chatterLevel() * 0.5);
  // in a tough crowd, the last one isn't so sure about you
  const cool = session.mood === 'tough' ? people.length - 1 : -1;
  const names = nameEach(people);
  guests = people.map((person, i) => ({
    person,
    name: names[i],
    warm: i !== cool,
    thresh: person.thresh,
  }));
  for (const g of guests) g.person.guest = true;

  let skip = false;
  const skipped = new Promise((resolve) =>
    card.open(() => {
      skip = true;
      stopTalking();
      resolve();
    }),
  );
  const until = (p) => Promise.race([p, skipped]);
  const orNext = (p) => Promise.race([p, card.next(), skipped]);

  card.walking(listNames(names));
  const middle = (guests.length - 1) / 2;
  const arrivals = guests.map((g, i) =>
    wait(i * 700)
      .then(() =>
        // skipped before their turn to set off: they stay in their seat
        skip
          ? null
          : walk(g.person, [
              [g.person.seat.x, FLOOR_Y, rowGap(0)],
              [(i - middle) * SPACING, FLOOR_Y, FRONT_Z],
            ]),
      )
      .then(() => skip || g.person.face(camera.position)),
  );
  await until(Promise.all(arrivals));

  for (const [i, g] of guests.entries()) {
    if (skip) break;
    const p = g.person;
    const intro = pick(INTROS[g.warm ? 'warm' : 'cool']).replace('{name}', g.name);
    p.wave();
    card.line(g.name, intro);
    await until(wait(500));
    p.chat(true);
    await orNext(say(intro, p.gender, i));
    stopTalking();
    p.chat(false);
    if (skip) break;

    card.listen(g.name, micOn());
    const ear = hearHello();
    await orNext(ear.heard);
    ear.stop();
    if (skip) break;

    const reply = pick(g.warm ? REPLIES : COOL_REPLIES);
    p.nod();
    card.line(g.name, reply);
    await orNext(Promise.all([say(reply, p.gender, i), wait(900)]));
    stopTalking();
  }

  card.close();
  for (const g of guests) {
    if (g.person.onFeet) walkBack(g.person);
    // the friendly ones keep watching you; the doubter drifts off easily
    g.person.thresh = g.warm ? 0.01 : 0.95;
  }
  // a moment for them to head back before the house lights go down
  await wait(1200);
}

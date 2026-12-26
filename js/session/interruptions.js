// Things that throw you off mid-talk: a phone going off, someone getting up and walking out.
import { stage, session } from '../state.js';
import { phone, doorClose, PHONE_KINDS } from '../audio/effects.js';
import { rowGap, SIDE_AISLE_X } from '../theatre/seats.js';
import { pick, clamp, rand } from '../util.js';

const NEARBY = 3; // metres: close enough to turn and look

const free = (p) => !p.busy && !p.oneShot && !p.guest;
const pan = (x) => clamp(x / 6.6, -0.9, 0.9);

function lookOver(person, seconds) {
  for (const q of stage.people) {
    const d = Math.hypot(q.seat.x - person.seat.x, q.seat.z - person.seat.z);
    if (d < NEARBY) q.glance(person, seconds * rand(0.7, 1));
  }
}

// Somebody forgot to silence their phone. Their neighbours turn to look.
export function phoneGoesOff() {
  const p = pick(stage.people.filter(free));
  if (!p) return;
  const seconds = rand(3, 5.5);
  const distance = Math.hypot(p.seat.x, p.seat.z);
  phone(pick(PHONE_KINDS), {
    pan: pan(p.seat.x),
    level: 0.06 * clamp(6 / distance, 0.35, 1),
    seconds,
  });
  p.answerPhone(seconds + 1.5);
  lookOver(p, seconds + 1);
  stage.attention = Math.max(0, stage.attention - 0.05);
  session.phones += 1;
}

// How many seated people they would have to squeeze past to reach the side aisle.
function squeezePast(p) {
  const side = Math.sign(p.seat.x);
  return stage.people.filter(
    (q) =>
      q !== p &&
      !q.away &&
      q.seat.row === p.seat.row &&
      Math.sign(q.seat.x) === side &&
      Math.abs(q.seat.x) > Math.abs(p.seat.x),
  ).length;
}

// Someone gets up, shuffles along their row, walks to the side door and leaves.
export function walkOut() {
  const candidates = stage.people.filter(free);
  if (!candidates.length) return;
  const p = candidates
    .map((q) => ({ q, cost: squeezePast(q) + Math.random() * 2 }))
    .sort((a, b) => a.cost - b.cost)[0].q;
  const side = p.seat.x < 0 ? -1 : 1;
  const doors = stage.theatre.doors;
  const inside = doors.inside(side);
  const through = doors.through(side);
  const gap = rowGap(p.seat.row);
  const aisle = side * SIDE_AISLE_X;
  lookOver(p, 4);
  p.walkTo(
    [
      [p.seat.x, p.seat.floorY, gap],
      [aisle, p.seat.floorY, gap],
      [aisle, inside.y, inside.z],
      [inside.x, inside.y, inside.z],
    ],
    () => {
      doors.open(side, 3);
      setTimeout(() => {
        if (!p.onFeet) return; // the talk ended and everyone sat back down
        p.walkTo([[through.x, through.y, through.z]], () => {
          p.leave();
          setTimeout(() => doorClose(pan(side * 12)), 2200);
        });
      }, 500);
    },
  );
  session.walkouts += 1;
}

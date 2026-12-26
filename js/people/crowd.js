// Seats a crowd: picks an avatar for each seat and pairs neighbours for chatting.
import { Person } from './person.js';
import { templates } from './avatars.js';

const CHAT_DISTANCE = 2.5;

// Spread genders and avatars so neighbours rarely look identical.
function avatarOrder(n) {
  const order = [];
  for (let i = 0; i < n; i++) {
    order.push(templates[(i * 7 + Math.floor(i / templates.length) * 3) % templates.length]);
  }
  for (let i = order.length - 1; i > 0; i--) {
    if (Math.random() < 0.5) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  return order;
}

// seats: in the order they fill up. opts: { shadows, farDist }
export function makeCrowd(seats, n, opts, parent) {
  const order = avatarOrder(n);
  const people = [];
  for (let i = 0; i < n && i < seats.length; i++) {
    const s = seats[i];
    const p = new Person(order[i], s, {
      shadows: opts.shadows,
      far: Math.hypot(s.x, s.z) > (opts.farDist || Infinity),
    });
    parent.add(p.root);
    people.push(p);
  }
  // each person's chat partner is whoever sits closest
  for (const p of people) {
    let best = null;
    let bestDist = Infinity;
    for (const q of people) {
      if (q === p) continue;
      const d = Math.hypot(q.seat.x - p.seat.x, q.seat.z - p.seat.z);
      if (d < bestDist) {
        bestDist = d;
        best = q;
      }
    }
    p.neighbor = bestDist < CHAT_DISTANCE ? best : null;
  }
  return people;
}

// Filling the theatre with the audience for the chosen rung.
import { THEATRE } from '../theatre/index.js';
import { makeCrowd } from '../people/crowd.js';
import { setMurmur } from '../audio/effects.js';
import { session, stage } from '../state.js';

export const crowdSize = () => THEATRE.sizes[session.rung];

// How loud the pre-show chatter is for the current crowd.
export const chatterLevel = () => (crowdSize() ? Math.min(1, 0.2 + crowdSize() / 60) : 0);

export function buildCrowd() {
  stage.people.forEach((p) => p.dispose());
  const n = crowdSize();
  stage.people = makeCrowd(
    stage.theatre.seats,
    n,
    { shadows: THEATRE.shadows && n <= 24, farDist: THEATRE.farDist },
    stage.group,
  );
  setMurmur(session.phase === 'setup' ? chatterLevel() : 0);
}

// Everyone back in their seat: whoever walked out or came down to say hi last time.
export function seatEveryone() {
  for (const p of stage.people) if (p.busy) p.reset();
}

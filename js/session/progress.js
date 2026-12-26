// Your past talks and the fear ladder, saved in this browser only.
import { THEATRE } from '../theatre/index.js';

const STORE = 'centerStage.theatre.v1';
const KEEP = 300;
const CALM_ENOUGH = 3; // nervous rating out of 10
const TALKS_TO_CLEAR = 2;

export function loadSessions() {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '[]');
  } catch {
    return [];
  }
}

export function saveSession(result) {
  try {
    const list = loadSessions();
    list.push(result);
    localStorage.setItem(STORE, JSON.stringify(list.slice(-KEEP)));
  } catch {
    // storage blocked (private window); progress just isn't kept
  }
}

// A rung is cleared after two talks finished at 3/10 nervous or calmer.
export const isCleared = (rung, list = loadSessions()) =>
  list.filter((s) => s.rung === rung && s.after <= CALM_ENOUGH).length >= TALKS_TO_CLEAR;

export function rungLabel(rung) {
  const n = THEATRE.sizes[rung];
  return rung === 0 ? 'Empty hall' : `${n} ${n === 1 ? 'person' : 'people'}`;
}

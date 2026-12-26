// The audience director: decides who watches you, who drifts off, who coughs and who yawns.
import { MOODS } from '../config.js';
import { session, stage } from '../state.js';
import { micOn } from '../audio/mic.js';
import { cough } from '../audio/effects.js';
import { speechStats } from './metrics.js';
import { damp, pick, clamp } from '../util.js';

const SILENCE_SECONDS = 5; // quiet this long and attention starts to drift
const FILLERS_PER_MINUTE = 8; // more than this and a realistic crowd notices

// Before the talk: chatting with neighbours, phones out, a few already looking at you.
function preShow() {
  for (const p of stage.people) {
    if (p.thresh < 0.22) p.setMode('watch');
    else if (p.neighbor && p.thresh < 0.72) p.setMode('chat');
    else p.setMode('distract');
  }
}

function attentionGoal(mood) {
  if (!micOn()) return mood.base - 0.1;
  let goal = session.silence > SILENCE_SECONDS ? mood.low : mood.base;
  if (session.srOn && session.elapsed > 30 && session.mood !== 'friendly') {
    if (speechStats(session.elapsed).fillersPerMinute > FILLERS_PER_MINUTE) goal -= 0.1;
  }
  return goal;
}

function randomMoments(mood, dt) {
  const people = stage.people;
  if (!people.length) return;
  if (stage.speaking) {
    for (const p of people) if (Math.random() < dt * 0.025) p.nod();
  }
  if (mood.cough && session.elapsed > session.nextCough) {
    const p = pick(people);
    if (p.playOnce('cough')) cough(clamp(p.seat.x / 6, -0.9, 0.9));
    session.nextCough = session.elapsed + mood.cough + Math.random() * 12;
  }
  if (mood.yawn && session.elapsed > session.nextYawn) {
    pick(people).playOnce('yawn');
    session.nextYawn = session.elapsed + mood.yawn + Math.random() * 10;
  }
}

export function direct(dt) {
  const { phase } = session;
  if (phase === 'setup' || phase === 'loading') {
    preShow();
    return;
  }
  if (phase === 'countdown' || phase === 'live') {
    for (const p of stage.people) p.setMode(p.thresh < stage.attention ? 'watch' : 'distract');
  }
  if (phase !== 'live') return;

  const mood = MOODS[session.mood];
  const goal = attentionGoal(mood);
  // attention drops slowly and comes back a little faster
  stage.attention = damp(stage.attention, goal, goal < stage.attention ? 0.25 : 0.6, dt);
  randomMoments(mood, dt);
}

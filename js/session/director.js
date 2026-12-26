// The audience director: decides who watches you, who drifts off, who coughs and who yawns,
// whose phone goes off and who walks out.
import { MOODS } from '../config.js';
import { session, stage } from '../state.js';
import { micOn } from '../audio/mic.js';
import { cough } from '../audio/effects.js';
import { speechStats } from './metrics.js';
import { phoneGoesOff, walkOut } from './interruptions.js';
import { damp, pick, clamp } from '../util.js';

const SILENCE_SECONDS = 5; // quiet this long and attention starts to drift
const FILLERS_PER_MINUTE = 8; // more than this and a realistic crowd notices
const FIDGET_SECONDS = 45; // how often each person shifts in their seat, on average
const MIN_CROWD_TO_LEAVE = 20;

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
  for (const p of people) {
    if (p.mode !== 'clap' && Math.random() < dt / FIDGET_SECONDS) p.playOnce('fidget');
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
  if (mood.ring && session.elapsed > session.nextRing) {
    phoneGoesOff();
    session.nextRing = session.elapsed + mood.ring * (0.7 + Math.random() * 0.6);
  }
  if (mood.leave && session.elapsed > session.nextLeave) {
    if (session.walkouts < mood.maxLeave && people.length >= MIN_CROWD_TO_LEAVE) walkOut();
    session.nextLeave = session.elapsed + mood.leave * (0.8 + Math.random() * 0.6);
  }
}

export function direct(dt) {
  const { phase } = session;
  if (phase === 'setup' || phase === 'loading' || phase === 'meet') {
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

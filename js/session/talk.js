// The talk itself: walking on, meeting a few people, going live, and the applause at the end.
import { MOODS } from '../config.js';
import { THEATRE } from '../theatre/index.js';
import { session, stage } from '../state.js';
import { audio } from '../audio/context.js';
import { setMurmur, applause } from '../audio/effects.js';
import { startMic, stopMic, micOn, startMicVoice } from '../audio/mic.js';
import { startRecognition, stopRecognition, speechSupported } from '../audio/speech.js';
import { $, toast, show, hide, formatTime } from '../ui/dom.js';
import { showReport } from '../ui/report.js';
import { crowdSize, chatterLevel, seatEveryone } from './crowd.js';
import { meetAudience, forgetGuests, friendlyFaces, listNames } from './meet.js';
import { wait } from '../util.js';

const LED_OFF = 0x401014;
const LED_ON = 0xff2a3a;

async function countdown() {
  const panel = $('countdown');
  const text = $('cdText');
  const beats =
    crowdSize() === 0
      ? ['The room is yours', '3', '2', '1']
      : ['The house lights go down…', 'Everyone looks up', '3', '2', '1'];
  if ($('hearVoice').checked) beats.unshift('Headphones on?');
  panel.hidden = false;
  for (const beat of beats) {
    text.textContent = beat;
    text.className = beat.length > 2 ? 'small' : '';
    text.style.animation = 'none';
    void text.offsetWidth; // restart the CSS animation
    text.style.animation = '';
    if (beat.startsWith('Everyone')) stage.attention = MOODS[session.mood].base;
    await wait(beat.length > 2 ? 1600 : 850);
  }
  panel.hidden = true;
}

export async function walkOn() {
  const ctx = audio();
  if (ctx.state === 'suspended') await ctx.resume();
  $('goStage').disabled = true;
  try {
    await startMic();
  } catch {
    toast(
      'No microphone access, so the audience reacts to time only. Allow the mic to get voice reactions.',
    );
  }
  $('goStage').disabled = false;
  hide($('prep'));
  hide($('setup'));
  seatEveryone();
  forgetGuests();
  $('cueTopic').textContent = $('topic').value || 'Your topic';
  $('target').textContent = formatTime(session.sec);
  if (crowdSize() && $('meetFirst').checked) await meetAudience();
  session.phase = 'countdown';
  session.liveGoal = 1;
  setMurmur(0);
  await countdown();
  stage.attention = MOODS[session.mood].base;
  goLive();
}

function goLive() {
  const mood = MOODS[session.mood];
  // the first phone or walk-out comes somewhere in the first stretch of its interval
  const first = (every) => (every ? every * (0.4 + Math.random() * 0.6) : Infinity);
  Object.assign(session, {
    phase: 'live',
    start: performance.now(),
    elapsed: 0,
    hadSpeech: false,
    silence: 0,
    longestPause: 0,
    speakMs: 0,
    chimed: false,
    nextCough: 10 + Math.random() * 12,
    nextYawn: 12 + Math.random() * 10,
    nextRing: first(mood.ring),
    nextLeave: first(mood.leave),
    phones: 0,
    walkouts: 0,
  });
  const faces = friendlyFaces();
  if (faces.length) {
    toast(
      `${listNames(faces)} ${faces.length > 1 ? 'are' : 'is'} in the front row if you need a friendly face.`,
    );
  }
  const wantWords = $('useSR').checked;
  session.srOn =
    wantWords &&
    micOn() &&
    startRecognition(() =>
      toast('Word counting is unavailable here, so only time and pauses are tracked.'),
    );
  if (wantWords && !speechSupported) {
    toast(
      'This browser has no speech recognition. Use Chrome or Edge to count words and filler words.',
    );
  }
  if ($('hearVoice').checked) startMicVoice(THEATRE.voice);
  $('clock').parentElement.classList.remove('over');
  show($('hud'));
  stage.theatre.led.color.setHex(LED_ON);
}

export function finishTalk() {
  if (session.phase !== 'live') return;
  session.phase = 'applause';
  stopRecognition();
  stopMic();
  stage.theatre.led.color.setHex(LED_OFF);
  hide($('hud'));
  const mood = MOODS[session.mood];
  const longTalk = session.elapsed > 25;
  stage.people.forEach((p, i) => {
    const mode = longTalk && p.thresh < mood.standShare ? 'stand' : 'clap';
    setTimeout(() => p.setMode(mode), Math.random() * 500 + (i % 5) * 60);
  });
  applause(stage.people.length, longTalk ? 6 : 4);
  session.liveGoal = 0;
  setTimeout(showReport, longTalk ? 5600 : 4000);
}

export function backToSetup() {
  seatEveryone();
  session.phase = 'setup';
  stage.attention = 0.3;
  setMurmur(chatterLevel());
  show($('setup'));
}

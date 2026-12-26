import * as THREE from 'three';
import { renderer, scene, camera, environment, resize } from './world.js';
import { THEATRE as VENUE } from './venues.js';
import { loadPeople, makeCrowd } from './people.js';
import * as S from './audio.js';

const $ = (id) => document.getElementById(id);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

const TOPICS = [
  'Why breakfast is the most underrated meal of the day', 'The best place you have ever visited', 'A skill everyone should learn before 25',
  'Defend pineapple on pizza', 'What your phone says about you', 'Why cats secretly run the internet', 'The worst advice you ever got',
  'A movie everyone should watch once', 'If you could add one subject to every school', 'Why naps should be mandatory at work',
  'The most useful app on your phone', 'A small habit that changed your life', 'Teach us something in two minutes',
  'Why dogs are better roommates than people', 'The future of food', 'Your perfect weekend', 'An invention we could live without',
  'What makes a good friend', 'Convince us to try your favourite hobby', 'The best teacher you ever had',
  'Why rain is underrated', 'If you ran the city for one day', 'A song that means something to you', 'The rules of a good group project',
];
const MOODS = {
  friendly: { base: 0.95, low: 0.82, standShare: 0.4, cough: 0, yawn: 0, hint: 'They smile, nod and stay with you, even when you pause.' },
  realistic: { base: 0.85, low: 0.5, standShare: 0.12, cough: 22, yawn: 0, hint: 'Most listen. A few check their phones if you go quiet for long.' },
  tough: { base: 0.6, low: 0.3, standShare: 0.03, cough: 10, yawn: 14, hint: 'A tired, distracted crowd. Win them back by keeping going.' },
};
const STORE = 'centerStage.theatre.v1';

const st = {
  rung: 2, mood: 'friendly', sec: 120, phase: 'loading',
  start: 0, elapsed: 0, hadSpeech: false, silence: 0, longestPause: 0, speakMs: 0, chimed: false, srOn: false,
  nextCough: 15, nextYawn: 20, level: 0, live: 0, liveGoal: 0,
};
let V = null;            // the built theatre
let group = null;        // its scene objects
let people = [];
let attention = 0.3;
let speaking = false;

// ---------------------------------------------------------------------------
// The theatre and its crowd
// ---------------------------------------------------------------------------
function crowdSize() { return VENUE.sizes[st.rung]; }

function buildCrowd() {
  people.forEach((p) => p.dispose());
  const n = crowdSize();
  people = makeCrowd(V.seats, n, { shadows: VENUE.shadows && n <= 24, farDist: VENUE.farDist }, group);
  S.setMurmur(st.phase === 'setup' && n ? Math.min(1, 0.2 + n / 60) : 0);
}

async function buildTheatre() {
  const g = new THREE.Group();
  const [built, env] = await Promise.all([VENUE.build(g), environment(VENUE.hdri, VENUE.env)]);
  group = g; V = built;
  scene.add(g);
  scene.environment = env;
  scene.background = new THREE.Color(0x07060a);
  scene.fog = V.fog || null;
  renderer.toneMappingExposure = VENUE.exposure;
  S.setRoom(VENUE.reverb);
  V.setTopic($('topic').value || 'Your topic');
  renderRungs();
  buildCrowd();
}

// ---------------------------------------------------------------------------
// Setup panel
// ---------------------------------------------------------------------------
function loadSessions() { try { return JSON.parse(localStorage.getItem(STORE) || '[]'); } catch (_) { return []; } }
function saveSessions(list) { try { localStorage.setItem(STORE, JSON.stringify(list.slice(-300))); } catch (_) { /* storage blocked */ } }
const cleared = (rung, list) => list.filter((s) => s.rung === rung && s.after <= 3).length >= 2;
function rungLabel(i) { const n = VENUE.sizes[i]; return i === 0 ? 'Empty hall' : `${n} ${n === 1 ? 'person' : 'people'}`; }

function renderRungs() {
  const list = loadSessions();
  $('rungs').innerHTML = VENUE.sizes.map((_, i) =>
    `<button type="button" class="rung ${i === st.rung ? 'on' : ''}" data-rung="${i}"><b>${i + 1}</b><span>${rungLabel(i)}</span>${cleared(i, list) ? '<span class="done">Cleared</span>' : ''}</button>`).join('');
}
function setSegment(groupId, attr, value) {
  document.querySelectorAll(`#${groupId} button`).forEach((b) => b.classList.toggle('on', b.dataset[attr] === String(value)));
}
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 4500);
}
function show(el) { el.hidden = false; requestAnimationFrame(() => el.classList.remove('away')); }
function hide(el) { el.classList.add('away'); setTimeout(() => { el.hidden = true; }, 450); }

$('rungs').addEventListener('click', (e) => {
  const b = e.target.closest('.rung'); if (!b) return;
  st.rung = +b.dataset.rung; renderRungs(); buildCrowd();
});
$('moods').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  st.mood = b.dataset.mood; setSegment('moods', 'mood', st.mood); $('moodHint').textContent = MOODS[st.mood].hint;
});
$('times').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  st.sec = +b.dataset.sec; setSegment('times', 'sec', st.sec);
});
$('dice').addEventListener('click', () => {
  let t; do { t = pick(TOPICS); } while (t === $('topic').value);
  $('topic').value = t; V?.setTopic(t);
});
$('topic').addEventListener('input', () => V?.setTopic($('topic').value || 'Your topic'));
$('before').addEventListener('input', () => { $('beforeVal').textContent = $('before').value; });
$('after').addEventListener('input', () => { $('afterVal').textContent = $('after').value; });
window.addEventListener('pointerdown', () => {
  const fresh = !S.ready();
  const ctx = S.audio(); if (ctx.state === 'suspended') ctx.resume();
  if (fresh) { S.setRoom(VENUE.reverb); if (st.phase === 'setup') S.setMurmur(crowdSize() ? Math.min(1, 0.2 + crowdSize() / 60) : 0); }
}, { once: true });

$('go').addEventListener('click', walkOn);
$('finish').addEventListener('click', finishTalk);
$('toggleStats').addEventListener('click', () => {
  const c = $('chips'); c.classList.toggle('hidden');
  $('toggleStats').textContent = c.classList.contains('hidden') ? 'Show stats' : 'Hide stats';
});
$('again').addEventListener('click', () => { saveCurrent(); hide($('report')); walkOn(); });
$('changeSetup').addEventListener('click', () => { saveCurrent(); hide($('report')); toSetup(); });

// ---------------------------------------------------------------------------
// The talk
// ---------------------------------------------------------------------------
async function walkOn() {
  const ctx = S.audio(); if (ctx.state === 'suspended') await ctx.resume();
  $('go').disabled = true;
  try { await S.startMic(); } catch (_) { toast('No microphone access, so the audience reacts to time only. Allow the mic to get voice reactions.'); }
  $('go').disabled = false;
  hide($('setup'));
  st.phase = 'countdown';
  $('cueTopic').textContent = $('topic').value || 'Your topic';
  $('target').textContent = fmt(st.sec);
  st.liveGoal = 1;
  S.setMurmur(0);
  const n = crowdSize();
  const cd = $('countdown'), txt = $('cdText');
  cd.hidden = false;
  let beats;
  if (n === 0) beats = ['The room is yours', '3', '2', '1'];
  else beats = ['The house lights go down…', 'Everyone looks up', '3', '2', '1'];
  if ($('hearVoice').checked) beats.unshift('Headphones on?');
  for (const b of beats) {
    txt.textContent = b; txt.className = b.length > 2 ? 'small' : '';
    txt.style.animation = 'none'; void txt.offsetWidth; txt.style.animation = '';
    if (b.startsWith('You tap')) S.clink();
    if (b.startsWith('Everyone')) attention = MOODS[st.mood].base;
    await wait(b.length > 2 ? 1600 : 850);
  }
  cd.hidden = true;
  attention = MOODS[st.mood].base;
  goLive();
}

function goLive() {
  Object.assign(st, { phase: 'live', start: performance.now(), elapsed: 0, hadSpeech: false, silence: 0, longestPause: 0, speakMs: 0, chimed: false,
    nextCough: 10 + Math.random() * 12, nextYawn: 12 + Math.random() * 10 });
  st.srOn = $('useSR').checked && S.micOn() && S.startRecognition(() => toast('Word counting is unavailable here, so only time and pauses are tracked.'));
  if ($('useSR').checked && !S.srSupported) toast('This browser has no speech recognition. Use Chrome or Edge to count words and filler words.');
  if ($('hearVoice').checked) S.startVoice(VENUE.voice);
  $('clock').parentElement.classList.remove('over');
  show($('hud'));
  V.led?.color.setHex(0xff2a3a);
}

function finishTalk() {
  if (st.phase !== 'live') return;
  st.phase = 'applause';
  S.stopRecognition(); S.stopMic();
  V.led?.color.setHex(0x401014);
  hide($('hud'));
  const mood = MOODS[st.mood];
  const long = st.elapsed > 25;
  const canStand = long;
  people.forEach((p, i) => {
    setTimeout(() => p.setMode(canStand && p.thresh < mood.standShare ? 'stand' : 'clap'), Math.random() * 500 + (i % 5) * 60);
  });
  S.applause(people.length, long ? 6 : 4);
  st.liveGoal = 0;
  setTimeout(showReport, long ? 5600 : 4000);
}

function pace(wpm) {
  if (!wpm) return ['–', ''];
  if (wpm < 105) return ['A bit slow', 'warn'];
  if (wpm <= 165) return ['Great pace', 'good'];
  return ['A bit fast', 'warn'];
}

let lastResult = null;
function showReport() {
  st.phase = 'report';
  people.forEach((p) => p.setMode('watch'));
  const text = S.transcript();
  const words = S.countWords(text);
  const minutes = Math.max(st.elapsed / 60, 0.1);
  const wpm = st.srOn && words ? Math.round(words / minutes) : 0;
  const fc = S.fillerCounts(text);
  const fillerTotal = Object.values(fc).reduce((a, b) => a + b, 0);
  const top = Object.entries(fc).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `“${k}” ×${v}`).join(', ');
  const before = +$('before').value;
  lastResult = { date: new Date().toISOString(), rung: st.rung, size: crowdSize(), mood: st.mood, seconds: Math.round(st.elapsed), words, wpm, fillers: fillerTotal, before, after: null };

  const n = crowdSize();
  const crowd = n === 0 ? 'an empty theatre' : `${n} ${n === 1 ? 'person' : 'people'}`;
  $('repTitle').textContent = st.elapsed >= st.sec ? 'Full time. Well done.' : st.elapsed > 30 ? 'You did it.' : 'You stood up. That counts.';
  $('repLine').textContent = `You spoke for ${fmt(st.elapsed)} in front of ${crowd}. ${st.elapsed > 30 ? 'That is real practice.' : 'Next time, try to stay up for one more minute.'}`;
  const [pl, pc] = pace(wpm);
  const stats = [
    ['Time speaking', fmt(st.elapsed), `target ${fmt(st.sec)}`, st.elapsed >= st.sec ? 'good' : ''],
    ['Voice on', `${Math.round((st.speakMs / 1000 / Math.max(st.elapsed, 1)) * 100)}%`, 'of the time', ''],
    ['Longest pause', `${st.longestPause.toFixed(1)}s`, st.longestPause > 6 ? 'try to fill or shorten' : 'nice and short', st.longestPause > 6 ? 'warn' : 'good'],
  ];
  if (st.srOn) {
    stats.push(['Words', String(words), 'spoken', '']);
    stats.push(['Pace', wpm ? String(wpm) : '–', pl, pc]);
    stats.push(['Filler words', String(fillerTotal), top || 'none caught', fillerTotal / minutes > 6 ? 'warn' : 'good']);
  }
  $('repStats').innerHTML = stats.map(([l, v, s, c]) => `<div class="stat"><span>${l}</span><b>${v}</b><small class="${c}">${s}</small></div>`).join('');
  $('after').value = Math.max(0, before - 2); $('afterVal').textContent = $('after').value;
  $('beforeEcho').textContent = `(before: ${before})`;
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  $('transcriptBox').hidden = !st.srOn || !text;
  $('transcript').innerHTML = esc(text).replace(S.FILLER_RE, '<mark>$1</mark>');
  renderLadder();
  show($('report'));
}

function renderLadder() {
  const list = loadSessions();
  const sizes = VENUE.sizes;
  const steps = sizes.map((_, i) => {
    const mine = list.filter((s) => s.rung === i);
    const best = mine.length ? Math.min(...mine.map((s) => s.after)) : null;
    const c = cleared(i, list);
    return `<div class="st ${c ? 'cleared' : ''} ${i === st.rung ? 'cur' : ''}"><b>${i + 1}</b>${rungLabel(i)}<br>${mine.length} talk${mine.length === 1 ? '' : 's'}${best !== null ? ` · calmest ${best}/10` : ''}${c ? ' · cleared' : ''}</div>`;
  }).join('');
  const next = st.rung < sizes.length - 1 ? rungLabel(st.rung + 1) : null;
  const msg = cleared(st.rung, list) && next
    ? `You've cleared this rung. Ready for <b>${next}</b>?`
    : `Clear a rung by finishing two talks here at 3/10 nervous or calmer.${next ? ` Then move up to ${next}.` : ''}`;
  $('ladder').innerHTML = `<h3>Your fear ladder</h3><div class="steps">${steps}</div><p>${msg}</p>`;
}

function saveCurrent() {
  if (!lastResult) return;
  lastResult.after = +$('after').value;
  const list = loadSessions(); list.push(lastResult); saveSessions(list);
  lastResult = null;
  renderRungs();
}

function toSetup() {
  st.phase = 'setup';
  attention = 0.3;
  S.setMurmur(crowdSize() ? Math.min(1, 0.2 + crowdSize() / 60) : 0);
  show($('setup'));
}

// ---------------------------------------------------------------------------
// The audience director: decides who watches, who drifts off, who coughs
// ---------------------------------------------------------------------------
function direct(dt) {
  const mood = MOODS[st.mood];
  if (st.phase === 'setup' || st.phase === 'loading') {
    // before the talk: chatting with neighbours, phones out, a few looking at you
    for (const p of people) p.setMode(p.thresh < 0.22 ? 'watch' : p.neighbor && p.thresh < 0.72 ? 'chat' : 'distract');
    return;
  }
  if (st.phase === 'countdown' || st.phase === 'live') {
    for (const p of people) p.setMode(p.thresh < attention ? 'watch' : 'distract');
  }
  if (st.phase !== 'live') return;

  let goal = mood.base;
  if (st.silence > 5) goal = mood.low;
  if (!S.micOn()) goal = mood.base - 0.1;
  if (st.srOn && st.elapsed > 30) {
    const fpm = Object.values(S.fillerCounts(S.transcript())).reduce((a, b) => a + b, 0) / (st.elapsed / 60);
    if (fpm > 8 && st.mood !== 'friendly') goal -= 0.1;
  }
  attention = damp(attention, goal, goal < attention ? 0.25 : 0.6, dt);

  if (speaking) for (const p of people) if (Math.random() < dt * 0.025) p.nod();
  if (people.length && mood.cough && st.elapsed > st.nextCough) {
    const p = pick(people);
    if (p.playOnce('cough')) S.cough(Math.max(-0.9, Math.min(0.9, p.seat.x / 6)));
    st.nextCough = st.elapsed + mood.cough + Math.random() * 12;
  }
  if (people.length && mood.yawn && st.elapsed > st.nextYawn) {
    pick(people).playOnce('yawn');
    st.nextYawn = st.elapsed + mood.yawn + Math.random() * 10;
  }
}

function updateHud() {
  $('clock').textContent = fmt(st.elapsed);
  const watching = people.length ? Math.round(people.filter((p) => p.mode === 'watch').length / people.length * 100) : null;
  $('crowd').textContent = watching === null ? '–' : `${watching}%`;
  if (st.srOn) {
    const text = S.transcript(), words = S.countWords(text);
    const wpm = st.elapsed > 8 && words ? Math.round(words / (st.elapsed / 60)) : 0;
    const [pl, pc] = pace(wpm);
    $('pace').textContent = wpm ? String(wpm) : '–';
    $('paceLbl').textContent = wpm ? pl : 'wpm'; $('paceLbl').className = pc;
    const fc = S.fillerCounts(text);
    const total = Object.values(fc).reduce((a, b) => a + b, 0);
    $('fillers').textContent = String(total);
    const topF = Object.entries(fc).sort((a, b) => b[1] - a[1])[0];
    $('fillerTop').textContent = topF ? `mostly “${topF[0]}”` : ' ';
  } else {
    $('pace').textContent = '–'; $('paceLbl').textContent = 'off'; $('fillers').textContent = '–'; $('fillerTop').textContent = 'off';
  }
}

// ---------------------------------------------------------------------------
// Looking around, and the main loop
// ---------------------------------------------------------------------------
let lookX = 0, lookY = 0, curX = 0, curY = 0;
window.addEventListener('pointermove', (e) => {
  if (e.target.closest && e.target.closest('.panel')) return;
  lookX = (e.clientX / window.innerWidth) * 2 - 1;
  lookY = (e.clientY / window.innerHeight) * 2 - 1;
});
window.addEventListener('resize', resize);

const clock = new THREE.Clock();
const dir = new THREE.Vector3(), target = new THREE.Vector3(), speakerHead = new THREE.Vector3();
let hudTick = 0;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  if (!V) { renderer.render(scene, camera); return; }

  st.live = damp(st.live, st.liveGoal, 1.4, dt);
  V.setLive(st.live);

  speaking = false;
  if (st.phase === 'live') {
    st.elapsed = (performance.now() - st.start) / 1000;
    const { rms, speaking: sp, feedback } = S.readLevel(dt);
    if (feedback) toast('Feedback from your speakers, so your voice effect is off. Use headphones to hear the room.');
    speaking = sp;
    st.level = damp(st.level, rms, 12, dt);
    if (speaking) { st.hadSpeech = true; st.silence = 0; st.speakMs += dt * 1000; }
    else if (st.hadSpeech) { st.silence += dt; st.longestPause = Math.max(st.longestPause, st.silence); }
    if (!st.chimed && st.elapsed >= st.sec) { st.chimed = true; S.chime(); $('clock').parentElement.classList.add('over'); toast('Time is up. Wrap up with one closing line, then press Finish.'); }
    V.led?.color.setRGB(0.6 + Math.min(st.level * 25, 0.4), 0.08, 0.12);
    $('meter').style.width = `${Math.min(100, st.level * 900)}%`;
    hudTick -= dt;
    if (hudTick <= 0) { hudTick = 0.25; updateHud(); }
  }
  direct(dt);

  // camera: your head, breathing slightly, turning with the mouse
  curX = damp(curX, lookX, 2.5, dt); curY = damp(curY, lookY, 2.5, dt);
  camera.position.set(V.cam.pos.x + Math.sin(t * 0.5) * 0.01, V.cam.pos.y + Math.sin(t * 1.3) * 0.005, V.cam.pos.z);
  dir.subVectors(V.cam.look, V.cam.pos).normalize();
  const yaw = Math.atan2(dir.x, -dir.z) + curX * 0.55, pitch = Math.asin(dir.y) - curY * 0.28;
  target.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).add(camera.position);
  camera.lookAt(target);

  speakerHead.copy(camera.position);
  for (const p of people) p.update(dt, speakerHead);

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
if (location.hash.includes('debug')) {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;color:#0f0;font:11px monospace;background:rgba(0,0,0,.6);max-width:60%;white-space:pre-wrap';
  document.body.appendChild(box);
  for (const k of ['log', 'warn', 'error']) { const f = console[k]; console[k] = (...a) => { box.textContent += k[0] + ' ' + a.join(' ') + '\n'; f.apply(console, a); }; }
  window.addEventListener('error', (e) => { box.textContent += 'ERR ' + e.message + '\n'; });
}
// A preview link like #view-4 opens the theatre with that audience size, all watching you.
const preview = /view(?:=theatre)?-?(\d)?(?:&|$)/.exec(location.hash);
if (preview) st.rung = Math.min(3, Math.max(0, +(preview[1] || 4) - 1));

async function init() {
  resize();
  frame();
  try {
    await loadPeople((k) => { $('loadBar').style.width = `${Math.round(k * 85)}%`; });
    $('loadMsg').textContent = 'Setting the stage…';
    await buildTheatre();
    if (preview) {
      $('loading').classList.add('done');
      st.phase = 'countdown'; attention = 1; st.liveGoal = 1;
      return;
    }
    $('loadBar').style.width = '100%';
  } catch (err) {
    console.error(err);
    $('loadMsg').textContent = 'Some files are missing. Run "python tools/fetch_assets.py" and bake the animations (see README), then reload.';
    return;
  }
  st.phase = 'setup';
  $('loading').classList.add('done');
  show($('setup'));
}
init();

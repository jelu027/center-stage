// The setup console (audience, crowd, minutes, topic) and the "Before you go on" sheet.
import { TOPICS, MOODS } from '../config.js';
import { THEATRE } from '../theatre/index.js';
import { session, stage } from '../state.js';
import { isCleared, loadSessions, rungLabel } from '../session/progress.js';
import { buildCrowd, seatEveryone } from '../session/crowd.js';
import { $, setSegment, show, hide } from './dom.js';
import { pick } from '../util.js';

export const topic = () => $('topic').value || 'Your topic';

const capitalise = (s) => s[0].toUpperCase() + s.slice(1);

export function renderRungs() {
  const list = loadSessions();
  $('rungs').innerHTML = THEATRE.sizes
    .map((size, i) => {
      const on = i === session.rung ? ' on' : '';
      const done = isCleared(i, list) ? '<i class="done" title="Cleared"></i>' : '';
      const caption = size === 0 ? 'empty' : 'people';
      return `<button type="button" class="rung${on}" data-rung="${i}" aria-label="${rungLabel(i)}"><b>${size}</b><span>${caption}</span>${done}</button>`;
    })
    .join('');
}

// The sheet that asks how nervous you are before you walk on.
export function openPrep() {
  seatEveryone();
  const minutes = session.sec / 60;
  $('tonight').textContent =
    `${rungLabel(session.rung)} · ${capitalise(session.mood)} crowd · ${minutes} min.`;
  $('moodHint').textContent = MOODS[session.mood].hint;
  $('meetRow').hidden = THEATRE.sizes[session.rung] === 0;
  hide($('setup'));
  show($('prep'));
}

export function closePrep() {
  hide($('prep'));
  show($('setup'));
}

// Wire up the controls that only change the setup itself.
export function bindSetup() {
  $('rungs').addEventListener('click', (e) => {
    const b = e.target.closest('.rung');
    if (!b) return;
    session.rung = Number(b.dataset.rung);
    renderRungs();
    buildCrowd();
  });

  $('moods').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    session.mood = b.dataset.mood;
    setSegment('moods', 'mood', session.mood);
  });

  $('times').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    session.sec = Number(b.dataset.sec);
    setSegment('times', 'sec', session.sec);
  });

  $('dice').addEventListener('click', () => {
    let next;
    do next = pick(TOPICS);
    while (next === $('topic').value);
    $('topic').value = next;
    stage.theatre?.setTopic(next);
  });

  $('topic').addEventListener('input', () => stage.theatre?.setTopic(topic()));
  $('topic').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') openPrep();
  });
  $('before').addEventListener('input', () => {
    $('beforeVal').textContent = $('before').value;
  });
  $('prepBack').addEventListener('click', closePrep);
}

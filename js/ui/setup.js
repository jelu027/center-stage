// The setup panel: audience size, crowd mood, topic, time and nervousness.
import { TOPICS, MOODS } from '../config.js';
import { THEATRE } from '../theatre/index.js';
import { session, stage } from '../state.js';
import { isCleared, loadSessions, rungLabel } from '../session/progress.js';
import { buildCrowd } from '../session/crowd.js';
import { $, setSegment } from './dom.js';
import { pick } from '../util.js';

export const topic = () => $('topic').value || 'Your topic';

export function renderRungs() {
  const list = loadSessions();
  $('rungs').innerHTML = THEATRE.sizes
    .map((_, i) => {
      const on = i === session.rung ? 'on' : '';
      const done = isCleared(i, list) ? '<span class="done">Cleared</span>' : '';
      return `<button type="button" class="rung ${on}" data-rung="${i}"><b>${i + 1}</b><span>${rungLabel(i)}</span>${done}</button>`;
    })
    .join('');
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
    $('moodHint').textContent = MOODS[session.mood].hint;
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
  $('before').addEventListener('input', () => {
    $('beforeVal').textContent = $('before').value;
  });
}

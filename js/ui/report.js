// The report after your talk, and the fear ladder.
import { THEATRE } from '../theatre/index.js';
import { session, stage } from '../state.js';
import { FILLER_RE } from '../audio/speech.js';
import { paceLabel, speechStats } from '../session/metrics.js';
import { isCleared, loadSessions, rungLabel, saveSession } from '../session/progress.js';
import { crowdSize } from '../session/crowd.js';
import { renderRungs } from './setup.js';
import { $, show, formatTime, escapeHtml } from './dom.js';

const LONG_PAUSE = 6; // seconds
const MANY_FILLERS = 6; // per minute

let pending = null; // this talk, saved once you rate how nervous you feel

function headline() {
  if (session.elapsed >= session.sec) return 'Full time. Well done.';
  return session.elapsed > 30 ? 'You did it.' : 'You stood up. That counts.';
}

function statTiles(stats) {
  const s = session;
  const pause = s.longestPause > LONG_PAUSE;
  const tiles = [
    [
      'Time speaking',
      formatTime(s.elapsed),
      `target ${formatTime(s.sec)}`,
      s.elapsed >= s.sec ? 'good' : '',
    ],
    [
      'Voice on',
      `${Math.round((s.speakMs / 1000 / Math.max(s.elapsed, 1)) * 100)}%`,
      'of the time',
      '',
    ],
    [
      'Longest pause',
      `${s.longestPause.toFixed(1)}s`,
      pause ? 'try to fill or shorten' : 'nice and short',
      pause ? 'warn' : 'good',
    ],
  ];
  if (s.srOn) {
    const [label, tone] = paceLabel(stats.wpm);
    const top = stats.topFillers
      .slice(0, 3)
      .map(([k, v]) => `“${k}” ×${v}`)
      .join(', ');
    tiles.push(['Words', String(stats.words), 'spoken', '']);
    tiles.push(['Pace', stats.wpm ? String(stats.wpm) : '–', label, tone]);
    tiles.push([
      'Filler words',
      String(stats.fillerTotal),
      top || 'none caught',
      stats.fillersPerMinute > MANY_FILLERS ? 'warn' : 'good',
    ]);
  }
  const thrown = [
    s.phones && `${s.phones} phone${s.phones > 1 ? 's' : ''}`,
    s.walkouts && `${s.walkouts} walk-out${s.walkouts > 1 ? 's' : ''}`,
  ].filter(Boolean);
  if (thrown.length) {
    tiles.push(['Interruptions', String(s.phones + s.walkouts), thrown.join(', '), 'good']);
  }
  return tiles
    .map(
      ([label, value, sub, tone]) =>
        `<div class="stat"><span>${label}</span><b>${value}</b><small class="${tone}">${sub}</small></div>`,
    )
    .join('');
}

export function renderLadder() {
  const list = loadSessions();
  const steps = THEATRE.sizes
    .map((_, i) => {
      const talks = list.filter((s) => s.rung === i);
      const calmest = talks.length ? Math.min(...talks.map((s) => s.after)) : null;
      const cleared = isCleared(i, list);
      const classes = `${cleared ? 'cleared' : ''} ${i === session.rung ? 'cur' : ''}`;
      const detail = `${talks.length} talk${talks.length === 1 ? '' : 's'}${calmest !== null ? ` · calmest ${calmest}/10` : ''}${cleared ? ' · cleared' : ''}`;
      return `<div class="st ${classes}"><b>${i + 1}</b>${rungLabel(i)}<br>${detail}</div>`;
    })
    .join('');
  const next = session.rung < THEATRE.sizes.length - 1 ? rungLabel(session.rung + 1) : null;
  const message =
    isCleared(session.rung, list) && next
      ? `You've cleared this rung. Ready for <b>${next}</b>?`
      : `Clear a rung by finishing two talks here at 3/10 nervous or calmer.${next ? ` Then move up to ${next}.` : ''}`;
  $('ladder').innerHTML =
    `<h3>Your fear ladder</h3><div class="steps">${steps}</div><p>${message}</p>`;
}

export function showReport() {
  session.phase = 'report';
  stage.people.forEach((p) => p.setMode('watch'));
  const stats = speechStats(session.elapsed);
  const before = Number($('before').value);
  const n = crowdSize();
  pending = {
    date: new Date().toISOString(),
    rung: session.rung,
    size: n,
    mood: session.mood,
    seconds: Math.round(session.elapsed),
    words: stats.words,
    wpm: session.srOn ? stats.wpm : 0,
    fillers: stats.fillerTotal,
    before,
    after: null,
  };

  const crowd = n === 0 ? 'an empty theatre' : `${n} ${n === 1 ? 'person' : 'people'}`;
  const nudge =
    session.elapsed > 30
      ? 'That is real practice.'
      : 'Next time, try to stay up for one more minute.';
  $('repTitle').textContent = headline();
  $('repLine').textContent =
    `You spoke for ${formatTime(session.elapsed)} in front of ${crowd}. ${nudge}`;
  $('repStats').innerHTML = statTiles(stats);
  $('after').value = Math.max(0, before - 2);
  $('afterVal').textContent = $('after').value;
  $('beforeEcho').textContent = `(before: ${before})`;
  $('transcriptBox').hidden = !session.srOn || !stats.text;
  $('transcript').innerHTML = escapeHtml(stats.text).replace(FILLER_RE, '<mark>$1</mark>');
  renderLadder();
  show($('report'));
}

// Save the talk with how nervous you feel now.
export function saveReport() {
  if (!pending) return;
  pending.after = Number($('after').value);
  saveSession(pending);
  pending = null;
  renderRungs();
}

export function bindReport() {
  $('after').addEventListener('input', () => {
    $('afterVal').textContent = $('after').value;
  });
}

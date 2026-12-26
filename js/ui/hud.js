// The live stats while you talk: clock, voice meter, pace, filler words and crowd attention.
import { session, stage } from '../state.js';
import { paceLabel, speechStats } from '../session/metrics.js';
import { $, formatTime } from './dom.js';

const WARM_UP = 8; // seconds before pace means anything

export function updateMeter(level) {
  $('meter').style.width = `${Math.min(100, level * 900)}%`;
}

export function updateHud() {
  $('clock').textContent = formatTime(session.elapsed);
  const people = stage.people.filter((p) => !p.away);
  const watching = people.filter((p) => p.mode === 'watch').length;
  $('crowd').textContent = people.length ? `${Math.round((watching / people.length) * 100)}%` : '–';

  if (!session.srOn) {
    $('pace').textContent = '–';
    $('paceLabel').textContent = 'off';
    $('fillers').textContent = '–';
    $('fillerTop').textContent = 'off';
    return;
  }
  const stats = speechStats(session.elapsed);
  const wpm = session.elapsed > WARM_UP ? stats.wpm : 0;
  const [label, tone] = paceLabel(wpm);
  $('pace').textContent = wpm ? String(wpm) : '–';
  $('paceLabel').textContent = wpm ? label : 'wpm';
  $('paceLabel').className = tone;
  $('fillers').textContent = String(stats.fillerTotal);
  const top = stats.topFillers[0];
  $('fillerTop').textContent = top ? `mostly “${top[0]}”` : ' ';
}

export function toggleStats() {
  const chips = $('chips');
  chips.classList.toggle('hidden');
  $('toggleStats').textContent = chips.classList.contains('hidden') ? 'Show stats' : 'Hide stats';
}

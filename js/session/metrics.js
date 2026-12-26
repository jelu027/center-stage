// Numbers about your talk, shared by the live stats and the report.
import { transcript, countWords, fillerCounts } from '../audio/speech.js';

const SLOW = 105; // words per minute
const FAST = 165;

// [label, css class] for a speaking pace
export function paceLabel(wpm) {
  if (!wpm) return ['–', ''];
  if (wpm < SLOW) return ['A bit slow', 'warn'];
  if (wpm <= FAST) return ['Great pace', 'good'];
  return ['A bit fast', 'warn'];
}

// Everything the transcript says so far, for a talk of `seconds`.
export function speechStats(seconds) {
  const text = transcript();
  const words = countWords(text);
  const minutes = Math.max(seconds / 60, 0.1);
  const fillers = fillerCounts(text);
  const ranked = Object.entries(fillers).sort((a, b) => b[1] - a[1]);
  const fillerTotal = ranked.reduce((sum, [, n]) => sum + n, 0);
  return {
    text,
    words,
    minutes,
    wpm: words ? Math.round(words / minutes) : 0,
    fillerTotal,
    fillersPerMinute: fillerTotal / minutes,
    topFillers: ranked,
  };
}

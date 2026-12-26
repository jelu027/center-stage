// Speech-to-text with the browser's Web Speech API, for word counts, pace and filler words.

const FILLERS = [
  'um',
  'umm',
  'uh',
  'uhh',
  'er',
  'erm',
  'hmm',
  'like',
  'basically',
  'actually',
  'literally',
  'you know',
  'i mean',
  'kind of',
  'sort of',
];
export const FILLER_RE = new RegExp(
  `\\b(${FILLERS.map((f) => f.replace(' ', '\\s+')).join('|')})\\b`,
  'gi',
);

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = !!Recognition;

let rec = null;
let finalText = '';
let interimText = '';
let wanted = false;

export function startRecognition(onBlocked) {
  if (!Recognition) return false;
  finalText = '';
  interimText = '';
  rec = new Recognition();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = 'en-US';
  rec.onresult = (e) => {
    interimText = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += ' ' + r[0].transcript.trim();
      else interimText += ' ' + r[0].transcript;
    }
  };
  rec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      wanted = false;
      onBlocked?.();
    }
  };
  // browsers end recognition after a pause; keep it going until we stop it
  rec.onend = () => {
    if (!wanted) return;
    try {
      rec.start();
    } catch {
      // already restarting
    }
  };
  wanted = true;
  try {
    rec.start();
  } catch {
    return false;
  }
  return true;
}

export function stopRecognition() {
  wanted = false;
  if (!rec) return;
  try {
    rec.stop();
  } catch {
    // not running
  }
}

export const transcript = () => (finalText + ' ' + interimText).trim();

export const countWords = (text) => (text ? text.split(/\s+/).filter(Boolean).length : 0);

// { um: 3, like: 2, ... } with stretched forms ("ummm") folded together
export function fillerCounts(text) {
  const counts = {};
  for (const m of text.toLowerCase().matchAll(FILLER_RE)) {
    let k = m[1].replace(/\s+/g, ' ');
    if (/^u+m+$/.test(k)) k = 'um';
    else if (/^u+h+$/.test(k)) k = 'uh';
    else if (/^e+r+m?$/.test(k)) k = 'er';
    else if (/^h+m+$/.test(k)) k = 'hmm';
    counts[k] = (counts[k] || 0) + 1;
  }
  return counts;
}

// The people you meet before the talk speak with the browser's built-in voices.
// Without any voices, their lines just stay on screen for as long as reading them takes.

const synth = window.speechSynthesis;
const FEMALE =
  /female|zira|aria|jenny|samantha|victoria|karen|moira|tessa|fiona|susan|hazel|libby|sonia|natasha|michelle|emma|ava|allison|serena/i;
const MALE =
  /\bmale|david|guy|mark|daniel|alex|fred|george|ryan|thomas|christopher|eric|brian|andrew|roger|aaron|oliver/i;

let voices = [];
function loadVoices() {
  voices = (synth?.getVoices() || []).filter((v) => v.lang.toLowerCase().startsWith('en'));
}
loadVoices();
synth?.addEventListener?.('voiceschanged', loadVoices);

const readingTime = (text) => 900 + text.split(/\s+/).length * 330;

// A voice for a woman ('f') or man ('m'); `n` picks a different one for each person if it can.
function voiceFor(gender, n) {
  const female = voices.filter((v) => FEMALE.test(v.name));
  const male = voices.filter((v) => MALE.test(v.name) && !FEMALE.test(v.name));
  const list = gender === 'f' ? female : male;
  return list.length ? list[n % list.length] : voices[0] || null;
}

let current = null;

// Say `text` out loud. Resolves when they finish (or when stop() is called).
export function say(text, gender, n = 0) {
  return new Promise((resolve) => {
    const voice = voiceFor(gender, n);
    const fallback = setTimeout(finish, voice ? 20000 : readingTime(text));
    current = finish;
    function finish() {
      clearTimeout(fallback);
      if (current === finish) current = null;
      resolve();
    }
    if (!voice) return;
    synth.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.rate = 1.03;
    // a hint of difference when two people share a voice
    line.pitch = (gender === 'f' ? 1.06 : 0.94) + (n % 3) * 0.04;
    line.onend = finish;
    line.onerror = finish;
    synth.speak(line);
  });
}

export function stopTalking() {
  synth?.cancel();
  current?.();
}

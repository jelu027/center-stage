// State shared across modules. Kept in one place so every module reads the same values.

// The current session: the choices on the setup panel and what happens during the talk.
export const session = {
  rung: 2, // index into THEATRE.sizes
  mood: 'friendly',
  sec: 120, // target length of the talk
  phase: 'loading', // loading | setup | meet | countdown | live | applause | report
  start: 0,
  elapsed: 0,
  hadSpeech: false,
  silence: 0,
  longestPause: 0,
  speakMs: 0,
  chimed: false,
  srOn: false, // speech recognition running
  nextCough: 15,
  nextYawn: 20,
  nextRing: Infinity,
  nextLeave: Infinity,
  phones: 0, // phones that went off during the talk
  walkouts: 0, // people who walked out
  level: 0, // smoothed mic level
  live: 0, // 0 = house lights up, 1 = stage lights, eased
  liveGoal: 0,
};

// The built theatre and the people in it.
export const stage = {
  theatre: null, // what THEATRE.build returned
  group: null, // its scene objects
  people: [],
  attention: 0.3, // share of the crowd watching you
  speaking: false,
};

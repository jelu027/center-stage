// Content and tuning that people may want to change: talk topics and crowd moods.

export const TOPICS = [
  'Why breakfast is the most underrated meal of the day',
  'The best place you have ever visited',
  'A skill everyone should learn before 25',
  'Defend pineapple on pizza',
  'What your phone says about you',
  'Why cats secretly run the internet',
  'The worst advice you ever got',
  'A movie everyone should watch once',
  'If you could add one subject to every school',
  'Why naps should be mandatory at work',
  'The most useful app on your phone',
  'A small habit that changed your life',
  'Teach us something in two minutes',
  'Why dogs are better roommates than people',
  'The future of food',
  'Your perfect weekend',
  'An invention we could live without',
  'What makes a good friend',
  'Convince us to try your favourite hobby',
  'The best teacher you ever had',
  'Why rain is underrated',
  'If you ran the city for one day',
  'A song that means something to you',
  'The rules of a good group project',
];

// base: share of the crowd watching while you talk
// low: share still watching after 5 seconds of silence
// standShare: share who stand up at the end of a long talk
// cough, yawn: average seconds between coughs and yawns (0 = never)
export const MOODS = {
  friendly: {
    base: 0.95,
    low: 0.82,
    standShare: 0.4,
    cough: 0,
    yawn: 0,
    hint: 'They smile, nod and stay with you, even when you pause.',
  },
  realistic: {
    base: 0.85,
    low: 0.5,
    standShare: 0.12,
    cough: 22,
    yawn: 0,
    hint: 'Most listen. A few check their phones if you go quiet for long.',
  },
  tough: {
    base: 0.6,
    low: 0.3,
    standShare: 0.03,
    cough: 10,
    yawn: 14,
    hint: 'A tired, distracted crowd. Win them back by keeping going.',
  },
};

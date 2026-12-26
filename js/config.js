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
// ring: average seconds between phones going off (0 = never)
// leave: average seconds before someone gets up and walks out (0 = never), at most maxLeave a talk
export const MOODS = {
  friendly: {
    base: 0.95,
    low: 0.82,
    standShare: 0.4,
    cough: 0,
    yawn: 0,
    ring: 0,
    leave: 0,
    maxLeave: 0,
    hint: 'They smile, nod and stay with you, even when you pause.',
  },
  realistic: {
    base: 0.85,
    low: 0.5,
    standShare: 0.12,
    cough: 22,
    yawn: 0,
    ring: 80,
    leave: 140,
    maxLeave: 1,
    hint: 'Most listen. A few check their phones if you go quiet, and a phone might go off.',
  },
  tough: {
    base: 0.6,
    low: 0.3,
    standShare: 0.03,
    cough: 10,
    yawn: 14,
    ring: 45,
    leave: 60,
    maxLeave: 2,
    hint: 'A tired, distracted crowd. Phones go off and someone may walk out. Keep going.',
  },
};

// The people who come down to say hi before you start.
export const GUEST_NAMES = {
  f: ['Maya', 'Priya', 'Sofia', 'Hannah', 'Aisha', 'Lena', 'Grace', 'Mei', 'Chloe', 'Nadia'],
  m: ['Sam', 'Daniel', 'Omar', 'Leo', 'Raj', 'Marcus', 'Tom', 'Kenji', 'Luis', 'Ben'],
};

// What they say. {name} is their name. Warm ones are friendly faces; cool ones are a tougher crowd.
export const INTROS = {
  warm: [
    "Hi! I'm {name}. My friend dragged me here, but honestly I'm curious about your talk.",
    "Hey, I'm {name}. I had to give a talk last month and I was shaking the whole time. You've got this.",
    "Hello, I'm {name}. I'll be right here in the front, so if you need a friendly face, look for me.",
    "Hi, I'm {name}. I already have a question for you, but I'll save it for the end.",
    "Hey there, I'm {name}. I came early to get a good seat. No pressure!",
    "Hi, I'm {name}. Big fan of anyone brave enough to stand up there.",
  ],
  cool: [
    "I'm {name}. I'll be honest, I almost didn't come. Let's see if you change my mind.",
    'Hi. {name}. I came straight from work, so please keep it interesting.',
  ],
};

// What they say after you say hi back.
export const REPLIES = [
  'Nice to meet you! Good luck up there.',
  "Great. I'll be right here.",
  'Love it. Break a leg!',
  "Okay, now I'm excited.",
  'Ha, perfect. See you after.',
];
export const COOL_REPLIES = ['Hm. We will see.', 'Okay. Make it good.'];

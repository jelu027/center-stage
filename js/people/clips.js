// Which Rocketbox animation clips the audience uses. Each name exists for
// women (f_) and men (m_); see tools/fetch_assets.py for the downloads.

export const SEATED = {
  // breathing and settling in the seat; one is picked per person
  base: [
    'sit_chair_idle_neutral_01',
    'sit_chair_idle_neutral_02',
    'sit_chair_idle_relaxed_01',
    'sit_chair_breathe_01',
  ],
  // what people do when their attention drifts
  distract: [
    'sit_chair_idle_look_around',
    'sit_chair_idle_touch_face',
    'sit_chair_gestic_thoughtful',
    'sit_chair_idle_scratch_head',
  ],
  // small shifts in the seat that anyone does now and then
  fidget: [
    'sit_chair_idle_touch_hair',
    'sit_chair_idle_roll_head',
    'sit_chair_idle_touch_face',
    'sit_chair_idle_scratch_head',
  ],
  yawn: 'sit_chair_idle_yawn',
  cough: 'sit_chair_idle_cough',
};

// On their feet: walking to the front to say hi, or walking out.
export const STANDING = {
  idle: 'idle_neutral_01',
  walk: 'walk_neutral_01',
  wave: 'wave_01',
  talk: 'gestic_talk_neutral_01',
};

export const PHONE = 'cell_phone_textmessage';
export const CLAPS = ['claphands_01', 'claphands_02'];
const OTHER = ['cheer_03'];

// Every clip name for both genders, as loaded by people/anims.js.
export function allClipNames() {
  const names = [
    ...SEATED.base,
    ...SEATED.distract,
    ...SEATED.fidget,
    SEATED.yawn,
    SEATED.cough,
    PHONE,
    ...CLAPS,
    ...OTHER,
    ...Object.values(STANDING),
  ];
  return ['f', 'm'].flatMap((g) => [...new Set(names)].map((n) => `${g}_${n}`));
}

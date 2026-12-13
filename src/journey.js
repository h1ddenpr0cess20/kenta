import { clear, sites } from './island.js';

// Each memory is reached on foot. Leaving the pier takes Kenta off-island.
export const memories = [
  [
    'k15',
    'quay',
    'masa',
    'harbor',
    'The broken float',
    'Masa has kicked the last crate into the bay. Your father is still in the water, counting the orange floats on his fingers.',
    'You reach for Masa again. Your father catches your wrist and guides it down to the rope. Together you haul the crate ashore.',
  ],
  [
    'k15g',
    'yard',
    'yui16',
    'dojo',
    'A borrowed jacket',
    'Haru folds the sleeves back twice. “Yui grew out of this one. If she gets past your guard, you get to wash it.”',
    'You spend an hour at the sink. Yui brings a second basin and shows you how to scrub out the salt.',
  ],
  [
    'k17',
    'square',
    'ren17',
    'dojo',
    'Two schools',
    'Ren waits in the crossing with his good shoes in a paper bag. He walked here barefoot to keep them clean for the winner’s photograph.',
    'Ren hands you the bag. Inside, under his shoes, is a folded entry form for the prefectural tournament. He has already written your name.',
  ],
  [
    'k19',
    'pier',
    'ren19',
    'hall',
    'The last ferry to Naha',
    'Your father spent his fuel money on a seat in the top row. Across the mat, Ren is tying a black belt for the first time.',
    'The photograph runs in the morning paper. At the edge of the frame your father is standing on his chair.',
  ],
  [
    'k24',
    'pier',
    'saeki',
    'rooftop',
    'Night passage',
    'Tokyo. Five years of checking names at a club door. Tonight a boy runs past you with a cut across his cheek. Saeki follows him upstairs.',
    'At dawn you mail your last pay home. You leave the club keys in a vending machine return slot and buy a one-way ticket south.',
  ],
  [
    'k31',
    'gate',
    'shiroma',
    'forest',
    'The long silence',
    'Seven years up the mountain. Every morning Shiroma has set two cups by the spring. Today he packs one away. “Show me what you’ll take back.”',
    'You bow. The old man unwraps a bundle of letters. Yui has been writing every week. The top envelope holds a key.',
  ],
  [
    'k42',
    'market',
    'tetsu',
    'harbor',
    'The price of the quay',
    'Tetsu has chained the fish landing shut. A hotel will stand here by winter. Behind you the whole market has gone quiet.',
    'At sunrise the boats come in. You and Yui hang the old orange floats above a new door. The sign says Oshiro Dojo.',
  ],
  [
    'oshiro',
    'school',
    'sora',
    'home',
    'A place at the table',
    'A boy sleeps against your gate with a sword wrapped in a bath towel. When you wake him, he asks for a fight. He has your old temper.',
    'You set two cups by the door. The boy takes the smaller one. Tomorrow he will have to wash his own jacket.',
  ],
].map(([hero, site, foe, place, title, before, after]) => ({ hero, site, foe, place, title, before, after }));

export const rivals = ['tetsu17', 'masa', 'yui16', 'kaori', 'okabe', 'shinji', 'hokama', 'rin'];
export const letters = [
  [
    'shop',
    'market',
    'Take the catch ledger to the market.',
    'Yui points out a page full of thumbprints. The fishermen have signed to keep the landing open.',
  ],
  [
    'market',
    'gate',
    'Bring a bundle of incense to the shrine.',
    'Under the cedar box you find your father’s photograph, still smelling faintly of engine oil.',
  ],
  [
    'gate',
    'shop',
    'Carry the old photograph home.',
    'On the back, in faded pencil, your father has written the names of every boat in the bay.',
  ],
];
export function journey(raw = {}) {
  const count = (key, max) => (Number.isInteger(raw?.[key]) ? Math.max(0, Math.min(max, raw[key])) : 0);
  const valid = Number.isFinite(raw?.x) && Number.isFinite(raw?.z) && clear(raw.x, raw.z);
  return {
    x: valid ? raw.x : 0,
    z: valid ? raw.z : 26,
    age: count('age', memories.length),
    training: count('training', 3),
    mail: count('mail', letters.length * 2),
    rivals: count('rivals', 255),
  };
}
export function activities(state) {
  const i = Math.min(state.age, memories.length - 1),
    story = memories[i];
  const tasks = [];
  function add(kind, site, label, person) {
    const [x, z, name] = sites[site];
    // Separate villagers when their errands share a street.
    const offset = tasks.some((t) => t.site === site) ? 4 : 0;
    tasks.push({ kind, site, label, person, x: x + offset, z, name });
  }
  if (state.age < memories.length) add('story', story.site, story.title, story.foe);
  add('train', 'yard', 'Rhythm drill', i < 5 ? 'haru' : 'shiroma');
  add('rival', 'lane', 'Friendly match', rivals[i]);
  const letter = letters[Math.floor(state.mail / 2)];
  if (letter)
    add('mail', letter[state.mail % 2], state.mail % 2 ? 'Deliver parcel' : 'Collect parcel', i < 4 ? 'shoei' : 'yui');
  return tasks;
}
export function resolveBout(state, kind, won) {
  if (!won) return;
  if (kind === 'story' && state.age < memories.length) {
    state.age++;
    state.training = 0;
  }
  if (kind === 'rival') state.rivals |= 1 << Math.min(state.age, memories.length - 1);
}
export function bonus(state) {
  const victories = state.rivals.toString(2).replaceAll('0', '').length;
  return (4 * state.training + 2 * Math.floor(state.mail / 2) + victories) / 100;
}

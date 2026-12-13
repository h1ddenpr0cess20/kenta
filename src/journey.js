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
    'grove',
    'ren17',
    'dojo',
    'Two schools',
    'Ren waits in the pine courtyard with his good shoes in a paper bag. He walked here barefoot to keep them clean for the winner’s photograph.',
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
    'light',
    'saeki',
    'rooftop',
    'Night passage',
    'From the light you can see the northbound ferry. You remember Tokyo. Five years of checking names at a club door. Tonight a boy runs past you with a cut across his cheek. Saeki follows him upstairs.',
    'At dawn you mail your last pay home. You leave the club keys in a vending machine return slot and buy a one-way ticket south.',
  ],
  [
    'k31',
    'shrine',
    'shiroma',
    'forest',
    'The long silence',
    'Seven years up the mountain. Every morning Shiroma has set two cups by the spring. Today he packs one away. “Show me what you’ll take back.”',
    'You bow. The old man unwraps a bundle of letters. Yui has been writing every week. The top envelope holds a key.',
  ],
  [
    'k42',
    'slip',
    'tetsu',
    'harbor',
    'The price of the quay',
    'Tetsu has chained the fish landing shut. A hotel will stand here by winter. Behind you the whole market has gone quiet.',
    'Tetsu unlocks the gate himself. At sunrise the boats come in. You and Yui hang the old orange floats above a new door. The sign says Oshiro Dojo.',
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
// A parallel story, playable at any age, including after the eighth memory.
// Completing a stop opens it for return trips. The last choice changes the quay.
export const crossing = [
  {
    site: 'shop',
    title: 'The night boats',
    text: 'Inside an orange float, a strip of paper in your mother’s hand. “Six boats out. Five lights back.” Below it, a drawing of the west light. Shoei never talks about the sixth boat.',
  },
  {
    site: 'light',
    title: 'Read the watch log',
    text: 'The keeper recorded five boats at 9.10. At midnight someone added a sixth in red pencil. No name, just a thumbprint in clay. The same red as the kilns across town.',
  },
  {
    site: 'clay',
    title: 'The potter’s wager',
    person: 'kaori',
    place: 'dojo',
    objective: { hits: 3 },
    hint: 'Land three hits in 35 seconds.',
    text: 'Kaori turns a chipped cup in her hands. “My aunt made six of these for the crews. I’ll show you the last one if you can catch me.”',
    after:
      'The sixth cup has two little handles. “For a child,” Kaori says. “My aunt took it to the tea garden. The boy came there every summer.”',
  },
  {
    site: 'tea',
    title: 'Two handles',
    text: 'A photograph hangs beside the kettle. You know that crooked front tooth. It’s Tetsu, small enough to sit in your mother’s lap. On the back she wrote, “Found him on Shell Beach. Too frightened to say his name.”',
  },
  {
    site: 'sand',
    title: 'Wait for the swell',
    person: 'shinji',
    place: 'harbor',
    objective: { survive: 15 },
    hint: 'Stay on your feet for 15 seconds.',
    text: 'Shinji remembers his father telling him about the storm. “Your mother rowed back for him. She knew how to wait for a gap between waves. Come on. See if you’ve got her patience.”',
    after:
      '“Dad couldn’t see the boat. Then five families lit lamps along the inlet, one after the other. She followed them in. We keep the lamps up at the temple.”',
  },
  {
    site: 'shrine',
    title: 'The sixth lamp',
    text: 'There are six lamps in the box. The last one is new. Inside, in the clumsy handwriting you know from school, “For the next kid. T. Agena.” Take them to the crossroads.',
  },
  {
    site: 'square',
    title: 'A light to steer by',
    text: 'The whole street has come to help. Tetsu is at the back, holding the ladder. Where will the six lamps go?',
  },
];
export const endings = {
  quay: 'Six lights stretch along the quay. A skiff turns in from the dark. Tetsu puts his fingers to his lips and whistles it home.',
  bridge:
    'You take one end of the ladder. Tetsu takes the other. At the bridge you light the last lamp together. Six little suns in the water.',
};
export function advanceCrossing(state, ending) {
  if (state.crossing >= crossing.length) return;
  if (state.crossing === crossing.length - 1) {
    if (!Object.hasOwn(endings, ending)) return;
    state.ending = ending;
  }
  state.crossing++;
}
export function journey(raw = {}) {
  const count = (key, max) => (Number.isInteger(raw?.[key]) ? Math.max(0, Math.min(max, raw[key])) : 0);
  const valid = Number.isFinite(raw?.x) && Number.isFinite(raw?.z) && clear(raw.x, raw.z);
  const ending = typeof raw?.ending === 'string' && Object.hasOwn(endings, raw.ending) ? raw.ending : '';
  const progress = count('crossing', ending ? crossing.length : crossing.length - 1);
  return {
    x: valid ? raw.x : 0,
    z: valid ? raw.z : 29,
    crossing: progress,
    ending: progress === crossing.length ? ending : '',
    track: ['story', 'mail', 'train', 'rival', 'crossing'].includes(raw?.track) ? raw.track : 'story',
    age: count('age', memories.length),
    training: count('training', 3),
    mail: count('mail', letters.length * 2),
    rivals: count('rivals', 255),
  };
}
// Stop short of the marker so Kenta doesn't arrive inside a villager.
// Approach the fish landing from town to avoid the stacks of crates.
export function returnTrips(state) {
  const stops = ['quay', ...crossing.slice(0, state.crossing).map((step) => step.site)];
  return stops.map((site) => {
    const [x, z, name] = sites[site];
    return { name, x, z: z + (site === 'quay' || site === 'shrine' ? -1.5 : 1.5) };
  });
}

// Okabe is the rival in the fifth memory, and Yui teaches in the sixth.
// Keep their other duties with the previous villager until they are free.
export const walkerAt = (index) => (index < 5 ? 'sakuma' : 'okabe');

/** Where the second villager at a shared site stands, from the first: clear of the walk's rail and the shop's cherry tree. */
const SECOND = { light: [0, -5], shop: [-4, 0] };

export function activities(state) {
  const i = Math.min(state.age, memories.length - 1),
    story = memories[i];
  const tasks = [];
  function add(kind, site, label, person) {
    const [x, z, name] = sites[site];
    // Separate villagers when their errands share a street.
    const shared = tasks.some((t) => t.site === site);
    const [dx, dz] = shared ? (SECOND[site] ?? [4, 0]) : [0, 0];
    tasks.push({ kind, site, label, person, x: x + dx, z: z + dz, name });
  }
  if (state.age < memories.length) add('story', story.site, story.title, story.foe);
  const stop = crossing[state.crossing ?? 0];
  if (stop) add('crossing', stop.site, stop.title, stop.person);
  add('train', 'yard', 'Rhythm drill', i < 5 ? 'haru' : i === 5 ? 'yui' : 'shiroma');
  add(
    'rival',
    ['lane', 'slip', 'sand', 'tea', 'grove', 'lane', 'light', 'sand'][i],
    state.rivals & (1 << i) ? 'Rematch' : 'Friendly match',
    rivals[i] === stop?.person ? 'ren17' : rivals[i],
  );
  const letter = letters[Math.floor(state.mail / 2)];
  if (letter)
    add('mail', letter[state.mail % 2], state.mail % 2 ? 'Deliver parcel' : 'Collect parcel', i < 6 ? 'shoei' : 'yui');
  return tasks;
}
export function resolveBout(state, kind, won) {
  if (!won) return;
  if (kind === 'story' && state.age < memories.length) {
    state.age++;
    state.training = 0;
  }
  if (kind === 'crossing' && crossing[state.crossing]?.objective) advanceCrossing(state);
  if (kind === 'rival') state.rivals |= 1 << Math.min(state.age, memories.length - 1);
}
export function bonus(state) {
  const victories = state.rivals.toString(2).replaceAll('0', '').length;
  return (4 * state.training + 2 * Math.floor(state.mail / 2) + victories + (state.ending ? 5 : 0)) / 100;
}

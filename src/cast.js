/**
 * The people. Every one of them is the engine's human (people/human.js: a man or a woman, shaped,
 * dressed and groomed by the character creator's settings), so all of them move to the same clips.
 *
 * Kenta Oshiro is eight people here, one for each time in his life the story stops to look at him
 * (`KENTA`): a skinny fisherman's son of fifteen with his hands up, and every stage after, until he is
 * the man in the orange gi who sends swordsmen home without their swords (`oshiro`, exactly as he is in
 * Swords, Man.). Each stage has its own body (taller, heavier in the shoulders, a beard coming in), its
 * own clothes and belt, its own stance and moves, and its own numbers: `health`, `speed`, `power`.
 *
 * Everyone who fights has a `stance` (one of the engine's), a chain of light moves, a `heavy`, a `kick`
 * and a Kiai (`art`: a run of moves no guard stops), a `weapon` (blades.js), and the computer's habits
 * (`ai`: how often it presses, guards, sidesteps). Those who only talk have the stance they stand in.
 */
import { portrait } from './portrait.js';
import { dressCasual } from './wardrobe.js';
import { dressGi, fabric } from './tailoring.js';
import { createHuman } from 'madness-engine/people/human';

const BELT = Object.freeze({ white: '#efebe1', green: '#2e7a3c', brown: '#5a3418', black: '#121212' });
/** The orange of his father's fishing floats, which he wears from the day he opens his own dojo. */
export const ORANGE = '#e8701a';
const KENTA_SKIN = '#dcae86', KENTA_IRIS = '#1c140e', KENTA_HAIR = '#141210';

/** His face, the one he keeps all his life (the jaw and the bones come in as he grows). */
const face = { face: 'square', eyeShape: 'monolid', noseShape: 'broad', brows: 'natural' };

const kenta = (stage) => ({
  kind: 'human', sex: 'male', name: 'Kenta Oshiro', weapon: 'fists', hue: '#ff7a1a', kenta: true, ...stage,
  features: { ...face, ...stage.features },
});

/**
 * Kenta, stage by stage. `age` and `year` are for the story; `belt` for the screens. The last is the
 * Kenta of Swords, Man., and his numbers are that game's.
 */
export const KENTA = Object.freeze([
  kenta({
    id: 'k15', age: 15, year: 1985, title: 'The Harbor Kid', belt: 'none',
    blurb: 'A fisherman\'s son with his father\'s old navy guard and nothing behind it but temper.',
    features: { build: 'slim', height: -0.85, muscle: -0.35, weight: -0.25, shoulders: -0.45, chest: -0.4, neck: -0.55, arms: -0.3, legs: -0.2, headSize: 0.25, jaw: -0.4, chin: -0.1, cheekbones: 0.1 },
    hair: 'texturedCrop', beard: null,
    outfit: ['briefs', 'tshirt', 'shorts', 'sneakers'], look: { skin: KENTA_SKIN, iris: KENTA_IRIS, hair: KENTA_HAIR, shirt: '#d86532', canvas: '#203957', shoe: '#e8e8e8', sole: '#c8c8c8' },
    stance: 'boxing', chain: ['jab', 'cross'], heavy: 'haymaker', kick: 'front-kick', art: ['jab', 'cross', 'haymaker'],
    health: 74, speed: 0.95, power: 0.74, ai: { press: 0.8, guard: 0.3, side: 0.3 },
  }),
  kenta({
    id: 'k15g', age: 15, year: 1985, title: 'White Belt', belt: 'white',
    blurb: 'Same skinny kid, in a borrowed gi, learning to stand still.',
    features: { build: 'slim', height: -0.85, muscle: -0.35, weight: -0.25, shoulders: -0.45, chest: -0.4, neck: -0.55, arms: -0.3, legs: -0.2, headSize: 0.25, jaw: -0.4, chin: -0.1, cheekbones: 0.1 },
    hair: 'texturedCrop', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: KENTA_SKIN, iris: KENTA_IRIS, hair: KENTA_HAIR, gi: '#ede3cd', wool: '#263e54', belt: BELT.white },
    stance: 'karate', chain: ['oi-zuki', 'gyaku-zuki'], heavy: 'seiken', kick: 'mae-geri', art: ['oi-zuki', 'gyaku-zuki', 'seiken'],
    health: 80, speed: 0.97, power: 0.8, ai: { press: 0.6, guard: 0.5, side: 0.35 },
  }),
  kenta({
    id: 'k17', age: 17, year: 1987, title: 'Green Belt', belt: 'green',
    blurb: 'Two years of sweeping the dojo floor before dawn. Taller. Not yet patient.',
    features: { build: 'slim', height: -0.35, muscle: 0.05, weight: -0.2, shoulders: -0.15, chest: -0.15, neck: -0.3, arms: -0.1, headSize: 0.12, jaw: -0.1, chin: 0, cheekbones: 0.25 },
    hair: 'crew', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: KENTA_SKIN, iris: KENTA_IRIS, hair: KENTA_HAIR, gi: '#fcf7e9', wool: '#f2efdc', belt: BELT.green },
    stance: 'karate', chain: ['oi-zuki', 'gyaku-zuki', 'shotei'], heavy: 'seiken', kick: 'mae-geri', art: ['oi-zuki', 'gyaku-zuki', 'shotei', 'seiken'],
    health: 90, speed: 1.0, power: 0.9, ai: { press: 0.6, guard: 0.55, side: 0.4 },
  }),
  kenta({
    id: 'k19', age: 19, year: 1989, title: 'Brown Belt', belt: 'brown',
    blurb: 'The skinny kid is gone. The temper is still in there, held on a short rope.',
    features: { build: 'athletic', height: 0, muscle: -0.35, weight: -0.1, shoulders: -0.25, chest: 0.1, neck: 0, headSize: 0.05, jaw: 0.2, chin: 0.1, cheekbones: 0.4 },
    hair: 'crew', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: KENTA_SKIN, iris: KENTA_IRIS, hair: KENTA_HAIR, gi: '#f7f6ed', wool: '#faf7ed', belt: BELT.brown },
    stance: 'karate', chain: ['oi-zuki', 'gyaku-zuki', 'shotei'], heavy: 'knife-hand', kick: 'roundhouse', art: ['oi-zuki', 'gyaku-zuki', 'shotei', 'knife-hand'],
    health: 100, speed: 1.02, power: 0.98, ai: { press: 0.6, guard: 0.6, side: 0.45 },
  }),
  kenta({
    id: 'k24', age: 24, year: 1994, title: 'The Doorman', belt: 'brown',
    blurb: 'Tokyo, nights on the door of a club in Kabukicho, days in a Thai gym under the tracks. Sending money home.',
    features: { build: 'athletic', height: 0.15, muscle: -0.1, weight: -0.1, shoulders: 0, chest: 0.3, neck: 0.3, waist: -0.2, jaw: 0.45, chin: 0.2, cheekbones: 0.5 },
    hair: 'undercut', beard: null,
    outfit: ['briefs', 'dressShirt', 'trousers', 'dressShoes'], look: { skin: KENTA_SKIN, iris: KENTA_IRIS, hair: KENTA_HAIR, poplin: '#71363c', wool: '#27242b', dressShoe: '#231e20' },
    stance: 'boxing', chain: ['jab', 'cross', 'elbow'], heavy: 'elbow-smash', kick: 'roundhouse', art: ['jab', 'cross', 'elbow', 'elbow-smash'],
    health: 108, speed: 1.05, power: 1.06, ai: { press: 0.7, guard: 0.55, side: 0.5 },
  }),
  kenta({
    id: 'k31', age: 31, year: 2001, title: 'The Hermit\'s Student', belt: 'brown',
    blurb: 'Two years in the Yanbaru forest with an old man who wouldn\'t teach him anything. He learned it anyway.',
    features: { build: 'athletic', weight: 0.3, height: 0.2, muscle: 0.15, shoulders: 0.2, chest: 0.5, neck: 0.55, waist: -0.3, jaw: 0.6, chin: 0.25, cheekbones: 0.55, scars: 'eye' },
    hair: 'longSide', beard: 'stubble',
    outfit: ['briefs', 'tank', 'trousers'], look: { skin: '#d6a47c', iris: KENTA_IRIS, hair: KENTA_HAIR, tank: '#b7a175', wool: '#353f42' },
    stance: 'karate', chain: ['oi-zuki', 'gyaku-zuki', 'shotei'], heavy: 'spin-kick', kick: 'roundhouse', art: ['gyaku-zuki', 'shotei', 'knife-hand', 'spin-kick'],
    health: 118, speed: 1.07, power: 1.16, ai: { press: 0.7, guard: 0.6, side: 0.5 },
  }),
  kenta({
    id: 'k42', age: 42, year: 2012, title: 'Sensei', belt: 'black',
    blurb: 'Back at the harbor, in the gi his father\'s floats were painted. The dojo is his now, and the debt on it.',
    features: { build: 'athletic', weight: 0.3, height: 0.2, muscle: 0.25, shoulders: 0.3, chest: 0.55, neck: 0.65, waist: -0.3, jaw: 0.65, chin: 0.3, cheekbones: 0.6, scars: 'eye', age: 0.3 },
    hair: 'crew', beard: 'stubble',
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: KENTA_SKIN, iris: KENTA_IRIS, hair: KENTA_HAIR, gi: ORANGE, wool: '#243549', belt: BELT.black },
    stance: 'boxing', chain: ['jab', 'cross', 'hook'], heavy: 'spin-kick', kick: 'front-kick', art: ['jab', 'cross', 'hook', 'spin-kick'],
    health: 124, speed: 1.09, power: 1.22, ai: { press: 0.75, guard: 0.6, side: 0.5 },
  }),
  // The Kenta of Swords, Man. (its cast.js: `oshiro`), feature for feature and number for number.
  kenta({
    id: 'oshiro', age: 55, year: 2025, title: 'The Open Hand', belt: 'black',
    blurb: 'Karate means the empty hand. Men keep bringing swords to his dojo anyway. He keeps sending them home without.',
    features: { build: 'athletic', height: 0.18, weight: 0.3, muscle: 0.3, shoulders: 0.35, chest: 0.6, neck: 0.7, waist: -0.3, face: 'square', jaw: 0.7, chin: 0.3, cheekbones: 0.6, eyeShape: 'monolid', noseShape: 'broad', scars: 'eye', age: 0.5, brows: 'natural' },
    hair: 'buzz', beard: 'stubble',
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: KENTA_SKIN, iris: KENTA_IRIS, hair: KENTA_HAIR, gi: ORANGE, wool: ORANGE, belt: BELT.black },
    stance: 'boxing', chain: ['jab', 'cross', 'hook'], heavy: 'spin-kick', kick: 'front-kick', art: ['jab', 'cross', 'hook', 'spin-kick'],
    health: 130, speed: 1.1, power: 1.3, ai: { press: 0.75, guard: 0.6, side: 0.5 },
  }),
]);

/** Someone who only stands and talks still has a stance to stand in, and moves, should a scene want one. */
const talker = { stance: 'karate', chain: ['oi-zuki'], heavy: 'seiken', kick: 'mae-geri', art: ['oi-zuki'], weapon: 'fists', health: 100, speed: 1, power: 1, ai: { press: 0.5, guard: 0.5, side: 0.5 } };

/** Everyone else, by the order they come into his life. */
export const CAST = Object.freeze([
  // ———————————————— the harbor
  {
    ...talker, id: 'shoei', name: 'Shoei Oshiro', title: 'His Father', hue: '#4a7ad8', talks: true,
    blurb: 'A fisherman with a navy boxer\'s nose and a boat called the Second Chance.',
    kind: 'human', sex: 'male', features: { build: 'stocky', muscle: 0.4, weight: 0.3, face: 'square', jaw: 0.6, eyeShape: 'monolid', noseShape: 'broad', age: 0.6, brows: 'natural' }, hair: 'crew', beard: 'stubble',
    outfit: ['briefs', 'tshirt', 'trousers', 'sneakers'], look: { skin: '#c8956a', iris: '#1c140e', hair: '#2a2622', shirt: '#5a6a6a', wool: '#2a3a4a', shoe: '#223542', sole: '#bba689' },
    stance: 'boxing',
  },
  {
    id: 'masa', name: 'Masaru Iha', title: 'Big Masa', hue: '#8a7a5a',
    blurb: 'Seventeen, the size of a vending machine, and Tetsu\'s idea of an argument.',
    kind: 'human', sex: 'male', features: { build: 'average', height: 0.2, muscle: 0.4, weight: 1.25, shoulders: 0.5, neck: 0.6, face: 'round', jaw: 0.3, eyeShape: 'monolid', brows: 'natural' }, hair: 'buzz', beard: null,
    outfit: ['briefs', 'tank', 'jeans', 'sneakers'], look: { skin: '#d4a07a', iris: '#1c140e', hair: '#141210', tank: '#c8c4b8', denim: '#c2cbe0', shoe: '#2a2a2a', sole: '#e8e8e8' },
    stance: 'boxing', chain: ['jab', 'cross'], heavy: 'haymaker', kick: 'front-kick', art: ['haymaker', 'haymaker'], weapon: 'fists',
    health: 78, speed: 0.82, power: 0.76, ai: { press: 0.55, guard: 0.3, side: 0.15 },
  },
  {
    id: 'tetsu17', name: 'Tetsu Agena', title: 'The Harbor Rat', hue: '#c84a3a',
    blurb: 'Runs the boys who run the docks. Has never been hit by anyone who mattered.',
    kind: 'human', sex: 'male', features: { build: 'slim', height: -0.2, muscle: 0.2, weight: -0.2, face: 'long', jaw: 0.2, cheekbones: 0.6, eyeShape: 'hooded', scars: 'lip', brows: 'natural' }, hair: 'pompadour', beard: null,
    outfit: ['briefs', 'tshirt', 'jeans', 'sneakers'], look: { skin: '#d8a882', iris: '#1c140e', hair: '#0e0b09', shirt: '#7a1a18', denim: '#c2cbe0', shoe: '#141012', sole: '#0e0c0a' },
    stance: 'boxing', chain: ['jab', 'cross', 'hook'], heavy: 'haymaker', kick: 'front-kick', art: ['jab', 'hook', 'haymaker'], weapon: 'fists',
    health: 80, speed: 0.98, power: 0.76, ai: { press: 0.6, guard: 0.35, side: 0.45 },
  },
  // ———————————————— the Kinjo dojo
  {
    id: 'haru', name: 'Haru Kinjo', title: 'Obaa', hue: '#e8e0c8',
    blurb: 'Eighty-one, four foot ten, and the last of the old Kinjo line. Teaches karate behind the fish market to anyone who keeps coming back.',
    kind: 'human', sex: 'female', features: { build: 'slim', muscle: 0.1, height: -1, weight: 0.55, age: 1, face: 'round', cheekbones: 0.5, eyeShape: 'monolid', eyeTilt: 0.2, noseBridge: -0.4, mouthShape: 'thin' }, hair: 'bob',
    outfit: ['briefs', 'bra', 'trousers', 'giTop', 'belt'], look: { skin: '#e2bc98', iris: '#2a1e16', hair: '#e2ded6', gi: '#d2d4cd', wool: '#263842', belt: '#3a3632' },
    stance: 'karate', chain: ['oi-zuki', 'gyaku-zuki'], heavy: 'seiken', kick: 'roundhouse', art: ['oi-zuki', 'gyaku-zuki', 'seiken'], weapon: 'fists',
    health: 200, speed: 1.15, power: 0.45, ai: { press: 0.35, guard: 0.95, side: 0.8 },
  },
  {
    id: 'yui16', name: 'Yui Kinjo', title: 'The Granddaughter', hue: '#d84a8a',
    blurb: 'Sixteen, a brown belt since she was twelve, and very tired of boys who think they can fight.',
    kind: 'human', sex: 'female', features: { build: 'slim', muscle: 0.35, height: -0.3, face: 'heart', cheekbones: 0.55, eyeShape: 'almond', eyeTilt: 0.15, noseBridge: -0.3, freckles: 0.2 }, hair: 'ponytail',
    outfit: ['briefs', 'bra', 'trousers', 'giTop', 'belt'], look: { skin: '#e8c4a2', iris: '#241812', hair: '#100c0a', gi: '#fbf5e7', wool: '#482c40', belt: BELT.brown },
    stance: 'karate', chain: ['oi-zuki', 'gyaku-zuki', 'shotei'], heavy: 'seiken', kick: 'roundhouse', art: ['gyaku-zuki', 'shotei', 'seiken'], weapon: 'fists',
    health: 82, speed: 1.1, power: 0.72, ai: { press: 0.55, guard: 0.65, side: 0.6 },
  },
  {
    ...talker, id: 'yui', name: 'Yui Oshiro', title: 'His Wife', hue: '#d84a8a', talks: true,
    blurb: 'Runs the dojo\'s books, the kids\' class, and Kenta.',
    kind: 'human', sex: 'female', features: { build: 'slim', muscle: 0.3, height: -0.3, face: 'heart', cheekbones: 0.55, eyeShape: 'almond', eyeTilt: 0.15, noseBridge: -0.3, age: 0.4 }, hair: 'bob',
    outfit: ['briefs', 'bra', 'sweater', 'trousers', 'sneakers'], look: { skin: '#e8c4a2', iris: '#241812', hair: '#1a1410', knit: '#90435a', wool: '#2a3a4a', shoe: '#e8e8e8', sole: '#e8e8e8' },
  },
  // ———————————————— the rival
  {
    id: 'ren17', name: 'Ren Takamine', title: 'The Golden Boy', hue: '#e8c050',
    blurb: 'Ryusei Academy\'s best: trophies since he was nine, a father on the board, and kicks that come from nowhere.',
    kind: 'human', sex: 'male', features: { build: 'athletic', height: 0.2, muscle: -0.4, weight: -0.2, face: 'oval', jaw: 0.1, cheekbones: 0.6, eyeShape: 'almond', noseBridge: 0.1, brows: 'natural' }, hair: 'curtains', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: '#eccaa8', iris: '#2a1e16', hair: '#1a1410', gi: '#273e68', wool: '#dedbc6', belt: BELT.brown },
    stance: 'taekwondo', chain: ['oi-zuki', 'gyaku-zuki'], heavy: 'spin-kick', kick: 'roundhouse', art: ['oi-zuki', 'gyaku-zuki', 'spin-kick'], weapon: 'fists',
    health: 100, speed: 1.08, power: 0.98, ai: { press: 0.65, guard: 0.5, side: 0.6 },
  },
  {
    id: 'ren19', name: 'Ren Takamine', title: 'The Champion', hue: '#e8c050',
    blurb: 'Two-time All-Okinawa champion. He has not forgotten the harbor kid.',
    kind: 'human', sex: 'male', features: { build: 'athletic', height: 0.35, muscle: -0.15, weight: -0.15, face: 'oval', jaw: 0.3, cheekbones: 0.65, eyeShape: 'almond', noseBridge: 0.1, brows: 'natural' }, hair: 'curtains', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: '#eccaa8', iris: '#2a1e16', hair: '#1a1410', gi: '#25375b', wool: '#25375b', belt: BELT.black },
    stance: 'taekwondo', chain: ['oi-zuki', 'gyaku-zuki', 'shotei'], heavy: 'spin-kick', kick: 'roundhouse', art: ['oi-zuki', 'gyaku-zuki', 'shotei', 'spin-kick'], weapon: 'fists',
    health: 98, speed: 1.06, power: 0.94, ai: { press: 0.6, guard: 0.6, side: 0.6 },
  },
  {
    ...talker, id: 'gushiken', name: 'Master Gushiken', title: 'Ryusei Academy', hue: '#b8902a', talks: true,
    blurb: 'Teaches karate the way his family sells cars: in volume, with a warranty.',
    kind: 'human', sex: 'male', features: { build: 'average', weight: 0.4, height: 0.2, age: 0.7, face: 'round', jaw: 0.3, eyeShape: 'hooded', mouthShape: 'thin', brows: 'natural' }, hair: 'slickBack', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: '#e6c4a0', iris: '#1c140e', hair: '#3a3632', gi: '#162744', wool: '#1c2537', belt: '#b8902a' },
  },
  // ———————————————— the tournament
  {
    id: 'shinji', name: 'Shinji Yonamine', title: 'The Wall', hue: '#7a8a9a',
    blurb: 'Nobody has knocked him off his feet in four years. Mostly they get tired.',
    kind: 'human', sex: 'male', features: { build: 'stocky', height: -0.2, muscle: 0.6, weight: 0.5, shoulders: 0.65, neck: 0.9, face: 'square', jaw: 0.8, eyeShape: 'monolid', noseShape: 'broad', brows: 'natural' }, hair: 'buzz', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: '#d6a882', iris: '#1c140e', hair: '#141210', gi: '#55667c', wool: '#28303e', belt: BELT.brown },
    stance: 'karate', chain: ['oi-zuki', 'gyaku-zuki'], heavy: 'seiken', kick: 'mae-geri', art: ['gyaku-zuki', 'seiken'], weapon: 'fists',
    health: 124, speed: 0.9, power: 0.96, ai: { press: 0.35, guard: 0.9, side: 0.2 },
  },
  {
    id: 'kaori', name: 'Kaori Chinen', title: 'Quickstep', hue: '#3ac8b8',
    blurb: 'Ishigaki\'s finest. Scores before the judges have finished sitting down.',
    kind: 'human', sex: 'female', features: { build: 'athletic', weight: 0.3, muscle: -0.25, height: -0.1, face: 'oval', cheekbones: 0.6, eyeShape: 'upturned', noseBridge: -0.2, freckles: 0.3 }, hair: 'pixie',
    outfit: ['briefs', 'bra', 'trousers', 'giTop', 'belt'], look: { skin: '#dcae86', iris: '#241812', hair: '#1a100a', gi: '#e9f3ed', wool: '#236560', belt: BELT.brown },
    stance: 'taekwondo', chain: ['oi-zuki', 'gyaku-zuki', 'oi-zuki'], heavy: 'palm-heel', kick: 'roundhouse', art: ['oi-zuki', 'gyaku-zuki', 'oi-zuki', 'roundhouse'], weapon: 'fists',
    health: 98, speed: 1.16, power: 1.0, ai: { press: 0.75, guard: 0.45, side: 0.8 },
  },
  // ———————————————— Tokyo
  {
    ...talker, id: 'kuroda', name: 'Mr. Kuroda', title: 'The Promoter', hue: '#6a5a8a', talks: true,
    blurb: 'Owns the club, the door, the fights in the basement, and a lot of people\'s weekends.',
    kind: 'human', sex: 'male', features: { build: 'average', weight: 0.5, age: 0.6, face: 'round', jaw: 0.3, eyeShape: 'hooded', mouthShape: 'thin', brows: 'natural' }, hair: 'slickBack', beard: 'pencil', glasses: 'aviator',
    outfit: ['briefs', 'dressShirt', 'trousers', 'dressBelt', 'blazer', 'dressShoes'], look: { skin: '#e6c4a0', iris: '#1c140e', hair: '#141210', poplin: '#3a1a3a', wool: '#16161a', beltLeather: '#141012', dressShoe: '#0e0c0c' },
  },
  {
    id: 'okabe', name: 'Daisuke Okabe', title: 'The Night Shift', hue: '#5a9a3a',
    blurb: 'Played second base for a company team until the company folded. Kept the bat.',
    kind: 'human', sex: 'male', features: { build: 'stocky', muscle: 0.5, weight: 0.4, face: 'square', jaw: 0.5, eyeShape: 'monolid', scars: 'brow', brows: 'natural' }, hair: 'flatTop', beard: 'goatee',
    outfit: ['briefs', 'hoodie', 'jeans', 'sneakers'], look: { skin: '#e0b896', iris: '#1c140e', hair: '#141210', hoodie: '#2a4a2a', denim: '#c2cbe0', shoe: '#141414', sole: '#e8e8e8' },
    stance: 'batter', chain: ['bunt', 'swing'], heavy: 'homer', kick: 'front-kick', art: ['swing', 'bunt', 'homer'], weapon: 'bat', finish: { grip: '#141414', species: 'ash', stain: '#5b3a1e' },
    health: 170, speed: 1.15, power: 1.6, ai: { press: 0.6, guard: 0.55, side: 0.3 },
  },
  {
    id: 'sakuma', name: 'Jun Sakuma', title: 'The Needle', hue: '#c83a8a',
    blurb: 'Nobody in Shinjuku has seen him take the knife out. Plenty have seen it put away.',
    kind: 'human', sex: 'male', features: { build: 'slim', muscle: 0.35, height: -0.1, face: 'long', jaw: 0.2, cheekbones: 0.7, eyeShape: 'hooded', scars: 'cheek', brows: 'natural' }, hair: 'slickBack', beard: null,
    outfit: ['briefs', 'dressShirt', 'trousers', 'dressBelt', 'dressShoes'], look: { skin: '#eac8aa', iris: '#1c140e', hair: '#0e0b09', poplin: '#16161a', wool: '#2a1a2a', beltLeather: '#141012', dressShoe: '#0e0c0c' },
    stance: 'fencing', chain: ['slash', 'thrust', 'slash'], heavy: 'lunge', kick: 'side-kick', art: ['thrust', 'slash', 'lunge'], weapon: 'knife',
    health: 165, speed: 1.16, power: 1.45, ai: { press: 0.75, guard: 0.35, side: 0.75 },
  },
  {
    id: 'saeki', name: 'Mamoru Saeki', title: 'The Cut', hue: '#a8a8c8',
    blurb: 'Kuroda\'s last word on any argument. He has never needed a second cut.',
    kind: 'human', sex: 'male', features: { build: 'athletic', weight: 0.3, muscle: -0.2, height: 0.3, face: 'long', jaw: 0.6, chin: 0.4, cheekbones: 0.7, eyeShape: 'monolid', eyeTilt: 0.25, noseBridge: -0.2, mouthShape: 'thin', brows: 'natural' }, hair: 'ponytail', beard: null,
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: '#eccaa8', iris: '#100c0a', hair: '#0a0908', gi: '#242836', wool: '#171923', belt: '#16181e' },
    stance: 'kendo', chain: ['slash', 'thrust', 'men'], heavy: 'chop', kick: 'front-kick', art: ['men', 'slash', 'whirl'], weapon: 'katana', finish: { blade: 'steel', hilt: 'iron', grip: '#16181e' },
    health: 130, speed: 1.06, power: 1.16, ai: { press: 0.6, guard: 0.65, side: 0.45 },
  },
  // ———————————————— the mountain
  {
    id: 'shiroma', name: 'Choko Shiroma', title: 'The Hermit of Yanbaru', hue: '#8ab84a',
    blurb: 'Haru Kinjo\'s sparring partner sixty years ago, and the only man she ever said could beat her. He says she let him.',
    kind: 'human', sex: 'male', features: { build: 'slim', muscle: 0.4, weight: -0.3, age: 1, height: -0.4, face: 'long', jaw: 0.1, cheekbones: 0.7, eyeShape: 'monolid', eyeTilt: 0.35, noseBridge: -0.5, noseShape: 'broad', mouthShape: 'thin', brows: 'natural' }, hair: 'balding', beard: 'long',
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: '#cc9a72', iris: '#2a1e16', hair: '#e8e4dc', gi: '#958469', wool: '#534736', belt: '#2a2622' },
    stance: 'karate', chain: ['shotei', 'oi-zuki', 'shotei'], heavy: 'knife-hand', kick: 'roundhouse', art: ['shotei', 'oi-zuki', 'gyaku-zuki', 'knife-hand'], weapon: 'fists',
    health: 155, speed: 1.12, power: 1.22, ai: { press: 0.6, guard: 0.6, side: 0.7 },
  },
  // ———————————————— the return
  {
    id: 'hokama', name: 'Ryota Hokama', title: 'The Bull', hue: '#8a3a2a',
    blurb: 'Agena Construction\'s head of site security. Mostly he secures people out of their houses.',
    kind: 'human', sex: 'male', features: { build: 'average', height: 0.7, muscle: 0.9, weight: 1, shoulders: 0.72, chest: 0.6, neck: 1, face: 'square', jaw: 0.9, eyeShape: 'monolid', noseShape: 'broad', scars: 'lip', brows: 'natural' }, hair: 'buzz', beard: 'goatee',
    outfit: ['briefs', 'tshirt', 'trousers', 'sneakers'], look: { skin: '#d0a07a', iris: '#1c140e', hair: '#141210', shirt: '#1a1a1e', wool: '#2a2a2e', shoe: '#2a2018', sole: '#0e0c0a' },
    stance: 'boxing', chain: ['jab', 'cross', 'hook'], heavy: 'haymaker', kick: 'front-kick', art: ['hook', 'haymaker', 'haymaker'], weapon: 'fists',
    health: 140, speed: 0.9, power: 1.18, ai: { press: 0.65, guard: 0.45, side: 0.25 },
  },
  {
    id: 'tetsu', name: 'Tetsu Agena', title: 'The Developer', hue: '#c84a3a',
    blurb: 'Agena Construction: towers, hotels, a marina. He bought the harbor one debt at a time.',
    kind: 'human', sex: 'male', features: { build: 'average', height: -0.2, muscle: 0.5, weight: 0.6, face: 'long', jaw: 0.5, cheekbones: 0.6, eyeShape: 'hooded', scars: 'lip', age: 0.4, brows: 'natural' }, hair: 'slickBack', beard: 'vanDyke',
    outfit: ['briefs', 'dressShirt', 'tie', 'trousers', 'dressBelt', 'dressShoes'], look: { skin: '#d8a882', iris: '#1c140e', hair: '#1a1614', poplin: '#f2eee4', tie: '#7a1a18', wool: '#1c1c22', beltLeather: '#141012', dressShoe: '#0e0c0c' },
    stance: 'boxing', chain: ['jab', 'cross', 'hook'], heavy: 'haymaker', kick: 'front-kick', art: ['jab', 'cross', 'hook', 'haymaker'], weapon: 'fists',
    health: 128, speed: 1.0, power: 1.14, ai: { press: 0.7, guard: 0.5, side: 0.45 },
  },
  // ———————————————— the open hand: the people who bring swords to his dojo
  {
    id: 'sora', name: 'Sora Tamaki', title: 'The Runaway', hue: '#3ab8e8',
    blurb: 'Sixteen, two nights off the ferry from Kagoshima, and carrying a greatsword nearly as tall as he is. Heard there was a man here who beat a swordsman with his hands.',
    kind: 'human', sex: 'male', features: { build: 'slim', height: -0.6, muscle: -0.2, weight: -0.3, shoulders: -0.3, neck: -0.4, headSize: 0.2, face: 'oval', jaw: -0.3, cheekbones: 0.3, eyeShape: 'round', brows: 'natural' }, hair: 'curly', beard: null,
    outfit: ['briefs', 'hoodie', 'jeans', 'sneakers'], look: { skin: '#e8c4a2', iris: '#2a1e16', hair: '#2a1a10', hoodie: '#c8a020', denim: '#c2cbe0', shoe: '#c83a2a', sole: '#e8e8e8' },
    stance: 'hasso', chain: ['slash', 'sweep'], heavy: 'smite', kick: 'front-kick', art: ['slash', 'sweep', 'smite'], weapon: 'greatsword', finish: { blade: 'steel', hilt: 'iron', grip: '#633b2c' },
    health: 90, speed: 0.98, power: 0.95, ai: { press: 0.8, guard: 0.3, side: 0.35 },
  },
  {
    id: 'kudo', name: 'Isamu Kudo', title: 'The Collector', hue: '#b8902a',
    blurb: 'Owns forty swords, three hotels and a Masamune he will not let anyone see. Wants the one thing he cannot buy: a win over the empty hand.',
    kind: 'human', sex: 'male', features: { build: 'average', weight: 0.3, age: 0.7, height: 0.1, face: 'round', jaw: 0.4, eyeShape: 'hooded', noseShape: 'aquiline', mouthShape: 'thin', brows: 'natural' }, hair: 'sidePart', beard: 'chevron',
    outfit: ['briefs', 'dressShirt', 'tie', 'trousers', 'dressBelt', 'blazerButtoned', 'dressShoes'], look: { skin: '#e6c4a0', iris: '#1c140e', hair: '#8a8278', poplin: '#f2eee4', tie: '#5a1418', wool: '#2a2a34', beltLeather: '#141012', dressShoe: '#0e0c0c' },
    stance: 'jodan', chain: ['men', 'slash'], heavy: 'smite', kick: 'front-kick', art: ['men', 'slash', 'smite'], weapon: 'katana', finish: { blade: 'silver', hilt: 'gold', grip: '#5a1418' },
    health: 104, speed: 0.98, power: 1.06, ai: { press: 0.55, guard: 0.6, side: 0.35 },
  },
  {
    id: 'rin', name: 'Rin Hayashida', title: 'The Iaido Champion', hue: '#d8d0e8',
    blurb: 'Five times champion of all Japan at drawing the sword. Has cut ten thousand rolls of straw, and never once a person. Came to find out why that bothers her.',
    kind: 'human', sex: 'female', features: { build: 'athletic', weight: 0.3, muscle: -0.3, height: 0.2, face: 'long', cheekbones: 0.6, eyeShape: 'monolid', eyeTilt: 0.2, noseBridge: -0.2, mouthShape: 'thin' }, hair: 'longSide',
    outfit: ['briefs', 'bra', 'trousers', 'giTop', 'belt'], look: { skin: '#eccaa8', iris: '#1c140e', hair: '#0e0b09', gi: '#faf5ea', wool: '#322849', belt: '#2a2440' },
    stance: 'iai', chain: ['sweep', 'rising', 'slash'], heavy: 'chop', kick: 'front-kick', art: ['rising', 'sweep', 'men'], weapon: 'katana', finish: { blade: 'steel', hilt: 'pewter', grip: '#2a2440' },
    health: 112, speed: 1.16, power: 1.2, ai: { press: 0.6, guard: 0.65, side: 0.7 },
  },
  {
    id: 'saeki-old', name: 'Mamoru Saeki', title: 'The Last Cut', hue: '#a8a8c8',
    blurb: 'Thirty years in Fuchu prison. He kept the sword oiled the whole time, in his head.',
    kind: 'human', sex: 'male', features: { build: 'athletic', weight: 0.3, muscle: -0.3, height: 0.25, age: 0.9, face: 'long', jaw: 0.5, chin: 0.4, cheekbones: 0.75, eyeShape: 'monolid', eyeTilt: 0.25, noseBridge: -0.2, mouthShape: 'thin', brows: 'natural' }, hair: 'ponytail', beard: 'long',
    outfit: ['briefs', 'trousers', 'giTop', 'belt'], look: { skin: '#e4c2a2', iris: '#100c0a', hair: '#c8c4bc', gi: '#c5c1b3', wool: '#222530', belt: '#16181e' },
    stance: 'iai', chain: ['sweep', 'slash', 'men'], heavy: 'chop', kick: 'front-kick', art: ['slash', 'rising', 'men', 'whirl'], weapon: 'katana', finish: { blade: 'steel', hilt: 'iron', grip: '#16181e' },
    health: 215, speed: 1.12, power: 1.55, ai: { press: 0.6, guard: 0.75, side: 0.55 },
  },
]);

export const PEOPLE = Object.freeze([...KENTA, ...CAST]);
const byId = new Map(PEOPLE.map((p) => [p.id, p]));
export const personById = (id) => byId.get(id) ?? KENTA[0];
export const hasPerson = (id) => byId.has(id);

/** Kenta at the stage named `id` (or the first). */
export const kentaById = (id) => KENTA.find((k) => k.id === id) ?? KENTA[0];

/** Builds person `c`'s body: the engine's human, dressed, shaped and groomed. */
export function buildBody(GFX, c, { detail = 1 } = {}) {
  const gi = c.outfit.includes('giTop');
  const outfit = gi ? c.outfit.filter(n => n !== 'belt').map(n => n === 'trousers' ? 'giPants' : n) : c.outfit;
  const body = createHuman(GFX, {
    sex: c.sex, detail, features: c.features, outfit, look: c.look,
    hair: c.hair ?? null, beard: c.sex === 'male' ? c.beard ?? null : undefined, glasses: c.glasses ?? null,
  });
  portrait(GFX, body, c);
  return gi ? dressGi(GFX, body, c) : dressCasual(GFX, body, c, fabric(GFX));
}

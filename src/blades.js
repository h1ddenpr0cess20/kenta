/**
 * What people bring to a fight. Kenta brings nothing: his hands (`fists`), which strike with the
 * forearms (fighter.js). The rest are the engine's weapons, as the people he fights carry them:
 * a knife, a bat, a katana, a greatsword.
 *
 * Each: `power` scales damage, `speed` how fast its swings come round, `guard` how well it blocks
 * (it takes less of the guard meter), `edge` how fast it fills the Ki meter, `reach` how far its
 * moves land against a sword's, and `head` (it strikes with what is on the end of it, not along its
 * length: how far down from the top it hits with).
 */
import * as W from 'madness-engine/weapons';

export const WEAPONS = Object.freeze([
  { id: 'fists', name: 'Empty Hand', fists: true, power: 1, speed: 1.12, guard: 0.85, edge: 1.35, blurb: 'Karate: the empty hand.' },
  { id: 'knife', name: 'Knife', make: W.createDagger, reach: 0.7, power: 1.25, speed: 1.2, guard: 0.8, edge: 1.3, defaults: { blade: 'steel', hilt: 'steel', grip: '#141414' }, blurb: 'Short, quick, and always out first.' },
  { id: 'bat', name: 'Baseball Bat', make: (GFX, o) => W.createBaseballBat(GFX, { species: o.species, finish: o.woodFinish, stain: o.stain, gripColor: o.gripColor, wear: o.wear }), head: 0.3, reach: 1, power: 1.25, speed: 0.96, guard: 1.1, edge: 1.1, defaults: { blade: 'steel', hilt: 'steel', grip: '#141414' }, blurb: 'Bought for a ball. Swung at people.' },
  { id: 'katana', name: 'Katana', make: W.createKatana, power: 1.24, speed: 1.1, guard: 0.9, edge: 1.3, defaults: { blade: 'steel', hilt: 'brass', grip: '#141414' }, blurb: 'Folded steel and a temper line like a wave.' },
  { id: 'greatsword', name: 'Greatsword', make: W.createRegularGreatsword, power: 1.4, speed: 0.86, guard: 1.2, edge: 1.0, defaults: { blade: 'steel', hilt: 'iron', grip: '#633b2c' }, blurb: 'Taken from a pawnshop wall in Kagoshima. Too long for him, and he knows it.' },
]);

export const weaponById = (id) => WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];

/**
 * Builds weapon `id` in a finish `{ blade, hilt, grip }` (any part left out is the weapon's own).
 * Returns the engine weapon, with `stats` (the WEAPONS entry) and `strike` (where along it the
 * striking edge runs, from just above the guard to the point, in its own y). Bare hands are an
 * empty group with `fists`.
 */
export function buildWeapon(GFX, id, finish = {}) {
  const def = weaponById(id);
  if (def.fists) return { group: new GFX.Group(), stats: def, fists: true, strike: null };
  const f = { ...def.defaults, ...finish };
  // (Whatever else the finish names, a bat's wood, goes to the weapon as it is.)
  const { blade: _blade, hilt: _hilt, grip: _grip, ...rest } = f;
  const options = { ...rest, bladeMetal: f.blade, hiltMetal: f.hilt };
  if (f.grip) options.gripColor = f.grip;
  const weapon = def.make(GFX, options);
  const box = new GFX.Box3().setFromObject(weapon.group);
  weapon.stats = def;
  // (A curved blade's point is off its axis: `bladeTip`, where the weapon says so, is where its strike ends.)
  weapon.strike = { base: def.head ? box.max.y - def.head : weapon.gripBounds.top + 0.05, tip: box.max.y - 0.01, tipX: weapon.bladeTip?.[0] ?? 0 };
  return weapon;
}

/**
 * Frees the vertex buffers of `object` (a fighter's own meshes: skinned on the CPU, so never shared).
 * Textures and materials are left alone: the engine shares and caches many of them.
 */
export function disposeGeometry(object) {
  object?.traverse?.((o) => o.geometry?.dispose?.());
}

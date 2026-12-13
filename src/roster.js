/**
 * The bodies, built once and kept. A character's first body takes the engine a while to make (its
 * clothes are fitted to it, its hair grown), so each is built when first wanted and then handed
 * out again; two of the same (a mirror match) are two bodies. A fighter is made fresh for every
 * match round a kept body, with the weapon it fights with.
 */
import { buildBody } from './cast.js';
import { buildWeapon, disposeGeometry } from './blades.js';
import { createFighter } from './fighter.js';

export function createRoster(GFX, { detail = 0.7 } = {}) {
  /** Bodies by character id: each { body, busy }. */
  const kept = new Map();
  /** Blades by blade and finish: each { weapon, busy }. A blade takes a moment to make, and the select screen shows the same few over and over. */
  const blades = new Map();
  function takeBlade(id, finish) {
    const key = `${id}:${JSON.stringify(finish ?? {})}`;
    const list = blades.get(key) ?? [];
    blades.set(key, list);
    let k = list.find((x) => !x.busy);
    if (!k) { k = { weapon: buildWeapon(GFX, id, finish), busy: false }; list.push(k); }
    k.busy = true;
    return k.weapon;
  }
  const roster = {
    detail,
    /** Whether a body for `def` has been built (free or not). */
    built(def) { return (kept.get(def.id) ?? []).length > 0; },
    /** Whether a body for `def` is ready without building. */
    has(def) { return (kept.get(def.id) ?? []).some((k) => !k.busy); },
    /** A body for `def`, built if none is free. */
    take(def) {
      const list = kept.get(def.id) ?? [];
      kept.set(def.id, list);
      let k = list.find((x) => !x.busy);
      if (!k) { k = { body: buildBody(GFX, def, { detail: roster.detail }), busy: false }; list.push(k); }
      k.busy = true;
      return k.body;
    },
    /** Gives `body` back. */
    give(body) {
      for (const list of kept.values()) for (const k of list) if (k.body === body) k.busy = false;
      body.group.parent?.remove(body.group);
    },
    /** Builds `def`'s first body now if there isn't one (to warm up before it is wanted). */
    warm(def) {
      if ((kept.get(def.id) ?? []).length) return false;
      roster.give(roster.take(def));
      return true;
    },
    /** A fighter: `def`'s body, holding their own weapon (or `weapon` in `finish`, if given). */
    fighter(def, weapon = def.weapon ?? 'fists', finish = def.finish) {
      const body = roster.take(def);
      weapon = takeBlade(weapon, finish);
      return createFighter(GFX, def, body, weapon);
    },
    /** Done with fighter `f`: its body and blade back on the shelf. */
    release(f) {
      if (!f) return;
      f.root.parent?.remove(f.root);
      roster.give(f.body);
      // Out of the hand (both hands, a pair), so the body lets go of it before another holds it.
      if (f.body.release) { f.body.release('R'); if (f.weapon.offhand) f.body.release('L'); } else f.weapon.group.parent?.remove(f.weapon.group);
      for (const list of blades.values()) for (const k of list) if (k.weapon === f.weapon) k.busy = false;
    },
    /** Drops every body (a change of detail). */
    clear() {
      for (const list of kept.values()) for (const k of list) disposeGeometry(k.body.group);
      kept.clear();
      for (const list of blades.values()) for (const k of list) if (!k.busy) { disposeGeometry(k.weapon.group); if (k.weapon.offhand) disposeGeometry(k.weapon.offhand.group); }
      for (const [key, list] of blades) { const busy = list.filter((k) => k.busy); if (busy.length) blades.set(key, busy); else blades.delete(key); }
    },
  };
  return roster;
}

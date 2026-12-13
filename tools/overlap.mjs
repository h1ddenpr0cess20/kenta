// Finds everyone standing or walking inside someone else or inside something solid: in every scene of the
// story (marks, walks on and off, those standing back to watch a fight), in every fight ring, and in town.
//   node tools/overlap.mjs
import { CHAPTERS } from '../src/story.js';
import { PLACES, TOWN } from '../src/places.js';
import { MARKS } from '../src/director.js';
import { clear, land } from '../src/island.js';
import { activities, crossing, letters, memories, walkerAt } from '../src/journey.js';
import { solids } from './solids.mjs';
import { route, spot } from '../src/paths.js';

/** How close two people may stand (their bodies' radius each, about). */
export const APART = 0.5;
export const BODY = 0.22;

export function audit({ log = console.log } = {}) {
  const grids = new Map();
  const gridOf = (id) => {
    if (!grids.has(id)) grids.set(id, id === 'town' ? solids(TOWN, { skip: (o) => /Night boats/.test(o.name ?? '') || /Night boats/.test(o.parent?.name ?? '') }) : solids(PLACES.find((p) => p.id === id)));
    return grids.get(id);
  };
  const defOf = (id) => PLACES.find((p) => p.id === id);
  const problems = [];
  const report = (s) => { problems.push(s); log(s); };

  // Fight rings: a fighter is kept within `ring` of the middle; nothing solid may stand in it.
  for (const def of PLACES) {
    const g = gridOf(def.id);
    let bad = 0, first = null, dry = 0, wet = null;
    for (let r = 0; r <= def.ring; r += 0.1) for (let a = 0; a < Math.PI * 2; a += 0.05 / Math.max(r, 0.05)) {
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (g.hit(x, z, BODY)) { bad++; first ??= [x.toFixed(2), z.toFixed(2)]; }
      if (!g.onFloor(x, z)) { dry++; wet ??= [x.toFixed(2), z.toFixed(2)]; }
    }
    if (bad) report(`ring ${def.id}: ${bad} points of the ring (r ${def.ring}) inside something, e.g. at ${first}`);
    if (dry) report(`ring ${def.id}: ${dry} points of the ring (r ${def.ring}) with no floor under them, e.g. at ${wet}`);
  }

  // The story: everyone's place through every scene, and the ways they walk, as the director puts and walks them
  // (paths.js: the nearest free spot to a mark, and a way round what is solid and who stands still).
  for (const ch of CHAPTERS) {
    const visit = (beats, at) => {
      for (const b of beats) {
        const where = () => `${ch.id}/${at.place}`;
        const markOf = (spec) => (Array.isArray(spec) ? spec : defOf(at.place)?.marks?.[spec] ?? MARKS[spec] ?? MARKS.center);
        const others = (role) => Object.entries(at.pos).filter(([r, p]) => r !== role && p).map(([, p]) => p);
        const free = (role, p) => spot(at.place, p[0], p[1], others(role));
        const check = (role, [x, z], what, moving = []) => {
          const g = gridOf(at.place);
          const thing = Math.hypot(x, z) < 12 && g.hit(x, z, BODY);
          if (thing) report(`${where()}: ${role} ${what} at ${x.toFixed(2)},${z.toFixed(2)} is inside something [${thing}]`);
          if (Math.hypot(x, z) < 12 && !g.onFloor(x, z)) report(`${where()}: ${role} ${what} at ${x.toFixed(2)},${z.toFixed(2)} has no floor under him (water, or off an edge)`);
          for (const [other, p] of Object.entries(at.pos)) {
            if (other === role || !p || moving.includes(other)) continue;
            if (Math.hypot(p[0] - x, p[1] - z) < APART) report(`${where()}: ${role} ${what} at ${x.toFixed(2)},${z.toFixed(2)} is inside ${other} (${p.map((v) => v.toFixed(2))})`);
          }
        };
        const walk = (role, spec, what, moving) => {
          const from = at.pos[role], to = free(role, markOf(spec));
          if (!from) { at.pos[role] = to; return; }
          const still = Object.entries(at.pos).filter(([r, p]) => r !== role && p && !moving.includes(r)).map(([, p]) => p);
          let a = from;
          const seen = new Set();
          for (const q of route(at.place, from, to, still)) {
            const d = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.max(1, Math.ceil(d / 0.1));
            for (let i = 1; i <= n; i++) {
              const p = [a[0] + ((q[0] - a[0]) * i) / n, a[1] + ((q[1] - a[1]) * i) / n];
              // (Walking out of the wings or the stands is not walking into anything: only on the floor.)
              const before = problems.length;
              check(role, p, what, moving);
              for (const s of problems.splice(before)) { const k = s.replace(/ at [-\d.,]+/, ''); if (!seen.has(k)) { seen.add(k); problems.push(s); } }
            }
            a = q;
          }
          at.pos[role] = to;
        };
        if (b.scene) {
          at.place = b.scene; at.pos = {};
          for (const role of Object.keys(b.cast ?? {})) {
            const spec = b.at?.[role] ?? 'center';
            const o = typeof spec === 'object' && !Array.isArray(spec) ? spec : { mark: spec };
            const p = free(role, o.at ?? markOf(o.mark ?? 'center'));
            check(role, p, `standing (${JSON.stringify(o.mark ?? o.at)})`);
            at.pos[role] = p;
          }
          continue;
        }
        if (b.cast && !b.scene) for (const role of Object.keys(b.cast)) {
          const spec = b.at?.[role] ?? 'center';
          const o = typeof spec === 'object' && !Array.isArray(spec) ? spec : { mark: spec };
          at.pos[role] = free(role, o.at ?? markOf(o.mark ?? 'center'));
        }
        if (b.enter || b.walk) {
          const moving = [...Object.keys(b.enter ?? {}), ...Object.keys(b.walk ?? {})];
          for (const [role, [from]] of Object.entries(b.enter ?? {})) { delete at.pos[role]; at.pos[role] = free(role, markOf(from)); }
          for (const [role, [, to]] of Object.entries(b.enter ?? {})) walk(role, to, `walking on to ${to}`, moving);
          for (const [role, spec] of Object.entries(b.walk ?? {})) walk(role, spec, `walking to ${JSON.stringify(spec)}`, moving);
        }
        if (b.leave) {
          const roles = [].concat(b.leave);
          for (const role of roles) {
            const p = at.pos[role];
            if (!p) continue;
            walk(role, b.to ?? (p[0] < 0 ? 'enter-left' : 'enter-right'), 'leaving', roles);
          }
          for (const role of roles) delete at.pos[role];
        }
        if (b.fight) {
          // Those not fighting stand back at the ring's edge, facing in.
          const ring = defOf(b.fight.place ?? at.place)?.ring ?? 4.5;
          const fighters = [b.fight.you ?? 'kenta', b.fight.foe];
          const saved = at.pos;
          at.pos = {};
          for (const [role, p] of Object.entries(saved)) {
            if (fighters.includes(role)) continue;
            let ang = Math.atan2(p[0], p[1]);
            if (Math.hypot(p[0], p[1]) < 0.3) ang = Math.PI;
            const q = free(role, [Math.sin(ang) * (ring + 1.3), Math.cos(ang) * (ring + 1.3)]);
            check(role, q, 'watching the fight');
            at.pos[role] = q;
          }
          at.pos = saved;
          for (const k of ['win', 'lose']) if (b.fight[k]) visit(b.fight[k], { ...at, pos: { ...at.pos } });
        }
        for (const k of ['then', 'else']) if (b[k]) visit(b[k], { ...at, pos: { ...at.pos } });
        if (b.choice) for (const o of b.choice) if (o.then) visit(o.then, { ...at, pos: { ...at.pos } });
      }
    };
    visit(ch.beats, { place: ch.place, pos: {} });
  }

  // Town: wherever Kenta may walk (`clear`), nothing solid.
  const g = gridOf('town');
  const spots = new Map();
  for (const [l, n, r, s] of land) for (let x = l; x <= r; x += 0.25) for (let z = n; z <= s; z += 0.25) {
    if (clear(x, z) && !g.onFloor(x, z)) { const k = `${Math.round(x / 2) * 2},${Math.round(z / 2) * 2} [no floor]`; spots.set(k, (spots.get(k) ?? 0) + 1); }
    const thing = clear(x, z) && g.hit(x, z, BODY);
    if (!thing) continue;
    const k = `${Math.round(x / 2) * 2},${Math.round(z / 2) * 2} [${thing}]`;
    spots.set(k, (spots.get(k) ?? 0) + 1);
  }
  for (const [k, n] of spots) report(`town: Kenta can walk into something (or off the ground) near ${k} (${n} spots)`);
  // Every villager where they stand, at every stage of the journey: not in a thing, not in each other.
  for (let age = 0; age <= memories.length; age++) for (let c = 0; c <= crossing.length; c++) for (let mail = 0; mail <= letters.length * 2; mail++) {
    const tasks = activities({ age, crossing: c, mail, training: 0, rivals: 0, ending: '' }).filter((t) => t.person);
    for (const t of tasks) {
      const thing = g.hit(t.x, t.z, BODY);
      if (thing) report(`town: ${t.person} (${t.kind} at ${t.site}) stands inside something [${thing}]`);
      if (!g.onFloor(t.x, t.z)) report(`town: ${t.person} (${t.kind} at ${t.site}) stands with no floor under him at ${t.x},${t.z}`);
      for (const u of tasks) if (u !== t && Math.hypot(u.x - t.x, u.z - t.z) < APART) report(`town: ${t.person} stands inside ${u.person} at ${t.site}`);
    }
    // The dockhand's round on the quay, and the villagers he passes.
    for (let x = -26.4; x <= 6; x += 0.1) {
      const thing = g.hit(x, 28, BODY);
      if (thing) report(`town: the dockhand (${walkerAt(Math.min(age, 7))}) walks into something at ${x.toFixed(1)},28 [${thing}]`);
      if (!g.onFloor(x, 28)) report(`town: the dockhand walks off the quay at ${x.toFixed(1)},28`);
      for (const t of tasks) if (Math.hypot(t.x - x, t.z - 28) < APART) report(`town: the dockhand walks through ${t.person} at ${t.site}`);
    }
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const p = audit({ log: () => {} });
  const seen = new Set();
  for (const s of p) if (!seen.has(s)) { seen.add(s); console.log(s); }
  console.log(`${seen.size} problems`);
}

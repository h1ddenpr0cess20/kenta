(() => {
  const K = globalThis.kenta;
  const S = globalThis.S = { actors: [], t: 0, camFn: null, events: [] };
  const def = (who) => (/^k\d|^oshiro/.test(who) ? K.kentaById(who) : K.personById(who));
  S.reset = () => {
    for (const f of S.actors) { K.stage.scene.remove(f.root); K.roster.release(f); }
    S.actors = []; S.t = 0; S.camFn = null; S.events = [];
    K.game.home({ music: false }); K.preview.clear(); K.game.open(null);
    globalThis.__p1 = null;
  };
  S.place = (id) => K.usePlace(id);
  S.add = (who, x, z, yaw, act = 'stance') => {
    const f = K.bodyFor(def(who)); f.reset(false); f.place(x, z, yaw); f.perform(K.actOf(act)); f.since = 0;
    K.stage.scene.add(f.root); S.actors.push(f); return S.actors.length - 1;
  };
  S.at = (t, i, act) => S.events.push({ t, i, act });
  S.cam = (fn) => { S.camFn = fn; };
  globalThis.__shot = (dt) => {
    if (K.fight) { if (S.camFn) apply(S.camFn(S.t += dt)); return; }
    S.t += dt;
    for (const e of S.events) if (!e.done && S.t >= e.t) { e.done = true; const f = S.actors[e.i]; f.perform(K.actOf(e.act)); f.since = 0; }
    for (const f of S.actors) {
      if (f.acting?.dur && f.since > f.acting.dur && f.acting.clip === 'attack') { f.perform(K.actOf('stance')); f.since = 0; }
      f.since += dt; f.pose(dt);
    }
    if (S.camFn) apply(S.camFn(S.t));
  };
  function apply(c) {
    const v = K.stage.view;
    v.aim.yaw = c.yaw; v.aim.pitch = c.pitch; v.aim.zoom = c.zoom;
    v.step(0, true);
    K.stage.target.set(c.x ?? 0, c.y ?? 1, c.z ?? 0);
  }
  S.fight = (you, foe, place, extra = {}) => {
    const level = { react: 0.2, aggression: 1.05, guard: 0.9, parry: 0.2, hurt: 1 };
    let brain = null;
    globalThis.__p1 = (dt, opp) => { if (!brain) brain = K.createBrain(K.fight.fighters[0], level); return brain(dt, opp); };
    const cfg = { mode: 'free', you: def(you), foe: def(foe), place, rounds: 1, time: 0, finish: true, intro: 'rei', names: ['', ''], power: 1.6, ...extra };
    cfg.done = () => {};
    return K.startFight(cfg);
  };
})();

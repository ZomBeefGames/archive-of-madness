// Ashen Sphere: more weapons and upgrades (owner, 15 Dec 2026: "make it more fun more weapons and upgrades"). Two squad
// weapons made from what beasts leave behind (crab claws, an acid spitter); a mod for every weapon at the Workshop; ships
// that carry weapons (each good against someone) and refits; veterans; salvage; shield domes on your planets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, readyToCrack, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
function base() { const b = boot(); readyBase(b.dev); const S = b.dev.S(); S.res = { scrap: 900, water: 400, food: 400 }; return { ...b, S, T: b.dev.home() }; }
// a running workshop below
function workshop(dev, S) { for (const [k, room] of [['1,3', 'shop'], ['1,5', 'gen'], ['1,6', 'gen']]) { S.ug[k] = { d: 1, room }; S.order.push('u:' + k); }
  S.pop = Math.max(S.pop, 16); dev.run(0.01); assert.ok([...dev.E().on].some(id => id === 'u:1,3'), 'the workshop runs'); dev.setView('below'); dev.selU('1,3'); }
// a squad out on your own land, in front of a threat
function atThreat(dev, S, T, key) {
  const i = [...S.owned].find(j => T[j].b !== 'sea'); dev.setView('surface'); dev.sel(i); dev.act('walk');
  if (key) dev.place.enter(key);
  const M = dev.map(), ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length);
  const ix = M.pois.findIndex((p, j) => p.type === 'threat' && !ms.got.includes(j)); assert.ok(ix >= 0, 'a threat to face');
  ms.got = ms.got.filter(j => j !== ix); let c = null;
  for (let n = 0; n < 12; n++) { dev.path(M.pois[ix].k); c = dev.walk(); if (c && c.kind === 'threat') break; if (c) { dev.act(c.kind === 'event' ? 'ev:close' : c.kind === 'tp' ? 'tp:back' : 'ok'); if (dev.card()) dev.act('back'); } }
  assert.ok(c && c.kind === 'threat', 'face to face');
  return M.pois[ix];
}
// a ship put straight into the fleet, its crew and anyone aboard taken from the colony
function addShip(dev, t, crew, cargo = 0) {
  const S = dev.S(), f = dev.fleet.of(), P = S.people.splice(0, crew + cargo); S.pop = S.people.length;
  const s = { id: f.next++, t, crew: P.slice(0, crew), cargo: P.slice(crew), at: 'dock' }; f.ships.push(s); dev.fleet.of(); return s;
}
const more = (S, n) => { for (let k = 0; k < n; k++) S.pop++; };

test('two more squad weapons, made from what beasts leave behind: crab claws (chitin) and an acid spitter (mutagel)', () => {
  const { dev, S, T, A } = base(); workshop(dev, S);
  S.mats = {}; dev.act('fold:gear:0'); let h = text(dev.panel()); assert.match(h, /Crab Claws Fight with claws: one clean pinch pops it · 40 scrap \+ 6 chitin/);
  assert.match(h, /Acid Spitter Fight by spitting acid: globs that arc, drop and splash · 40 scrap \+ 5 mutagel \+ 2 hide/);
  dev.act('gear:claws'); assert.ok(!S.gear.claws, 'nothing without the chitin');
  S.mats = { chitin: 6, gel: 5, hide: 2 }; const sc = S.res.scrap;
  dev.act('gear:claws'); dev.act('gear:spitter'); assert.ok(S.gear.claws && S.gear.spitter); assert.equal(S.res.scrap, sc - 80);
  same(S.mats, { chitin: 0, gel: 0, hide: 0 }, 'paid in what the beasts left'); assert.match(S.log[0], /Crafted acid spitter\. Pick it with Weapon in a threat's Details/);
  // every creature has odds worked out for both (the measured table, or its kind's average)
  const Fi = dev.fight;
  for (const k of Object.keys(Fi.FOES)) for (const w of ['claw', 'spit']) { const c = Fi.foeCal({ ...Fi.FOES[k], key: k }, w); assert.ok(Number.isFinite(c) && Math.abs(c) < 2.5, k + ' ' + w + ' ' + c); }
  assert.equal(Fi.foeCal({ ...Fi.FOES.slagback, key: 'slagback' }, 'gun'), ['crawlers', 'hunter', 'crab'].reduce((a, k) => a + Fi.FOE_CAL[k].gun, 0) / 3, 'the old weapons keep their odds');
  // nobody grows claws or acid glands: raiders and the Warden put up their fists against them
  assert.equal(Fi.foeWk({ ...Fi.FOES.raiders, key: 'raiders' }, 'claw'), 'box'); assert.equal(Fi.foeWk({ ...Fi.FOES.warden, key: 'warden' }, 'spit'), 'box');
  assert.equal(Fi.foeWk({ ...Fi.FOES.raiders, key: 'raiders' }, 'gun'), 'gun'); assert.equal(Fi.foeWk({ ...Fi.FOES.crab, key: 'crab' }, 'spit'), 'claw');
  // fight with the claws: worn on the hands, so the puppets stand as close as for fists
  atThreat(dev, S, T, 'police'); while (S.fw !== 'claw') dev.act('fw');
  assert.match(text(dev.panel()), /You work the stick · crab claws/); dev.act('win:threat'); assert.match(text(dev.win.html()), /Weapon: Crab Claws Tap to switch/, 'the switch is in the threat\'s window'); dev.act('win:close');
  dev.act('play'); let F = Fi.state(); assert.equal(F.g.f[0].wk, 'claw'); assert.equal(F.g.W.D, Fi.PUP.WPN.box.D);
  for (let k = 0; k < 240; k++) Fi.tick(1 / 60); assert.ok(F.g.t > 1, 'it runs'); dev.act('fquit'); assert.equal(Fi.state(), null);
  // and the spitter: played, then settled as a quick fight (a squad that gave up comes home hurt: patch them up first)
  S.wounded = 0; atThreat(dev, S, T, 'police'); dev.act('fw'); assert.equal(S.fw, 'spit');
  dev.act('play'); F = Fi.state(); assert.equal(F.g.f[0].wk, 'spit'); for (let k = 0; k < 240; k++) Fi.tick(1 / 60); dev.act('fquit');
  S.wounded = 0; atThreat(dev, S, T, 'police'); dev.act('fight'); assert.equal(Fi.state(), null); assert.match(S.log.slice(0, 3).join(' '), /popped|Popped/);
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('weapon mods: one for each weapon, made at the Workshop; a step stronger with that weapon, and its trick all through every round', () => {
  const { dev, S, T, A } = base(); workshop(dev, S); S.gear.tackgun = 1; S.fw = 'gun'; dev.run(0.01);
  let h = text(dev.panel()); assert.match(h, /Weapon mods 0 of \d+ fitted/, 'folded under a summary'); dev.act('fold:wmod:0'); h = text(dev.panel()); assert.match(h, /Hair Trigger Tack Gun: hold to keep firing, and it reels back fast · 50 scrap \+ 3 circuits \+ 2 copper · Not enough/);
  assert.match(h, /Loaded Gloves Fists: every punch counts twice/); assert.doesNotMatch(h, /Double Nock/, 'no bow yet, no bow mod');
  const p0 = dev.mats.squadP().P; dev.act('wm:gun'); assert.ok(!(S.wmod && S.wmod.gun), 'not without the circuits');
  S.mats = { wire: 3, copper: 2, bone: 3, hide: 2 }; dev.act('wm:gun'); assert.equal(S.wmod.gun, 1); same(S.mats, { wire: 0, copper: 0, bone: 3, hide: 2 });
  assert.match(S.log[0], /Fitted hair trigger to the tack gun/); assert.match(text(dev.panel()), /✓ Hair Trigger Tack Gun: .* · fitted/);
  assert.equal(dev.mats.squadP().P, p0 + 1, 'a step stronger with the tack gun'); S.fw = 'box'; assert.equal(dev.mats.squadP().P, p0, 'not with fists');
  dev.act('wm:box'); assert.equal(S.wmod.box, 1); assert.equal(dev.mats.squadP().P, p0 + 1); S.fw = 'gun';
  dev.act('wm:bow'); assert.ok(!S.wmod.bow, 'no mod for a weapon you have not made');
  // the trick comes into the fight, and the card says so
  atThreat(dev, S, T, 'police'); dev.act('win:threat'); h = text(dev.win.html()); assert.match(h, /You bring .*Hair Trigger \(always on\)/); assert.match(h, /Weapon: Tack Gun Hair Trigger fitted · Tap to switch/); dev.act('win:close');
  dev.act('play'); const F = dev.fight.state(); assert.ok(F.g.f[0].ab.includes('hair'));
  for (let k = 0; k < 300; k++) dev.fight.tick(1 / 60); assert.ok(F.g.f[0].pu.auto > 50, 'on all through the round'); dev.act('fquit');
  // the mods are kept with the world, and the ark and a jump ship carry them (like the gear)
  const back = dev.deser(JSON.parse(JSON.stringify(dev.ser()))); same(back.wmod, { box: 1, gun: 1 });
  same(dev.deser({ ...JSON.parse(JSON.stringify(dev.ser())), wmod: { gun: 1, nope: 1, bow: 0 } }).wmod, { gun: 1 }, 'only real ones');
  // the Guide
  dev.uix.setTab('guide'); dev.act('help:arms'); h = text(dev.panel()); assert.match(h, /Squad weapons are made at a running Workshop/);
  assert.match(h, /tack gun, hair trigger \(hold to keep firing, and it reels back fast\)/); assert.match(h, /The crab's shell turns acid that falls on it/);
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('ships carry weapons and refits: fitted at the yard, a slot or two each, and the Builder Lance needs the resonance lances', () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet; more(S, 30); dev.run(0.01); rich(S); S.mats.gel = 20; S.mats.chitin = 20;
  const g = addShip(dev, 'gun', 2), fr = addShip(dev, 'frig', 4), co = addShip(dev, 'colony', 2, 4);
  assert.equal(g.w, 'cannon'); same(g.mods, []); assert.equal(g.v, 0); assert.equal(co.w, '', 'a colony ship carries no weapon');
  assert.match(F.sw(g.id, 'lance'), /Needs the Builder resonance lances/);
  const m0 = { ...S.mats }, sc = S.res.scrap; dev.act('fx:sw:' + g.id + ':harpoon'); assert.equal(g.w, 'harpoon');
  assert.equal(S.mats.iron, m0.iron - 6); assert.equal(S.mats.wire, m0.wire - 2); assert.equal(S.res.scrap, sc - 60); assert.match(S.log[0], /refitted with harpoons: reel in fast pirate skiffs, good against pirates/);
  // the Fleet tab: a Refit button on each warship, and the refit panel under it
  dev.uix.setTab('fleet'); let h = text(dev.panel()); assert.match(h, /Ember · gunship Refit Break up At the yard · crew 2 · strength 2 · Harpoons/);
  dev.act('fx:refit:' + g.id); h = text(dev.panel()); assert.match(h, /Weapons · Harpoons fitted/); assert.match(h, /Refits · 0 of 1/);
  assert.match(h, /Acid Torpedoes Good against the Republic · eat through the Republic's deflectors · 60 scrap \+ 6 mutagel \+ 2 copper/);
  assert.doesNotMatch(h, /Builder Lance/, 'not offered before the tech');
  // refits: one on a gunship, two on a frigate; each comes off again (for nothing back)
  const s0 = F.str(); dev.act('fx:sm:' + g.id + ':targeting'); same(g.mods, ['targeting']); assert.equal(F.str(), s0 + 1, '+1 strength');
  assert.equal(F.sm(g.id, 'plating'), 'No room: take a refit off first'); dev.act('fx:smx:' + g.id + ':targeting'); same(g.mods, []);
  dev.act('fx:sm:' + g.id + ':deflector'); dev.act('fx:sm:' + fr.id + ':plating'); dev.act('fx:sm:' + fr.id + ':hooks'); same(fr.mods, ['plating', 'hooks']);
  same(F.abs([g.id, fr.id], 'harpoon'), ['deflect', 'plate', 'hooks'], 'each refit once'); assert.equal(dev.ach.n('refit'), 4); assert.equal(dev.ach.n('shipw'), 1);
  // the weapon each fight uses: the best against them, or the one you pick
  assert.equal(F.pick([g.id, fr.id], 'pirates'), 'harpoon'); assert.equal(F.pick([g.id, fr.id], 'republic'), 'harpoon', 'nothing better: the first');
  assert.equal(F.pick([fr.id], 'pirates'), 'cannon'); assert.equal(F.pick([g.id, fr.id], 'pirates', 'cannon'), 'cannon');
  // only at the yard
  F.of().mis.push({ id: 99, k: 'attack', to: 'mire', ships: [g.id], t: 0, total: 30, phase: 'out' }); g.at = 'm99';
  assert.equal(F.sw(g.id, 'saw'), 'Only at the yard'); assert.equal(F.sm(g.id, 'hooks'), 'Only at the yard'); F.of().mis.length = 0; g.at = 'dock';
  // the Builder Lance: straight through shields, good against everyone
  S.unl.b_lance = 1; dev.act('fx:sw:' + fr.id + ':lance'); assert.equal(fr.w, 'lance'); same(F.abs([fr.id], 'lance'), ['blance', 'plate', 'hooks']);
  for (const k of ['republic', 'pirates', 'locals']) assert.equal(F.pick([g.id, fr.id], k), 'lance');
  // ranks: a quarter stronger at each
  fr.v = 3; assert.equal(F.shipRank(fr), 2); assert.equal(F.shipStr(fr), 5 * 1.5); fr.v = 6; assert.equal(F.shipStr(fr), 5 * 1.75);
  dev.uix.setTab('fleet'); assert.match(text(dev.panel()), /\w+ · frigate ★★★ .* · Builder Lance \+ Armour Plating, Magnet Hooks · ace, 6 battles won/);
  // saved with the fleet; nonsense is dropped
  const save = JSON.parse(JSON.stringify(dev.ser())); save.fl.ships[0].w = 'laser'; save.fl.ships[0].mods = ['deflector', 'deflector', 'warp'];
  const back = dev.deser(save); dev.S().fl = back.fl; const b0 = F.of().ships[0]; assert.equal(b0.w, 'cannon'); same(b0.mods, ['deflector']);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('battles: the fleet fights with its best weapon (+2 against the ones it is good against), winners become veterans, the beaten leave salvage', () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet; more(S, 40); dev.run(0.01); rich(S); S.mats.powder = 50;
  const a = addShip(dev, 'frig', 4), b = addShip(dev, 'gun', 2), t = addShip(dev, 'troop', 2, 6);
  dev.act('fx:sw:' + b.id + ':saw'); dev.act('fx:sm:' + a.id + ':plating');
  for (const s of [a, b, t]) dev.act('fx:sm:' + s.id + ':burner');
  assert.ok([a, b, t].every(s => s.mods.includes('burner')), 'afterburners on all three'); same(a.mods, ['plating', 'burner'], 'a frigate has room for two');
  dev.act('fx:attack:mire'); const m = F.of().mis[0], p = F.planets().find(x => x.key === 'mire');
  assert.equal(m.fast, 1, 'every ship has afterburners'); assert.ok(Math.abs(m.total - p.travel * 2 / 3) < 1e-9, 'a third shorter');
  dev.run(Math.ceil(m.total) + 1); assert.equal(m.phase, 'fight');
  dev.uix.setTab('fleet'); let h = text(dev.panel());
  assert.match(h, /Battle over Mirewater .* You fight with Saw Launchers \(good against a planet's own defenders: \+2\)/); assert.match(h, /Weapon: Saw Launchers Tap to switch/);
  dev.act('fx:mw:' + m.id); assert.equal(m.w, 'cannon'); dev.act('fx:mw:' + m.id); assert.equal(m.w, 'saw');
  dev.act('fx:fight:' + m.id); const Fi = dev.fight.state(); assert.equal(Fi.kind, 'fleet'); assert.equal(Fi.wname, 'Saw Launchers');
  assert.equal(Fi.g.f[0].wk, 'star'); assert.equal(Fi.g.f[1].wk, 'star'); assert.ok(Fi.g.f[0].ab.includes('plate'), 'the armour plating comes along');
  assert.ok(Fi.g.pups, 'wreckage (crates) drifts through a battle fought by hand');
  for (let k = 0; k < 120; k++) dev.fight.tick(1 / 60); dev.run(0); assert.match(text(dev.panel()), /Space battle · saw launchers/);
  // give up: a lost battle costs the weakest ship (the troop ship), and nobody gets any better for it
  dev.act('fquit'); assert.equal(dev.fight.state(), null); assert.ok(!F.of().ships.includes(t)); assert.equal(a.v, 0);
  dev.run(Math.ceil(m.total) + 1); assert.ok([a, b].every(s => s.at === 'dock'), 'home again');
  // a win: salvage, and every ship that fought is a battle closer to the next rank (the troops land and stay)
  const t2 = addShip(dev, 'troop', 2, 6); dev.act('fx:attack:mire'); const m2 = F.of().mis[0]; assert.equal(m2.fast, 0, 'the new troop ship has no afterburners');
  dev.run(Math.ceil(m2.total) + 1); assert.equal(m2.phase, 'fight');
  const cu = S.mats.copper | 0, hi = S.mats.hide | 0, sv = dev.ach.n('salv'), L = F.planets().find(x => x.key === 'mire').def; F.outcome(true, m2.id);
  assert.ok(S.mats.copper - cu >= 2 && S.mats.hide - hi >= 2, 'salvage'); assert.ok(dev.ach.n('salv') > sv); void L;
  assert.match(S.log[0], /Salvage: \d+ copper and \d+ hide\./); assert.match(S.log[0], /The \w+ is blooded now, the \w+ is blooded now\./);
  assert.ok(F.pl('mire') && F.pl('mire').own); assert.equal(a.v, 1); assert.equal(b.v, 1); assert.ok(!F.of().ships.includes(t2), 'the troop ship landed');
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('defending a planet: shield domes add defence and a deflector, the yard\'s warships bring their weapons, and a win pays in salvage', () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet; more(S, 20); dev.run(0.01); rich(S);
  S.pl = { cinder: { own: true, people: 8, b: { mine: 2, farm: 1 } } }; F.tick(0.01); const th = F.thr(); th.next = S.t; F.tick(0.01); assert.equal(th.cur.who, 'pirates');
  assert.equal(F.def('cinder'), 0); dev.act('fx:b:cinder:dome'); assert.equal(F.pl('cinder').b.dome, 1); assert.equal(F.def('cinder'), 1);
  same(F.dabs('cinder'), ['deflect'], 'a shield dome brings a deflector'); dev.ach.tick(); assert.ok(dev.ach.got().dome, 'Under the dome');
  const g = addShip(dev, 'gun', 2); dev.act('fx:sw:' + g.id + ':harpoon'); assert.equal(F.def('cinder'), 3);
  dev.uix.setTab('fleet'); let h = text(dev.panel()); assert.match(h, /Defence there: 5 against their \d of 4\. Your defenders fight with Harpoons \(good against pirates: \+2\), under a shield dome/);
  dev.act('fx:dfight'); const Fi = dev.fight.state(); assert.equal(Fi.kind, 'pdef'); assert.equal(Fi.g.f[0].wk, 'bow'); assert.ok(Fi.g.f[0].ab.includes('deflect'));
  dev.act('fquit'); assert.equal(g.v, 0, 'nothing learned from a loss'); th.next = S.t; F.tick(0.01); assert.ok(th.cur);
  const pw = S.mats.powder | 0, sc = S.res.scrap, lvl = th.cur.lvl; F.doutcome(true); assert.equal(S.res.scrap, sc + 10 * lvl, 'scrap as before');
  assert.ok((S.mats.powder | 0) > pw, 'and powder from the wrecks'); assert.match(S.log[0], /Your defenders drive the pirates off Cinderfall\. \d+ scrap in what they left, and \d+ powder and \d+ copper\. The \w+ is blooded now\./);
  assert.equal(g.v, 1);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('achievements for the new arms', () => {
  const { dev, S } = base(); workshop(dev, S); S.mats = { chitin: 6, gel: 5, hide: 2, iron: 4 };
  dev.act('gear:claws'); dev.act('gear:spitter'); S.gear.stars = 1; S.res.scrap = 900; S.mats.iron = 4; dev.act('wm:star');
  dev.ach.tick(); const got = dev.ach.got(); for (const k of ['claws', 'spitter', 'mod']) assert.ok(got[k], k); assert.ok(!got.mod4);
  const L = dev.ach.list(), keys = ['claws', 'spitter', 'mod', 'mod4', 'shipw', 'refit', 'ace', 'salv', 'dome', 'blance'];
  for (const k of keys) assert.ok(L.some(a => a.k === k), k); assert.ok(L.find(a => a.k === 'blance').hide, 'the Builder Lance is a secret');
  dev.ach.bump('salv', 39); dev.ach.tick(); assert.ok(!dev.ach.got().salv); dev.ach.bump('salv', 1); dev.ach.tick(); assert.ok(dev.ach.got().salv);
});

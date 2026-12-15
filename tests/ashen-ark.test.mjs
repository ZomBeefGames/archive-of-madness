// Ashen Sphere: the way out. Raids can now hit the space station and the cave bunkers too, on the same clock and at the
// same size (a new place to hit, not more raids); losing one wrecks a module or a room until it's repaired. The colony
// ship (the ark) is put together at the station's shipyard from parts that ride the space elevator up, with its drive core
// from the secret silo. The crack throws it to a new galaxy read off the Library, and the game carries on there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase } from './ashen-harness.mjs';

const MATS = () => ({ copper: 200, iron: 200, wire: 200, crystal: 200, powder: 10 });
function base(tiles = 10) {
  const b = boot(); readyBase(b.dev); const S = b.dev.S(), T = b.dev.home(); S.pop = Math.max(S.pop, 14); S.mats = MATS();
  const more = [...new Set([...S.owned].flatMap(i => T[i].n))].filter(j => T[j].b !== 'sea' && !T[j].pent && !S.owned.has(j));
  for (const j of more) { if (S.owned.size >= tiles) break; S.owned.add(j); S.seen.add(j); }
  b.dev.run(0.01); return { ...b, S, T };
}
const rich = S => { S.res = { scrap: 3000, water: 900, food: 900 }; S.k.fuel = 300; S.mats = MATS(); };
const fit = (dev, S, sl, k) => { rich(S); dev.orbit.pick(sl); dev.orbit.act('fit:' + k); dev.run(16); };
function boarded(tiles) { const b = base(tiles); rich(b.S); b.dev.orbit.board(); b.dev.run(21); assert.ok(b.S.orb, 'boarded'); return b; }
// a station with solar wings, a shipyard and a running space elevator
function elevator() {
  const b = boarded(10), { dev, S, T } = b; dev.orbit.act('open'); fit(dev, S, 0, 'solar'); fit(dev, S, 7, 'solar');
  const eq = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.bld[j] && Math.abs(dev.orbit.lat(j)) <= 10); S.owned.add(eq); S.seen.add(eq);
  S.bp.push('ecology', 'yard', 'tether'); dev.run(0.01); rich(S); dev.orbit.anchor(eq); dev.run(31);
  dev.orbit.act('open'); fit(dev, S, 4, 'spool'); for (let n = 0; n < 6; n++) { rich(S); dev.orbit.act('spin'); dev.run(25); }
  rich(S); dev.orbit.act('climber'); assert.ok(dev.orbit.lift(), 'the elevator runs');
  fit(dev, S, 2, 'hab'); for (let n = 0; n < 3; n++) { rich(S); dev.orbit.act('send'); dev.run(1); }   // room and hands for the shipyard
  return { ...b, eq };
}
const SILO = ['floor', 'cmd', 'lift', 'feed', 'cradle', 'fuel', 'ring', 'engine', 'coupling'];
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);   // values from the page's own realm
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
// a raid of a given kind, right now (the same shape a spawned one has)
function raidNow(dev, S, at, i) { dev.def.tick(0.001); const R = S.raid; R.on = true;
  R.cur = { at, i, from: i, foe: at === 'station' ? 'raiders' : 'nest', lvl: 2, left: 0, total: 40, phase: 'here', wait: 30, seed: 4242, att: 0, mined: false }; return R.cur; }

test('raids can reach the station and the cave bunkers, without coming more often or bigger', () => {
  const { dev, S, T } = boarded(10);
  // a cave bunker too
  const ci = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.owned.has(j) && dev.genMap(j).pois.some(p => p.type === 'cave'));
  S.owned.add(ci); S.seen.add(ci); dev.setView('surface'); dev.sel(ci); dev.act('walk'); const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length); dev.act('leave');
  rich(S); dev.cave.found(ci); assert.ok(S.cbs[ci], 'a cave bunker');
  dev.def.tick(0.001); const R = S.raid; R.on = true;
  const count = { tile: 0, station: 0, cave: 0 }, N = 600;
  for (let n = 0; n < N; n++) { R.n = n; const pk = dev.def.pick(); count[pk.at || 'tile']++; if (pk.at === 'cave') assert.equal(pk.i, ci); }
  assert.ok(count.station > N * 0.1 && count.station < N * 0.2, 'the station about one raid in seven: ' + count.station);
  assert.ok(count.cave > N * 0.1 && count.cave < N * 0.2, 'the cave bunker about as often: ' + count.cave);
  assert.equal(count.tile + count.station + count.cave, N, 'one raid each time, never more');
  // the clock and the size are the same as without them
  const b2 = base(10); b2.dev.def.tick(0.001); b2.S.raid.on = true;
  for (const n of [0, 3, 7, 12]) { R.n = n; b2.S.raid.n = n; R.won = b2.S.raid.won = 1; R.lost = b2.S.raid.lost = 0; assert.equal(dev.ark.nextIn(), b2.dev.ark.nextIn(), 'same wait before the next raid'); }
  // a station raid: salvagers, in the events bar and the station view
  R.n = [...Array(N).keys()].find(n => { R.n = n; return dev.def.pick().at === 'station'; }); R.cur = null; dev.def.spawn();
  assert.equal(R.cur.at, 'station'); dev.ark.says(); assert.match(S.log[0], /Salvager skiffs are closing on Kestrel Station/);
  assert.match(dev.def.alert().t, /Salvagers coming at Kestrel Station/);
  dev.act('df:look'); assert.equal(dev.view(), 'station', 'Show me opens the station'); assert.doesNotThrow(() => dev.draw(), 'the skiffs draw');
  const save = JSON.parse(JSON.stringify(dev.ser())); assert.equal(dev.deser(save).raid.cur.at, 'station', 'it survives a save');
});

test('a lost raid at the station wrecks a module and at a cave bunker a room, until they are repaired', () => {
  const { dev, S, T } = boarded(10); dev.orbit.act('open'); fit(dev, S, 0, 'solar'); fit(dev, S, 1, 'scope'); assert.ok(dev.orbit.info().on.has(1), 'the observatory runs');
  const sc0 = S.res.scrap; raidNow(dev, S, 'station', S.orb.anchor >= 0 ? S.orb.anchor : 0); S.raid.cur.seed = 1;
  dev.def.out(false); assert.equal(S.raid.cur, null); const hit = Object.keys(S.orb.dmg).map(Number); assert.equal(hit.length, 1, 'one module wrecked');
  assert.match(S.log[0], /broke into Kestrel Station: they took .* and wrecked the /); assert.ok(S.res.scrap < sc0, 'they took a share of the stores');
  dev.run(0.01); assert.equal(dev.orbit.info().paused.get(hit[0]), 'damaged'); assert.ok(!dev.orbit.info().on.has(hit[0]), 'it does nothing');
  dev.orbit.pick(hit[0]); assert.match(text(dev.panel()), /Wrecked in a raid/); rich(S); dev.orbit.act('fix'); assert.equal(S.orb.dmg[hit[0]], undefined, 'repaired');
  dev.run(0.01); assert.ok(dev.orbit.info().on.has(hit[0]) || dev.orbit.info().paused.get(hit[0]) !== 'damaged', 'it runs again');
  const save = JSON.parse(JSON.stringify(dev.ser())); S.orb.dmg[0] = 1; const back = dev.deser(JSON.parse(JSON.stringify(dev.ser()))); assert.equal(back.orb.dmg[0], 1, 'a wreck survives a save'); delete S.orb.dmg[0];
  // a cave bunker
  const ci = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.owned.has(j) && dev.genMap(j).pois.some(p => p.type === 'cave'));
  S.owned.add(ci); S.seen.add(ci); dev.setView('surface'); dev.sel(ci); dev.act('walk'); const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length); dev.act('leave');
  rich(S); dev.cave.found(ci); const cb = S.cbs[ci], open = Object.keys(cb.ug).filter(k => cb.ug[k].d && !cb.ug[k].room && !k.endsWith(',4'));
  dev.cave.pick(open[0]); dev.cave.act('room:bunks'); dev.cave.pick(open[1]); dev.cave.act('room:gen'); assert.equal(cb.order.length, 2);
  raidNow(dev, S, 'cave', ci); assert.match(dev.def.alert().t, /Mutants at the cave bunker under tile/); dev.act('df:look'); assert.equal(dev.view(), 'below', 'Show me opens the cave bunker'); assert.equal(dev.cave.at(), String(ci));
  dev.def.out(false); const wk = cb.order.filter(k => cb.ug[k].wreck); assert.equal(wk.length, 1, 'one room wrecked'); dev.run(0.01);
  assert.equal(dev.cave.info(ci).paused.get(wk[0]), 'wrecked'); assert.doesNotThrow(() => dev.draw(), 'the wreck draws');
  dev.cave.pick(wk[0]); dev.cave.act('look'); assert.match(text(dev.panel()), /Wrecked in a raid/); rich(S); dev.cave.act('fix'); assert.ok(!cb.ug[wk[0]].wreck, 'repaired');
});

test('the ark is put together at the station: parts ride the elevator up, the silo makes the drive core', () => {
  const { dev, S } = elevator(); const A = dev.ark; S.h.secret = false;
  assert.match(A.why(), /don't know what it would be for/, 'not before the Spires\' secret'); S.h.secret = true;
  assert.match(A.why(), /Fit a Shipyard/); dev.orbit.act('open'); fit(dev, S, 1, 'yard');
  assert.ok(dev.orbit.info().on.has(1), 'the shipyard runs'); assert.equal(A.why(), '', 'the keel can go up');
  assert.match(text(A.html(true)), /0 of 4 parts fitted/); assert.match(text(dev.panel()), /The ark · 0 of 4/);
  const iron = S.mats.iron; A.send(); assert.equal(A.of().job.key, 'keel'); assert.equal(A.of().job.phase, 'up'); assert.equal(S.mats.iron, iron - 16, 'it costs iron');
  assert.match(A.why(), /keel comes first/, 'one part at a time');
  dev.run(15); assert.equal(A.of().job.phase, 'fit', 'up the elevator, then fitted'); assert.doesNotThrow(() => dev.draw(), 'the ark draws at the station');
  dev.run(61); same(A.of().done, ['keel']);
  for (const k of ['hull', 'hold']) { rich(S); A.send(); dev.run(15 + 72); assert.ok(A.of().done.includes(k), k); }
  assert.match(A.why(), /Finish the silo first/, 'the drive core comes from the silo');
  for (const k of SILO) S.h.silo.parts[k] = 1; rich(S); A.send(); assert.match(S.log[0], /crate marked hull plates/);
  dev.run(15 + 82); assert.ok(A.done(), 'the ark is whole'); assert.match(S.log.join(' '), /The ark is whole/);
  assert.ok(A.checks().every(c => c[1]), A.checks().filter(c => !c[1]).map(c => c[0]).join('; '));
  assert.ok(A.pre().some(c => /shipyard/.test(c[0])) && A.pre().some(c => /ark is put together/.test(c[0])), 'the launch checks ask for it');
  const save = JSON.parse(JSON.stringify(dev.ser())); same(dev.deser(save).h.ark.done, ['keel', 'hull', 'hold', 'drive'], 'it survives a save');
});

test('the crack throws the ark to a new galaxy, and the game carries on there', () => {
  const { dev, S, T } = elevator(); const A = dev.ark; S.h.secret = true; dev.orbit.act('open'); fit(dev, S, 1, 'yard');
  for (const k of SILO) S.h.silo.parts[k] = 1; S.h.ark = { done: ['keel', 'hull', 'hold', 'drive'], job: null };
  S.h.side = 'rebel'; S.h.base = { w: 'mire', i: dev.away('mire').findIndex(t => t.b !== 'msea' && !t.pent), at: 0 };   // (home cracks only for the rebellion, with a hidden base)
  const sp = T.findIndex(t => t.pent); S.owned.add(sp); rich(S); S.h.hold.people = [S.people[0].id]; S.k.diff = 'hard';
  const pf = A.pre(); assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
  const dest = A.dest(), name = A.name(); assert.notEqual(dest.f, 0, 'another floor of the Library: another galaxy'); assert.ok(dest.world && dest.name);
  same(A.dest(), dest, 'the same Spire and world always lead to the same place');
  dev.act('harvest-arm'); dev.act('harvest-go'); assert.ok(S.h.crack, 'the world cracks'); dev.run(10);
  const N = dev.S(); assert.equal(N.world, 1); same(N.k.gal, dest, 'landed where it said');
  assert.equal(A.name(), dest.world, 'the new world goes by its own name'); assert.notEqual(A.name(), name);
  const landed = N.log.find(x => /Landed on /.test(x)) || ''; assert.match(landed, new RegExp('Landed on ' + dest.world + ', in ' + dest.name)); assert.match(landed, /a galaxy behind you/);
  assert.equal(N.atlas.at, dest.at, 'the atlas opens on the new galaxy'); assert.equal(N.k.diff, 'hard', 'the same difficulty'); assert.equal(N.k.tut, 0, 'no tutorial the second time');
  dev.setView('stars'); assert.equal(dev.view(), 'stars', 'the star map opens out here'); assert.ok(A.stars(), 'and it is the atlas'); assert.doesNotThrow(() => dev.draw(), 'and it draws');
  assert.match(A.goalDone(), /Open world: no end from here/);
  dev.setView('surface'); assert.doesNotThrow(() => { for (let n = 0; n < 20; n++) dev.run(3); }, 'the game carries on');
  const back = dev.deser(JSON.parse(JSON.stringify(dev.ser()))); same(back.k.gal, dest, 'it survives a save');
});

// Ashen Sphere: the worlds you don't crack survive. Crack another planet and home carries on: it keeps everyone the ark
// didn't take, and sends the new colony everything it can spare. You step between your worlds through the Spire link
// (the Places tab); a world catches up on the time you were away, and what you know comes with you.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyToCrack, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const SILO = ['floor', 'cmd', 'lift', 'feed', 'cradle', 'fuel', 'ring', 'engine', 'coupling'];

// crack Glasswind from home (its Spire charted) and land in the new galaxy
function crackGlass(storage) {
  const r = readyToCrack(storage), { dev, S } = r, T = dev.home();
  // a home that makes more than it needs
  const free = [...new Set([...S.owned].flatMap(i => T[i].n))].filter(j => T[j].b !== 'sea' && !T[j].pent && !S.owned.has(j)), kinds = ['camp', 'still', 'green', 'camp', 'still', 'green', 'shelter'];
  for (const [n, j] of free.slice(0, kinds.length).entries()) { S.owned.add(j); S.seen.add(j); S.bld[j] = kinds[n]; S.order.push(j); } S.pop += 4; dev.run(1); rich(S);
  const G = dev.away('glass'), gs = G.findIndex(t => t.pent); S.xw = S.xw || {}; S.xw.glass = { charted: { [gs]: 1 }, maps: {}, caves: {}, visits: 1, gifts: 0 };
  dev.setView('surface'); dev.orbit.tileSel([...S.owned].find(i => S.bld[i] === 'bunker')); dev.act('crk:glass');
  const pf = dev.ark.pre(); assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
  const people = S.people.length, carried = S.h.hold.people.slice();
  dev.act('harvest-arm'); dev.act('harvest-go'); dev.run(10); assert.equal(dev.S().world, 1, 'landed in a new galaxy');
  return { ...r, people, carried };
}

test('crack another world and home lives on, with everyone the ark left behind, and sends the colony what it can spare', () => {
  const { dev, people, carried, A } = crackGlass(), N = dev.S();
  assert.equal(N.emp.length, 1, 'home is kept'); const H = N.emp[0];
  assert.equal(H.id, 'w0'); assert.equal(H.world, 0);
  assert.equal(H.save.people.length, people - carried.length, 'everyone the ark left behind');
  assert.ok(!H.save.people.some(p => carried.includes(p.id)), 'the crew in the hold went with the ark');
  assert.ok(carried.every(id => N.people.some(p => p.id === id)), 'and they are in the colony');
  assert.equal(H.save.h.crack, null, 'home is not breaking'); same(H.save.h.ark.done, [], 'the ark is gone');
  assert.ok(!H.save.h.silo.parts.coupling, 'the coupling stayed in the broken Spire'); same(H.save.h.hold.people, []);
  assert.ok(H.save.k.cracked.includes('glass'), 'home remembers what it cracked');
  const landed = N.log.find(x => /Landed on /.test(x)) || ''; assert.match(landed, /lives on, and it sends what it can spare/);
  // home sends what it makes beyond its own needs, up to 3 of each a second
  const r = H.rates; assert.ok(r.sc > 0.3, 'home has scrap to spare: ' + JSON.stringify(r));
  for (const v of Object.values(r)) assert.ok(v >= 0 && v <= 3);
  same(dev.E().emp, { sc: r.sc, wa: r.wa, fo: r.fo }, 'it arrives in the colony');
  const sent = { ...H.sent }; dev.run(10);
  assert.ok(Math.abs(H.sent.scrap - sent.scrap - r.sc * 10) < 1e-6 && Math.abs(H.sent.food - sent.food - r.fo * 10) < 1e-6, 'what it sends is counted');
  // the Places tab lists your worlds; the Stores tab says what comes in
  dev.uix.setTab('places'); let h = dev.panel(), p = text(h);
  assert.match(p, /Your worlds/); assert.match(p, /You are here/); assert.match(h, /data-act="wh:world:w0"/); assert.match(p, /sends \+/);
  dev.uix.setTab('stores'); assert.match(text(dev.panel()), /Your other worlds send \+/);
  // not while the squad is out
  N.exp = { i: [...N.owned][0], away: false }; assert.match(dev.emp.why(), /Bring your squad back first/); h = dev.emp.places();
  assert.doesNotMatch(h, /data-act="wh:world:w0"/); assert.equal(dev.emp.go('w0'), false); assert.equal(dev.S(), N); N.exp = null;
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('step home through the Spire link: it caught up while you were gone, what you learned comes with you, and the cracked world is gone', () => {
  const { dev, people, carried, A } = crackGlass(), N = dev.S(), H = N.emp[0];
  N.codex.found.push('icecore'); N.unl.icecore = 1; H.at -= 600e3;   // something learned in the colony; home was left ten minutes ago
  const t0 = H.save.t; dev.uix.setTab('places'); dev.act('wh:world:w0');
  const M = dev.S(); assert.notEqual(M, N); assert.equal(M.world, 0, 'home again'); assert.equal(dev.view(), 'surface');
  assert.ok(M.t >= t0 + 590, 'home carried on while you were away');
  assert.equal(M.people.length, people - carried.length, 'the people you left'); assert.ok(M.codex.found.includes('icecore') && M.unl.icecore, 'what you learned comes with you');
  assert.equal(M.emp.length, 1); assert.equal(M.emp[0].world, 1, 'the colony waits'); assert.match(M.log[0], /Through the Spire link to /);
  same(dev.E().emp, { sc: M.emp[0].rates.sc, wa: M.emp[0].rates.wa, fo: M.emp[0].rates.fo }, 'now the colony sends to home');
  // Glasswind is gone: not a world to crack, not a place to fly, rubble on the system map
  M.h.target = 'glass'; assert.equal(dev.ark.target(), 'home'); M.h.target = 'cinder'; assert.equal(dev.ark.target(), 'cinder', 'another world can still be cracked'); M.h.target = 'home';
  const seen = new Set(); M.k.dest = 'mire'; for (let n = 0; n < 6; n++) { dev.act('xd:dest'); seen.add(M.k.dest); } assert.ok(!seen.has('glass') && seen.has('cinder'), [...seen].join());
  M.k.dest = 'glass'; dev.setView('surface'); dev.sel([...M.owned].find(i => M.bld[i] === 'pad')); assert.match(text(dev.panel()), /Glasswind is gone: you cracked it/); M.k.dest = 'mire';
  dev.emp.body('glass'); assert.match(text(dev.emp.stars()), /Cracked\. A ring of rubble turns where Glasswind was/);
  dev.setView('stars'); assert.doesNotThrow(() => dev.draw(), 'the rubble draws'); dev.setView('surface'); assert.doesNotThrow(() => dev.draw());
  // and back to the colony
  dev.uix.setTab('places'); assert.match(text(dev.panel()), /Your worlds/); dev.act('wh:world:w1');
  const C = dev.S(); assert.equal(C.world, 1); assert.equal(C.emp.length, 1); assert.equal(C.emp[0].world, 0); assert.ok(C.people.some(p => carried.includes(p.id)));
  assert.doesNotThrow(() => { for (let n = 0; n < 10; n++) dev.run(3); dev.draw(); }, 'the colony carries on');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('what a world sent comes out of what it made while you were gone, never the stock you left it with', () => {
  const s = (a, b, c) => dev.emp.settle(a, b, c), { dev } = crackGlass();
  assert.equal(s(50, 200, 30), 170, 'what it sent comes out of what it made'); assert.equal(s(50, 200, 1e6), 50, 'never the stock you left');
  assert.equal(s(50, 40, 1e6), 40, 'what it used itself is gone either way'); assert.equal(s(0, 0, 9), 0);
  const H = dev.S().emp[0]; H.save.res = { scrap: 60, water: 60, food: 60 }; H.sent = { scrap: 1e6, water: 1e6, food: 1e6 }; H.at -= 2000;
  dev.emp.go('w0'); const M = dev.S(); for (const k of ['scrap', 'water', 'food']) assert.ok(M.res[k] >= 50, k + ' ' + M.res[k]);
});

test('your worlds are in the save, a broken entry is dropped, and a colony save loads on its own land', () => {
  const storage = new Map(), { dev } = crackGlass(storage), N = dev.S();
  const o = JSON.parse(JSON.stringify(dev.ser())); assert.equal(o.emp.length, 1); assert.ok(!('emp' in o.emp[0].save), 'a kept world does not hold the others');
  o.emp.push({ id: 5 }, { id: 'x', save: {} }, null); assert.equal(dev.deser(o).emp.length, 1, 'broken entries are dropped');
  const size = JSON.stringify(dev.ser()).length; assert.ok(size < 1.5e6, 'the save stays small enough to keep: ' + size);
  const land = dev.home().map(t => t.b).join(); dev.run(1);
  const B = boot(storage), L = B.dev.S(); assert.equal(L.world, 1); assert.equal(L.emp.length, 1); assert.equal(L.emp[0].world, 0);
  assert.equal(B.dev.home().map(t => t.b).join(), land, 'the colony loads on its own land');
  assert.ok(B.dev.emp.go('w0')); assert.equal(B.dev.S().world, 0); assert.equal(B.A.bugs.length, 0, B.A.bugs.join('; '));
  assert.ok(N.people.length > 0);
});

test('crack home later, and the colony you made lives on', () => {
  const { dev } = crackGlass(); dev.emp.go('w0'); const M = dev.S(), T = dev.home();
  for (const k of SILO) M.h.silo.parts[k] = 1; M.h.ark = { done: ['keel', 'hull', 'hold', 'drive'], job: null };
  M.h.side = 'rebel'; M.h.base = { w: 'mire', i: dev.away('mire').findIndex(t => t.b !== 'msea' && !t.pent), at: 0 };   // (home cracks only for the rebellion, with a hidden base)
  const sp = T.findIndex(t => t.pent); M.owned.add(sp); rich(M); M.h.hold.people = [M.people[0].id]; M.h.target = 'home';
  dev.run(0.01); rich(M); const pf = dev.ark.pre(); assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
  dev.act('harvest-arm'); dev.act('harvest-go'); dev.run(10);
  const Z = dev.S(), kept = Z.emp.filter(w => !w.base); assert.equal(Z.world, 2, 'a third world'); assert.equal(kept.length, 1, 'home is gone'); assert.equal(kept[0].world, 1, 'the colony lives on');
  assert.equal(Z.emp.filter(w => w.base).length, 1, 'everyone left at home went to the hidden base');
  const landed = Z.log.find(x => /Landed on /.test(x)) || ''; assert.doesNotMatch(landed, /spared/);
  dev.emp.go('w1'); const C = dev.S(); assert.equal(C.world, 1); same(C.emp.filter(w => !w.base).map(w => w.world), [2]); assert.equal(C.emp.filter(w => w.base).length, 1, 'the base comes along');
});

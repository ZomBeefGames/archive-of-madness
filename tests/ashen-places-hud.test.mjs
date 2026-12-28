// Ashen Sphere: every place keeps its own numbers, with a running total, and the hud can show any of them (owner, 28 Dec
// 2026: "these should be seperate but have a running total", "your hud is the total when your on a world/bunker screen it
// switches to that world/bunker or better yet the Hud can switch between them like a button on the hud"). The stores stay
// shared; a place's numbers are what it makes, less what its own people eat and drink.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg + ': ' + a + ' vs ' + b);
function base(storage) { const b = boot(storage); readyBase(b.dev); const S = b.dev.S(); S.res = { scrap: 3000, water: 900, food: 900 }; S.pop = Math.max(S.pop, 14); b.dev.run(0.01); return { ...b, S, T: b.dev.home() }; }
function caveTile(dev, S, T) {
  const i = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.owned.has(j) && S.bld[j] !== 'bunker' && dev.genMap(j).pois.some(p => p.type === 'cave'));
  S.owned.add(i); S.seen.add(i); dev.setView('surface'); dev.sel(i); dev.act('walk'); const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length); dev.act('leave');
  dev.setView('surface'); dev.sel(i); return i;
}
function colony(dev, S, w, extra = 2) {
  const crew = S.people.splice(0, 3); S.pop = S.people.length; const site = dev.col.home(w);
  S.x = { w, phase: 'orbit', t: 0, total: 30, crew, steps: 60, hold: { scrap: 0, water: 0, food: 0 }, cap: 400, notes: [], site: -1, hurt: 0, boost: -1,
    paid: { parts: 0, rations: {}, fuel: 0 }, veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
  dev.run(0.01); dev.setView('away'); dev.sel(site); dev.act('land'); dev.act('cb:wfound:' + w); const B = S.cbs['w:' + w]; assert.ok(B);
  for (let n = 0; n < extra; n++) B.people.push({ id: 9100 + n, name: 'Hand' + n, sk: 'scav', lv: 2, tr: 'calm' });
  S.x = null; dev.run(0.01); return B;
}
const frontier = (dev, w) => { const own = new Set(dev.col.land(w)), T = dev.col.tiles(w);
  return [...own].flatMap(i => T[i].n).find(j => !own.has(j) && T[j].b !== 'sea' && !T[j].five && !dev.col.busy(w, j)); };
// the places add up to the economy's own total, less the ships' use and the food spoiling in the stores
function addsUp(dev) {
  const E = dev.E(), L = dev.hudx.rows(), T0 = dev.hudx.total(), fu = E.fu || { sc: 0, wa: 0, fo: 0 }, sum = k => L.reduce((a, r) => a + r[k], 0);
  close(T0.sc, E.sc, 'the total is the economy\'s'); close(sum('sc') - fu.sc, E.sc, 'scrap adds up');
  close(sum('wa') - fu.wa, E.wa, 'water adds up'); close(sum('fo') - fu.fo - E.spoil, E.fo, 'food adds up'); return L;
}

test('the hud shows the running total on the planet, a bunker\'s own numbers below, and every place adds up to the total', () => {
  const { dev, S, T, A, els } = base(); S.h.secret = true; const ci = caveTile(dev, S, T); rich(S); dev.cave.found(ci); dev.run(0.01);
  const L = addsUp(dev), H = L.find(r => r.id === 'home'), C = L.find(r => r.id === 'bk:' + ci), cb = S.cbs[ci];
  assert.ok(H && C, 'home and the cave bunker each have a row'); assert.equal(C.what, 'cave bunker'); assert.equal(C.n, cb.people.length);
  close(C.sc, dev.cave.info(ci).sc, 'the cave bunker\'s own scrap'); close(C.fo, dev.cave.info(ci).fo, 'and its own food, its people\'s meals taken out');
  // below in the cave bunker: its own numbers
  assert.equal(dev.view(), 'below'); assert.equal(dev.cave.at(), String(ci)); let h = dev.hudx.show();
  assert.match(h.place, /cave bunker/); assert.doesNotMatch(h.place, /pinned/); assert.match(h.scrap, / here$/); assert.equal(h.pop, C.n + ' / ' + C.cap);
  // below at home: the home bunker and its land
  dev.act('cb:home'); assert.equal(dev.cave.at(), ''); h = dev.hudx.show(); assert.match(h.place, /Home · bunker and land/); assert.equal(h.pop, S.pop + ' / ' + dev.E().cap);
  // up on the planet: the running total, with everyone's beds
  dev.setView('surface'); h = dev.hudx.show(); const T0 = dev.hudx.total();
  assert.match(h.place, /All places · running total/); assert.doesNotMatch(h.scrap, / here$/); assert.equal(h.pop, T0.n + ' / ' + T0.cap);
  assert.equal(T0.n, S.pop + cb.people.length, 'the total counts the cave bunker\'s people too'); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
  // the bar opens the list: every place with its numbers, the total and following the screen
  els.get('hud-place').onclick(); const w = text(els.get('winb').innerHTML);
  assert.match(w, /Follow the screen/); assert.match(w, /All places: the running total/); assert.match(w, /Home · bunker and land/); assert.match(w, /cave bunker/);
});

test('a place picked on the hud stays picked on every screen, is kept after a reload, and lets go when it is gone', () => {
  const storage = new Map(); let ci;
  { const { dev, S, T, els } = base(storage); S.h.secret = true; ci = caveTile(dev, S, T); rich(S); dev.cave.found(ci); dev.run(0.01); dev.setView('surface');
    els.get('hud-place').onclick(); dev.act('hp:bk:' + ci); let h = dev.hudx.show();
    assert.match(h.place, /cave bunker · pinned/, 'picked on the planet'); assert.equal(els.get('win').hidden, true, 'the list closes once you pick');
    dev.setView('below'); dev.act('cb:home'); h = dev.hudx.show(); assert.match(h.place, /cave bunker · pinned/, 'and still shown from the home bunker');
    dev.act('hp:all'); dev.setView('below'); assert.match(dev.hudx.show().place, /All places · running total · pinned/, 'the total can be pinned too');
    dev.act('hp:bk:' + ci); }
  const { dev } = boot(storage), S = dev.S(); dev.setView('surface'); assert.match(dev.hudx.show().place, /cave bunker · pinned/, 'kept after a reload');
  delete S.cbs[ci]; dev.run(0.01); const h = dev.hudx.show(); assert.match(h.place, /All places · running total/); assert.doesNotMatch(h.place, /pinned/, 'gone: it lets go');
  dev.act('hp:auto'); assert.match(dev.hudx.show().place, /All places/);
});

test('a colony shows its own numbers on its land and while its squad is out, and worlds behind you show what they send', () => {
  const { dev, S, A } = base(); const B = colony(dev, S, 'mire'); rich(S);
  let L = addsUp(dev); const M = L.find(r => r.id === 'bk:w:mire'); assert.ok(M, 'the colony has a row'); assert.equal(M.what, 'colony'); assert.match(M.name, /Mirewater/);
  dev.col.go('mire'); let h = dev.hudx.show(); assert.match(h.place, /Mirewater · colony/); assert.equal(h.pop, B.people.length + ' / ' + M.cap);
  dev.sel(frontier(dev, 'mire')); dev.act('explore'); assert.ok(S.exp && S.exp.col === 'mire'); assert.equal(dev.view(), 'map'); dev.run(0.01);
  h = dev.hudx.show(); assert.match(h.place, /Mirewater · colony/, 'the squad\'s map shows its colony'); assert.match(h.popd, /2 out with the squad/);
  addsUp(dev);
  // a world you left behind sends what it can spare: its own row, and in the total
  S.exp = null; dev.setView('surface'); const e0 = dev.E().sc;
  S.emp = [{ id: 'w7', world: 7, name: 'Testworld', gal: 'the Ashen system', save: {}, at: 0, rates: { sc: 0.5, wa: 0.25, fo: 0.125 }, sent: { scrap: 0, water: 0, food: 0 }, people: 9 }];
  dev.run(0.01); close(dev.E().sc - e0, 0.5, 'what it sends is in the total'); L = addsUp(dev); assert.ok(L.some(r => r.id === 'emp:w7' && r.far));
  dev.act('hp:emp:w7'); h = dev.hudx.show(); assert.match(h.place, /Testworld · a world behind you · pinned/); assert.equal(h.scrap, '+0.50/s sent'); assert.equal(h.pop, '9');
  assert.equal(dev.hudx.total().n, L.filter(r => !r.far).reduce((a, r) => a + r.n, 0), 'its people stay on its own world'); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('the station and a planet you hold each have their own numbers, and their people count in the total', () => {
  const { dev, S, A } = base(); S.mats = { copper: 80, iron: 90, wire: 60, crystal: 60, powder: 10 }; S.res = { scrap: 840, water: 400, food: 400 }; S.k.fuel = 200;
  dev.orbit.board(); dev.run(21); assert.ok(S.orb, 'boarded'); S.pl = { cinder: { own: true, people: 6, b: { mine: 2, farm: 1 } } }; rich(S); dev.run(0.01);
  const L = addsUp(dev), O = L.find(r => r.id === 'orb'), P = L.find(r => r.id === 'pl:cinder');
  assert.ok(O && O.what === 'station' && O.n === 2, 'the station: its crew of two'); assert.ok(O.fo < 0, 'its crew eat, up there'); assert.ok(O.cap >= 2, 'with beds for them');
  assert.ok(P && P.what === 'settlement' && P.n === 6, 'the planet you hold'); assert.ok(P.sc > 0, 'its mines make scrap');
  const T0 = dev.hudx.total(); assert.equal(T0.n, S.pop + 2 + 6, 'everyone at home, on the station and on the planet');
  dev.act('hp:orb'); let h = dev.hudx.show(); assert.match(h.place, /Kestrel Station · station · pinned/); assert.equal(h.pop, '2 / ' + O.cap);
  dev.act('hp:pl:cinder'); h = dev.hudx.show(); assert.match(h.place, /settlement · pinned/); assert.match(h.scrap, /^\+.* here$/); assert.equal(h.popd, 'a settlement');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

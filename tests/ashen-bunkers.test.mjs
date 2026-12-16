// Ashen Sphere: bunkers you can leave, and a list of where everything is. A cave bunker can strip every room for parts
// and be abandoned (its people come home and the place frees up; the home bunker can't be abandoned). Settling the same
// cave again finds its caverns as they were left. The Places tab lists every bunker and every building that does a job,
// and a tap takes you there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function base() { const b = boot(); readyBase(b.dev); const S = b.dev.S(); S.res = { scrap: 3000, water: 900, food: 900 }; S.pop = Math.max(S.pop, 16); b.dev.run(0.01); return { ...b, S, T: b.dev.home() }; }
function caveTile(dev, S, T, skip = []) {
  const i = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.owned.has(j) && !skip.includes(j) && S.bld[j] !== 'bunker' && dev.genMap(j).pois.some(p => p.type === 'cave'));
  assert.ok(i >= 0, 'land with a cave'); S.owned.add(i); S.seen.add(i);
  dev.setView('surface'); dev.sel(i); dev.act('walk'); const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length); dev.act('leave');
  dev.setView('surface'); dev.sel(i); return i;
}
const open = cb => Object.keys(cb.ug).filter(k => cb.ug[k].d && !cb.ug[k].room && !k.endsWith(',4'));   // not the shaft
const rich = S => { S.res.scrap = 3000; S.res.water = 900; S.res.food = 900; };

test('a cave bunker strips every room for parts and can be abandoned: its people come home and the place frees up', () => {
  const { dev, S, T } = base(); const i = caveTile(dev, S, T); dev.cave.found(i); const cb = S.cbs[i];
  const [a, b, c] = open(cb); dev.cave.pick(a); dev.cave.act('room:bunks'); dev.cave.pick(b); dev.cave.act('room:shop'); dev.cave.pick(c); dev.cave.act('room:shop');
  dev.cave.act('send'); dev.run(0.01); assert.equal(cb.order.length, 3); assert.equal(cb.people.length, 3);
  dev.cave.pick(null); dev.run(0.01); let p = text(dev.panel()); assert.match(p, /This bunker/); assert.match(p, /3 of 6 beds · 3 rooms/, 'folded away under a summary');
  assert.doesNotMatch(p, /Strip every room/, 'folded'); dev.act('fold:bk:0'); p = text(dev.panel()); assert.match(p, /Strip every room \(3\)/); assert.match(p, /Abandon this bunker/);
  const back = +p.match(/About (\d+) scrap back/)[1]; assert.ok(back > 0);
  rich(S); const sc = S.res.scrap; dev.cave.act('stripall');
  assert.equal(cb.order.length, 0); assert.ok(Object.values(cb.ug).every(x => !x.room), 'every room stripped'); assert.equal(S.res.scrap, sc + back, 'what the button said');
  assert.match(S.log[0], new RegExp('Stripped 3 rooms in the cave bunker for parts: ' + back + ' scrap'));
  // abandoning asks first
  const pop = S.people.length, n = cb.people.length; dev.cave.act('quit'); p = text(dev.panel()); assert.match(p, /Abandon this bunker\?/); assert.match(p, /Yes, abandon it/);
  dev.cave.act('stay'); assert.doesNotMatch(text(dev.panel()), /Yes, abandon it/, 'Keep it puts the question away'); assert.ok(S.cbs[i]);
  dev.cave.act('quit'); dev.cave.act('quitgo');
  assert.ok(!S.cbs[i], 'gone'); assert.equal(S.people.length, pop + n, 'everyone came home'); assert.equal(S.pop, S.people.length); assert.equal(dev.view(), 'surface');
  assert.match(S.log[0], new RegExp('Abandoned the cave bunker under tile ' + i + ': ' + n + ' people come home'));
  dev.sel(i); assert.match(dev.panel(), /Start a cave bunker/, 'it can be settled again');
  // the home bunker has no such button
  dev.setView('below'); assert.doesNotMatch(text(dev.panel()), /Abandon/); dev.setView('surface');
});

test('with three cave bunkers, abandoning one lets you settle another; settling it again finds the caverns as they were', () => {
  const { dev, S, T } = base(); const used = [];
  for (let n = 0; n < 3; n++) { rich(S); S.pop = Math.max(S.pop, 12); const i = caveTile(dev, S, T, used); used.push(i); dev.cave.found(i); dev.cave.act('up'); }
  assert.equal(Object.keys(S.cbs).length, 3); const i4 = caveTile(dev, S, T, used); assert.match(dev.panel(), /You have 3 already/);
  // work out a vein in the first one, then leave it
  const first = used[0], cb = S.cbs[first], k = Object.keys(cb.ug).find(x => x !== '0,4' && cb.ug[x].d); cb.ug[k].vein = 'iron'; cb.ug[k].left = 0;
  dev.setView('surface'); dev.sel(first); dev.act('cb:open'); dev.cave.act('quit'); dev.cave.act('quitgo'); assert.equal(Object.keys(S.cbs).length, 2);
  rich(S); dev.setView('surface'); dev.sel(i4); assert.doesNotMatch(dev.panel(), /You have 3 already/); dev.cave.found(i4); assert.ok(S.cbs[i4], 'a new one in its place');
  dev.cave.act('up'); dev.setView('surface');
  // abandon the new one too, then settle the first cave again: the vein is still worked out
  dev.sel(i4); dev.act('cb:open'); dev.cave.act('quit'); dev.cave.act('quitgo'); rich(S); S.pop = Math.max(S.pop, 12);
  dev.setView('surface'); dev.sel(first); dev.cave.found(first); const again = S.cbs[first]; assert.ok(again, 'settled again');
  assert.equal(again.ug[k].vein, 'iron'); assert.equal(again.ug[k].left, 0, 'worked out, as it was left'); assert.ok(!S.k.cbOld[S.world + ':' + first], 'the memory of it is used up');
  const save = JSON.parse(JSON.stringify(dev.ser())); assert.ok(save.k.cbOld && save.k.cbOld[S.world + ':' + i4], 'an abandoned cave is remembered in the save');
});

test('a raid on its way to a cave bunker that is abandoned is called off', () => {
  const { dev, S, T } = base(); const i = caveTile(dev, S, T); dev.cave.found(i); dev.def.tick(0.001); const R = S.raid; R.on = true;
  R.cur = { at: 'cave', i, from: i, foe: 'nest', lvl: 2, left: 30, total: 40, phase: 'coming', wait: 30, seed: 9, att: 0, mined: false };
  dev.cave.act('quit'); dev.cave.act('quitgo'); assert.equal(S.raid.cur, null, 'nothing down there to raid'); assert.ok(S.raid.next > S.raid.t);
});

test('the Places tab lists every bunker and working building, marks idle and wrecked ones, and a tap takes you there', () => {
  const { dev, S, T, A } = base(); const U = dev.uix, pad = Object.keys(S.bld).map(Number).find(j => S.bld[j] === 'pad');
  const tanks = Object.keys(S.bld).map(Number).filter(j => S.bld[j] === 'tank'); assert.equal(tanks.length, 2);
  const free = [...new Set([...S.owned].flatMap(j => T[j].n))].filter(j => !S.owned.has(j) && T[j].b !== 'sea' && !T[j].pent);
  const [g, cmp] = free; for (const j of [g, cmp]) S.owned.add(j); S.bld[g] = 'garage'; S.bld[cmp] = 'camp'; S.order.push(g, cmp); dev.run(0.01);
  dev.def.tick(0.001); S.raid.dmg[cmp] = 1; const i = caveTile(dev, S, T); dev.cave.found(i); dev.cave.act('up');
  assert.match(U.tabs(), /data-tab="places"/); U.setTab('places'); const h = dev.panel(), p = text(h);
  for (const s of ['Places', 'Home bunker Go below Surface', 'Cave bunker Go below Surface', 'Launch Pad', 'Fuel Tank ×2', 'Garage', 'Scav Camp']) assert.ok(p.includes(s), s);
  assert.match(h, new RegExp('data-act="wh:go:' + pad + '"')); for (const t of tanks) assert.match(h, new RegExp('data-act="wh:go:' + t + '"'));
  assert.match(h, new RegExp('class="plchip bad" type="button" data-act="wh:go:' + cmp + '"'), 'the wrecked camp is marked');
  assert.match(p, /1 wrecked/); assert.match(p, /You can settle 2 more cave bunkers/);
  dev.act('wh:go:' + pad); assert.equal(U.tab(), 'here', 'back on Here'); assert.match(text(dev.panel()), /Launch Pad/, 'showing the pad');
  U.setTab('places'); dev.act('wh:cave:' + i); assert.equal(dev.view(), 'below'); assert.equal(dev.cave.at(), String(i)); assert.match(dev.panel(), new RegExp('The cave bunker under tile ' + i));
  U.setTab('places'); dev.act('wh:below'); assert.equal(dev.view(), 'below'); assert.equal(U.tab(), 'here');
  U.setTab('places'); dev.act('wh:go:' + tanks[1]); assert.equal(dev.view(), 'surface', 'from below, back up to the planet'); assert.match(text(dev.panel()), /Fuel Tank/);
  assert.doesNotThrow(() => dev.draw()); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

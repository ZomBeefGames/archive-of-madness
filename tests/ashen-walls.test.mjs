// Ashen Sphere: walls join up. Walled tiles next to each other make one wall, and a ring of them closes the colony in:
// raiders come out of the open wild, so the tiles behind the ring need no wall and a pocket of wild land shut inside
// sends no raids. One button walls every tile that faces the open wild; a broken wall is a gap until it's patched.
// Along a wall, turrets cover two tiles each way and a watchtower watches all of it; a manned pillbox covers next door.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const ringOf = (T, set, depth) => { const out = new Set(set); let f = [...set]; for (let d = 0; d < depth; d++) { const nf = []; for (const i of f) for (const j of T[i].n) if (!out.has(j)) { out.add(j); nf.push(j); } f = nf; } return out; };
// a walled-in test colony: everything within two tiles of a centre tile, far from the base, all land; one tile next to
// the centre is left wild (a pocket inside the colony)
function walled() {
  const b = boot(); readyBase(b.dev); const S = b.dev.S(), T = b.dev.home(); S.pop = Math.max(S.pop, 20);
  const near = ringOf(T, S.owned, 5);
  const c = T.findIndex((t, i) => !near.has(i) && [...ringOf(T, [i], 3)].every(j => T[j].b !== 'sea' && !T[j].pent));
  assert.ok(c >= 0, 'a patch of land for the test colony');
  const inner = [...ringOf(T, [c], 1)], all = ringOf(T, [c], 2), outer = [...all].filter(j => !inner.includes(j)), pocket = inner.find(j => j !== c);
  for (const j of all) if (j !== pocket) { S.owned.add(j); S.seen.add(j); }
  S.mats = { iron: 999, copper: 99, powder: 20, crystal: 30 }; S.res = { scrap: 9000, water: 900, food: 900 }; b.dev.run(0.01);
  return { ...b, S, T, c, inner, outer, pocket };
}
const wall = (S, i, lv = 1, wh = 100) => { S.dfs = S.dfs || {}; S.dfs[i] = { wall: lv, wh, gate: 0, tur: 0, pill: 0, tower: 0, wire: 0, mines: 0 }; };

test('a ring of walls closes the colony in: the tiles behind it need no wall, and wild land shut inside sends no raids', () => {
  const { dev, S, c, inner, outer, pocket } = walled();
  let B = dev.def.border(); assert.ok(inner.some(j => j !== pocket && B.includes(j)), 'with no walls the tiles round the pocket are on the border');
  const O = dev.def.outer(); for (const j of outer) assert.ok(O.includes(j), 'the outer ring faces the open wild');
  assert.ok(!inner.some(j => O.includes(j)), 'the tiles round the pocket do not');
  for (const j of outer) wall(S, j); dev.run(0.01);
  const Z = dev.def.zones(); for (const j of outer) assert.equal(Z[j], 2, 'the wall');
  for (const j of inner) assert.equal(Z[j], 1, j === pocket ? 'the pocket is shut in' : 'behind the walls');
  B = dev.def.border(); assert.ok(!inner.some(j => B.includes(j)), 'nothing behind the walls is on the border'); assert.ok(outer.every(j => B.includes(j)), 'the wall itself is');
  dev.def.tick(0.001); const R = S.raid; let n = 0;
  for (let k = 0; k < 80; k++) { R.n = k; const pk = dev.def.pick(); if (!pk || pk.at !== 'tile') continue; n++; assert.notEqual(pk.from, pocket, 'never out of the pocket'); assert.ok(!inner.includes(pk.i), 'never behind the walls'); }
  assert.ok(n > 40, 'raids still come');
  dev.setView('surface'); dev.sel(c); assert.match(text(dev.panel()), /Behind your walls/);
  dev.sel(outer[0]); assert.match(text(dev.panel()), new RegExp('Part of a wall ' + outer.length + ' tiles long'));
  // a broken wall is a gap: the colony is open until it is patched, and the repair-all button patches it
  S.dfs[outer[0]].wh = 20; dev.run(0.01); assert.equal(dev.def.zones()[c], 0, 'open again'); assert.ok(dev.def.border().some(j => inner.includes(j)), 'the pocket counts again');
  const fix = dev.pol.alerts().find(a => a.k === 'fix'); assert.ok(fix, 'the broken wall is on the repair list'); assert.match(fix.t, /1 thing wrecked/);
  dev.act('pol:fixall'); assert.equal(S.dfs[outer[0]].wh, 100); assert.equal(dev.def.zones()[c], 1, 'closed again');
});

test('one button walls every tile that faces the open wild (and not the ones round a pocket), another raises them all', () => {
  const { dev, S, c, inner, outer, pocket, A } = walled(); dev.def.tick(0.001); S.raid.on = true;
  dev.setView('surface'); dev.sel(outer[0]); dev.def.open(outer[0]); let p = text(dev.panel());
  const k = dev.def.outer().length; assert.match(p, /Your wall/); assert.match(p, new RegExp(k + ' border tiles face the wild with no wall'));
  assert.match(p, new RegExp('Wall all ' + k + ' open border tiles'));
  const sc = S.res.scrap; dev.def.act('ring');
  for (const j of dev.def.outer()) assert.equal(S.dfs[j] && S.dfs[j].wall, 1, 'walled');
  for (const j of inner) assert.ok(!S.dfs[j] || !S.dfs[j].wall, 'no wall needed behind the ring');
  assert.equal(S.res.scrap, sc - 30 * k, 'a palisade each'); assert.match(S.log[0], new RegExp('Palisades go up on ' + k + ' tiles\\. The ring is closed'));
  assert.equal(dev.def.walls().open.length, 0); const Z = dev.def.zones(); assert.equal(Z[c], 1); assert.equal(Z[pocket], 1);
  p = text(dev.panel()); assert.match(p, /the ring is closed/); assert.match(p, /behind them/);
  S.bp.push('concrete'); dev.run(0.01); dev.def.open(outer[0]); assert.match(text(dev.panel()), /Raise every palisade/); S.res.scrap = 9000; dev.def.act('raise');
  for (const j of dev.def.outer()) assert.equal(S.dfs[j].wall, 2, 'concrete all round'); assert.match(S.log[0], /walls are now concrete walls/);
  for (const j of outer.slice(0, 3)) S.dfs[j].wh = 50; dev.def.open(outer[0]); assert.match(text(dev.panel()), /Patch every wall \(3\)/); dev.def.act('patch');
  assert.ok(outer.slice(0, 3).every(j => S.dfs[j].wh === 100)); assert.match(S.log[0], /Patched 3 walls/);
  assert.doesNotThrow(() => dev.draw(), 'the globe draws the joined wall and the overlay'); assert.equal(A.bugs.length, 0, 'nothing broke: ' + A.bugs.join('; '));
});

test('along a wall, turrets cover two tiles each way, a watchtower watches all of it, and a pillbox covers next door', () => {
  const { dev, S, T, c, outer } = walled(); for (const j of outer) wall(S, j);
  const a = outer[0]; S.dfs[a].tur = 1; dev.run(0.01); assert.equal(dev.def.turOn(), 1, 'the turret has power');
  assert.equal(dev.def.reach(a, 99).length, outer.length, 'the whole ring is one wall');
  const next = new Set(T[a].n), far = dev.def.reach(a, 2).find(j => j !== a && !next.has(j)); assert.ok(far !== undefined, 'a wall tile two along');
  assert.equal(dev.def.cover(far), 1, 'covered from two tiles along the wall'); assert.ok(dev.def.abs(far).includes('dturret'), 'and the turret fires in its fight');
  assert.equal(dev.def.cover(c), 0, 'two away but not along the wall: no cover');
  const three = outer.find(j => !dev.def.reach(a, 2).includes(j)); assert.equal(dev.def.cover(three), 0, 'three along: out of reach');
  // a manned pillbox fires for the tiles next to it
  const b = outer[outer.length - 1], nb = T[b].n.find(j => S.owned.has(j)), s0 = dev.def.str(nb);
  S.dfs[b].pill = 1; dev.run(0.01); assert.ok(dev.E().st.has('d:' + b), 'a guard mans it'); assert.equal(dev.def.str(nb) - s0, 1);
  // a watchtower anywhere on the wall gives the warning for a raid on any of it
  S.dfs[b].tower = 1; dev.def.tick(0.001); S.raid.on = true; let seen = false;
  for (let k = 0; k < 80 && !seen; k++) { S.raid.n = k; S.raid.cur = null; dev.def.spawn(); const r = S.raid.cur; if (r && r.at === 'tile' && outer.includes(r.i) && !T[b].n.includes(r.i) && r.i !== b) { seen = true; assert.ok(r.left > 50, 'seen coming sooner: ' + r.left); } }
  assert.ok(seen, 'a raid came at the wall away from the tower');
});

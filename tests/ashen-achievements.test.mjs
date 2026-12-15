// Ashen Sphere: achievements (owner, 15 Dec 2026). Kept on the device apart from the save, so they last through new worlds and
// new games; checked from the frame loop (never inside the colony's clock); a few count things as they happen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const KEY = 'ashen-sphere-ach-v1';

test('achievements unlock from what you have done, once each, and the Menu lists them', () => {
  const storage = new Map(), b = boot(storage), { dev } = b;
  assert.equal(dev.ach.list().length >= 35, true); assert.equal(new Set(dev.ach.list().map(a => a.k)).size, dev.ach.list().length, 'one key each');
  assert.equal(dev.ach.tick().length, 0, 'nothing yet on day one');
  readyBase(dev); const got = dev.ach.tick().map(a => a.k);
  for (const k of ['tile', 'secret']) assert.ok(got.includes(k), k + ' unlocked: ' + got.join());
  assert.match(dev.uix.feed()[0].text, /^Achievements?: /); assert.ok(!dev.S().log.some(x => /Achievement/.test(x)), "the colony's log is left alone");
  assert.equal(dev.ach.tick().length, 0, 'each one once');
  const saved = JSON.parse(storage.get(KEY)); assert.ok(saved.got.tile && saved.got.tile.d >= 1, 'kept on the device');
  // the Menu: how many, the last three, and the whole list on a tap (hidden ones stay hidden until you get them)
  dev.uix.setTab('menu'); let p = text(dev.panel()); const n = got.length, N = dev.ach.list().length;
  assert.match(p, new RegExp('Achievements · ' + n + ' of ' + N)); assert.match(p, /Show all \d+/);
  dev.act('menu:ach'); p = text(dev.panel()); assert.match(p, /✓ First claim/); assert.match(p, /○ Settler Start a settlement on another planet/);
  assert.match(p, /○ \?\?\? Keep playing/, 'a hidden one'); assert.doesNotMatch(p, /Planet Harvester/, 'not given away');
  // through a new world, and through a fresh start of the page
  dev.act('menu:new'); dev.act('menu:newyes'); assert.equal(dev.S().owned.size <= 7, true); assert.ok(dev.ach.got().tile, 'still yours');
  const B = boot(storage); assert.ok(B.dev.ach.got().secret, 'and after a reload'); assert.equal(B.dev.ach.tick().length, 0);
  assert.equal(b.A.bugs.length, 0, b.A.bugs.join('; '));
});

test('the frame loop checks them every second and a half, and counters count what happens', () => {
  const storage = new Map(), b = boot(storage), { dev } = b; readyBase(dev); dev.ach.tick();
  dev.ach.bump('fw', 9); b.frame(100000); assert.ok(!dev.ach.got().fw10, 'nine fights won'); dev.ach.bump('fw');
  b.frame(100500); assert.ok(!dev.ach.got().fw10, 'not again within a second and a half'); b.frame(102000); assert.ok(dev.ach.got().fw10, 'ten');
  assert.equal(JSON.parse(storage.get(KEY)).n.fw, 10);
  dev.ach.bump('hop'); dev.ach.bump('pdef'); const got = dev.ach.tick().map(a => a.k); assert.ok(got.includes('hop') && got.includes('defend'), got.join());
});

test('the later ones: your side, the crack, planets, ships and Builder tech', () => {
  const { dev } = boot(new Map()); readyBase(dev); const S = dev.S(); dev.ach.tick();
  dev.side.join('republic'); S.h.rank = 4; let got = dev.ach.tick().map(a => a.k); assert.ok(got.includes('loyal') && got.includes('governor'), got.join());
  S.pl = { cinder: { own: true, people: 4, b: {} } }; assert.ok(dev.ach.tick().some(a => a.k === 'settle'));
  S.pl.mire = { own: true, people: 6, b: {}, joined: 1 }; S.pl.glass = { own: true, people: 5, b: {}, forced: 1, fromRep: 1 };
  got = dev.ach.tick().map(a => a.k); for (const k of ['diplomat', 'conquer', 'repstrike']) assert.ok(got.includes(k), k);
  S.emp = [{ id: 'w9', world: 9 }, { id: 'w8', world: 8 }]; assert.ok(dev.ach.tick().some(a => a.k === 'empire'), 'five places');
  const f = dev.fleet.of(); for (let k = 0; k < 5; k++) f.ships.push({ id: f.next++, t: 'gun', crew: [], cargo: [], at: 'dock' });
  assert.ok(dev.ach.tick().some(a => a.k === 'fleet5'));
  S.unl.b_hull = 1; assert.ok(dev.ach.tick().some(a => a.k === 'btech')); for (const t of dev.fleet.BTECH) S.unl['b_' + t.k] = 1; assert.ok(dev.ach.tick().some(a => a.k === 'btall'));
  S.k.jumps = 1; S.world = 1; got = dev.ach.tick().map(a => a.k); for (const k of ['fold', 'newgal', 'crack']) assert.ok(got.includes(k), k);
});

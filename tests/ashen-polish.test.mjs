// Ashen Sphere: the polish pass. Teaching at a Spire is hard to miss (a lesson card on Here and People, pick then
// confirm, the events bar brings you to it); the colony's clock can be paused or sped up; one button repairs everything
// raids have wrecked; a world in a new galaxy is tinted as its atlas says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function withSpire() { const b = boot(); readyBase(b.dev); const S = b.dev.S(), T = b.dev.home(); S.k.tut = 0;
  const sp = T.findIndex(t => t.pent); S.owned.add(sp); S.seen.add(sp); b.dev.spire.gift(sp); b.dev.run(0.01); return { ...b, S, T, sp }; }

test('a waiting Spire lesson shows as a card on Here and People: pick someone, see what they gain, then teach', () => {
  const { dev, S, sp } = withSpire(), P = dev.pol; assert.equal(P.left(), 1);
  dev.setView('surface'); dev.sel(S.owned.values().next().value); let h = dev.panel();
  assert.match(h, /class="lesson"/, 'on top of the Here tab, whatever tile is open'); assert.match(h, /data-act="les:open"/, 'short until it is opened'); assert.doesNotMatch(h, /les:pick/);
  dev.act('les:open'); h = dev.panel(); assert.match(text(h), /A Spire can teach someone\. Pick who studies it/);
  for (const p of S.people) assert.match(h, new RegExp('data-act="les:pick:' + p.id + '"'), p.name + ' is on the card');
  const order = P.order(), first = S.people.find(p => p.id === order[0]); assert.match(h, /best pick/); assert.ok(P.gain(first.id).opens, 'the best pick opens harder blueprints');
  assert.doesNotMatch(h, /data-act="les:go"/, 'nothing happens until someone is picked'); assert.match(text(h), /Tap a name to choose/);
  dev.act('les:pick:' + first.id); h = dev.panel(); assert.equal(P.pick(), first.id); assert.match(text(h), new RegExp('Teach ' + first.name));
  assert.match(text(h), /research \+\d\.\d a second/); dev.act('les:no'); assert.equal(P.pick(), null, 'Not yet puts it back'); assert.equal(S.k.taught | 0, 0); assert.match(dev.panel(), /data-act="les:open"/, 'and the card folds up');
  dev.sel(sp); assert.match(dev.panel(), /les:pick/, 'the Spire itself opens the whole card');
  const g = P.gain(first.id), iq = first.iq | 0; dev.act('les:pick:' + first.id); dev.act('les:go');
  assert.equal(S.k.taught, 1); assert.ok((first.iq | 0) > iq, 'taught'); assert.equal(P.left(), 0); assert.doesNotMatch(dev.panel(), /class="lesson"/, 'the card goes away');
  assert.match(S.log.join(' '), new RegExp(first.name + ' studied the Spire')); assert.ok(g.d > 0);
  dev.act('les:go'); assert.equal(S.k.taught, 1, 'one lesson, one person');
});

test('the events bar flashes for a lesson and its button brings you to the Spire and the card', () => {
  const { dev, S, sp } = withSpire(), U = dev.uix; const a = U.alerts().find(x => x.k === 'lesson'); assert.equal(a.hot, 1); assert.equal(a.b[0][0], 'les:show');
  dev.setView('below'); U.setTab('stores'); dev.act('les:show');
  assert.equal(dev.view(), 'surface', 'back on the planet'); assert.equal(U.tab(), 'here'); assert.match(dev.panel(), /class="lesson"/); assert.match(dev.panel(), /You hold this Spire/, 'with the Spire open');
  U.setTab('people'); assert.match(dev.panel(), /class="lesson"/, 'the People tab has the card too'); assert.doesNotThrow(() => dev.draw(), 'the glowing Spire draws');
  assert.match(S.log.join(' '), /tap the flashing Spire icon under the map/);
});

test('the clock can be paused or run faster, and says so', () => {
  const { dev } = boot(), P = dev.pol; assert.equal(P.spd(), 1); assert.equal(P.tag(), '');
  assert.equal(P.spd(3), 3); assert.match(P.tag(), /3×/); assert.equal(P.spd(0), 0); assert.match(P.tag(), /Paused/); assert.equal(P.spd(9), 1, 'anything else is normal speed');
  dev.uix.setTab('menu'); assert.match(dev.panel(), /data-act="opt:spd:2"/); dev.act('opt:spd:2'); assert.equal(P.spd(), 2); assert.match(dev.uix.feed()[0].text, /clock runs at 2×/); P.spd(1);
});

test('one button repairs everything raids have wrecked', () => {
  const { dev } = boot(); readyBase(dev); const S = dev.S(), P = dev.pol; dev.def.tick(0.001);
  assert.equal(P.alerts().length, 0); const bl = Object.keys(S.bld).map(Number).filter(i => S.bld[i] !== 'bunker').slice(0, 2); assert.equal(bl.length, 2);
  for (const i of bl) S.raid.dmg[i] = 1; dev.run(0.01);
  const a = P.alerts()[0]; assert.equal(a.k, 'fix'); assert.match(a.t, /2 things wrecked by raids/); assert.match(a.b[0][1], /Repair all \(\d+ scrap\)/);
  S.res.scrap = 0; assert.equal(P.fixAll(), 0, 'not without the scrap'); S.res.scrap = 5000; dev.act('pol:fixall');
  assert.equal(Object.keys(S.raid.dmg).length, 0); assert.equal(P.alerts().length, 0); assert.ok(S.res.scrap < 5000); assert.match(S.log[0], /Repaired 2 wrecked things/);
});

test('a world in a new galaxy takes its colour from the atlas', () => {
  const { dev } = boot(), S = dev.S(); assert.deepEqual([...dev.pol.tint()], [1, 1, 1]);
  const d = dev.ark.dest(); assert.equal(d.tint.length, 3); assert.ok(d.tint.every(v => v >= .7 && v <= 1.3)); S.k.gal = d; assert.equal(JSON.stringify(dev.pol.tint()), JSON.stringify(d.tint));
});

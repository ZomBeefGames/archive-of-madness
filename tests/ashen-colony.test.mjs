// Ashen Sphere: building on another planet's surface (owner, 15 Dec 2026: "we need to be able to build on the surface
// too", "like the radio towers ect", "no you build on the planets surface not the bunker the build able buildings we have
// and the defenses ect."). A planet with your bunker on it is a colony: the land round the hatch, and every tile a crew has
// charted there, is yours to build on with the home world's buildings and defenses. The bunker's people work it, what it
// makes goes to the shared stores, and raids can come at it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function base() { const b = boot(); readyBase(b.dev); const S = b.dev.S(); S.res = { scrap: 3000, water: 900, food: 900 }; S.pop = Math.max(S.pop, 14); b.dev.run(0.01); return { ...b, S }; }
// a crew down on another world, on good land; it digs a bunker in and flies home
function colony(dev, S, w) {
  const crew = S.people.splice(0, 3); S.pop = S.people.length; const site = dev.col.home(w);
  S.x = { w, phase: 'orbit', t: 0, total: 30, crew, steps: 60, hold: { scrap: 0, water: 0, food: 0 }, cap: 400, notes: [], site: -1, hurt: 0, boost: -1,
    paid: { parts: 0, rations: {}, fuel: 0 }, veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
  dev.run(0.01); dev.setView('away'); dev.sel(site); dev.act('land'); assert.equal(S.x.phase, 'landed'); dev.act('cb:wfound:' + w);
  const B = S.cbs['w:' + w]; assert.ok(B); return { B, site };
}
const freeLand = (dev, w, B) => dev.col.land(w).filter(i => i !== B.tile && !B.sb[i] && !dev.col.busy(w, i));

test('up out of a planet\'s bunker is its surface: the land round the hatch is yours, and the home world\'s buildings go up on it', () => {
  const { dev, S, A } = base(); const { B, site } = colony(dev, S, 'mire');
  assert.equal(B.tile, site, 'the bunker is where the crew landed'); assert.equal(dev.view(), 'below');
  dev.cave.act('up'); assert.equal(dev.view(), 'away'); assert.equal(dev.col.awk(), 'mire');
  const C = dev.col.of('mire'); assert.equal(C.sb[site], 'bunker'); assert.ok(C.land.length >= 4, 'the hatch and the land round it: ' + C.land.length);
  const t = freeLand(dev, 'mire', C)[0], homeB = S.bld[t]; dev.sel(t); let p = text(dev.panel());
  assert.match(p, /your colony on Mirewater/); for (const n of ['Scav Camp', 'Water Still', 'Greenhouse', 'Shelter', 'Radio Tower']) assert.ok(p.includes(n), n);
  assert.match(p, /Defenses Walls, gates, turrets, a pillbox/); assert.match(p, /Send the crew/, 'the crew\'s own buttons are still there');
  const sc = S.res.scrap; dev.act('build:still'); assert.equal(C.sb[t], 'still'); assert.equal(S.res.scrap, sc - 45, 'the home world\'s price');
  assert.match(S.log[0], /On Mirewater · Built a water still/); assert.equal(S.bld[t], homeB, 'not on the home world');
  dev.run(0.5); const I = dev.cave.info('w:mire'); assert.ok(I.sst.has(t), 'someone works it'); assert.ok(I.wa > 0, 'it makes water');
  dev.sel(t); p = text(dev.panel()); assert.match(p, /Water Still on the/); assert.match(p, /works here/); assert.match(p, /Tear down/);
  // the bunker's own tile: down into it
  dev.setView('surface'); dev.col.go('mire'); assert.equal(dev.col.sel(), C.tile); assert.match(text(dev.panel()), /Your ship/, 'the ship is on the hatch while the crew is here');
  assert.doesNotThrow(() => dev.draw()); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('with no crew there you still see and run the colony: its globe, its land, claims next to it, the planet\'s kind', () => {
  const { dev, S, A } = base(); const { B } = colony(dev, S, 'mire'); S.x = null; dev.run(0.01);
  dev.setView('surface'); dev.run(0.01); dev.uix.setTab('places'); let p = text(dev.panel()); assert.match(p, /Bunker on Mirewater Go below Surface/); dev.act('wh:col:mire');
  assert.equal(dev.view(), 'away'); assert.equal(dev.col.awk(), 'mire'); assert.equal(dev.col.sel(), B.tile);
  p = text(dev.panel()); assert.match(p, /Home world/); assert.match(p, /Mirewater · your colony · \d+ tiles/); assert.match(p, /The hatch of your bunker on Mirewater: 2 people live below/);
  dev.sel(-1); assert.match(text(dev.panel()), /Your colony: the bunker \(2 people\) and the land round it, 0 buildings on it/); assert.match(dev.col.legend(), /Mirewater · your colony/);
  assert.doesNotThrow(() => dev.draw());
  // land next to it is cleared by a squad from its bunker, as at home (owner, 28 Dec 2026: "claiming tiles should work the same
  // as starter world across all worlds"); two people can't spare a squad, and nobody buys land
  const own = new Set(dev.col.land('mire')), T = dev.col.tiles('mire'), nb = [...own].flatMap(i => T[i].n).find(j => !own.has(j) && T[j].b !== 'sea' && !T[j].five && !dev.col.busy('mire', j));
  dev.sel(nb); p = text(dev.panel()); assert.match(p, /Clear them all and the tile is yours/); assert.match(p, /You need more than 2 people to send a squad/); assert.doesNotMatch(p, /Claim this tile/);
  // far land is out of reach
  const far = T.findIndex((t, j) => t.b !== 'sea' && !t.five && !own.has(j) && !t.n.some(q => own.has(q)) && j !== nb && !t.n.includes(nb));
  dev.sel(far); assert.match(text(dev.panel()), /Not touching your land yet/);
  // a bog world grows food and water; a forge world digs scrap
  const plain = T.findIndex(x => !['ruins', 'spire', 'sea'].includes(x.b) && !x.coast && !x.five);
  assert.equal(dev.col.mult('mire', plain, 'still'), 1.5, 'Mirewater: water ×1.5'); assert.equal(dev.col.mult('mire', plain, 'camp'), .6, 'and scrap ×0.6');
  // back home
  dev.act('view:home'); assert.equal(dev.view(), 'surface'); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('the colony\'s people work its land, water and food first; shelters give beds, a radio tower calls people in, wind gives power', () => {
  const { dev, S } = base(); const { B } = colony(dev, S, 'mire'); S.x = null; dev.run(0.01); dev.col.go('mire'); rich(S);
  const L = freeLand(dev, 'mire', dev.col.of('mire')); assert.ok(L.length >= 4);
  dev.sel(L[0]); dev.act('build:camp'); dev.sel(L[1]); dev.act('build:still'); dev.sel(L[2]); dev.act('build:green'); dev.run(0.01);
  let I = dev.cave.info('w:mire'); assert.ok(I.sst.has(L[1]) && I.sst.has(L[2]), 'water and food first'); assert.ok(!I.sst.has(L[0]), 'the camp waits for someone free');
  dev.sel(L[0]); assert.match(text(dev.panel()), /Nobody free to work here/);
  dev.uix.setTab('people'); assert.match(text(dev.panel()), /in the bunker on Mirewater · works the water still up top/); dev.uix.setTab('here');
  const cap = I.cap; dev.sel(L[3]); dev.act('build:shelter'); dev.run(0.01); I = dev.cave.info('w:mire'); assert.equal(I.cap, cap + 4, 'a shelter is four beds');
  // a radio tower (it needs someone too): people follow its signal while there are beds
  B.people.push({ id: 9001, name: 'Testa', sk: 'eng', lv: 1, tr: 'calm' }, { id: 9002, name: 'Testb', sk: 'scav', lv: 1, tr: 'calm' }); const L2 = freeLand(dev, 'mire', dev.col.of('mire'));
  dev.sel(L2[0]); dev.act('build:tower'); dev.run(0.01); I = dev.cave.info('w:mire'); assert.ok(I.towers >= 1, 'the tower runs');
  const n = B.people.length; dev.run(60); assert.ok(B.people.length > n, 'someone followed the signal'); assert.ok(S.log.some(x => /followed the radio signal to your colony on Mirewater/.test(x)));
  // wind turbines, once you know how: power for the bunker
  S.unl.wind = true; const pw = dev.cave.info('w:mire').power.supply; const L3 = freeLand(dev, 'mire', dev.col.of('mire'));
  dev.sel(L3[0]); assert.match(text(dev.panel()), /Wind Turbine/); dev.act('build:wind'); dev.run(0.01); assert.ok(dev.cave.info('w:mire').power.supply > pw);
  // the home world is as it was
  const o = S.owned, bl = S.bld; dev.col.run('mire', () => 0); assert.equal(dev.S().owned, o); assert.equal(dev.S().bld, bl);
  assert.equal(dev.view(), 'away');
});

test('the defenses go up on a colony\'s land too: walls, turrets on the bunker\'s spare power, a pillbox with a guard', () => {
  const { dev, S, A } = base(); const { B } = colony(dev, S, 'mire'); S.x = null; dev.run(0.01); dev.col.go('mire'); rich(S); S.bp.push('concrete', 'turrets'); dev.run(0.01);
  const border = dev.col.run('mire', () => dev.def.border()); assert.ok(border.length, 'the colony has a border'); const t = border.find(i => i !== B.tile) ?? border[0];
  dev.sel(t); dev.act('df:open'); let p = text(dev.panel()); assert.match(p, /Defenses/); assert.match(p, /Build a palisade/); assert.match(p, /Strength here/);
  dev.act('df:b:wall'); assert.equal(B.dfs[t].wall, 1); assert.ok(!(S.dfs && S.dfs[t]), 'not the home world\'s');
  dev.act('df:b:tur'); assert.equal(B.dfs[t].tur, 1); dev.act('df:b:pill'); assert.equal(B.dfs[t].pill, 1); dev.run(0.01);
  assert.equal(dev.col.run('mire', () => dev.def.turOn()), 0, 'the hatch battery has nothing to spare'); assert.match(text(dev.panel()), /Turrets run on the bunker's spare power: 0 of 1 powered/);
  S.unl.wind = true; dev.act('df:close'); const wt = freeLand(dev, 'mire', B).find(i => i !== t); dev.sel(wt); dev.act('build:wind'); assert.equal(B.sb[wt], 'wind'); dev.run(0.01); dev.sel(t); dev.act('df:open');
  // the pillbox takes a guard, the turret the bunker's spare power
  const I = dev.cave.info('w:mire'); assert.ok(I.pills.has(t), 'someone mans the pillbox');
  assert.ok(dev.col.run('mire', () => dev.def.turOn()) >= 1, 'the turret has power'); assert.ok(dev.col.run('mire', () => dev.def.str(t)) >= 6);
  p = text(dev.panel()); assert.match(p, /Turrets run on the bunker's spare power/); dev.act('df:close'); dev.sel(t);
  assert.match(text(dev.panel()), /Defenses: palisade, 1 turret, a pillbox \(\+\d+ strength\)/); assert.doesNotThrow(() => dev.draw()); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
  // one button walls every open border tile of the colony
  dev.act('df:open'); dev.act('df:ring'); assert.ok(border.every(i => B.dfs[i] && B.dfs[i].wall), 'the whole border walled');
});

test('raids can come at a colony: the alert says where, its defenses fight, and a lost raid wrecks a building there to repair', () => {
  const { dev, S, A } = base(); const { B } = colony(dev, S, 'mire'); S.x = null; dev.run(0.01); dev.col.go('mire'); rich(S);
  assert.equal(JSON.stringify(dev.col.raidable()), '[]', 'nothing to raid until something is built');
  const L = freeLand(dev, 'mire', dev.col.of('mire')), border = dev.col.run('mire', () => dev.def.border());
  for (const i of border.filter(i => i !== B.tile)) { dev.sel(i); dev.act('build:camp'); } dev.run(0.01); assert.equal(JSON.stringify(dev.col.raidable()), '["mire"]');
  S.raid.on = true; dev.setView('surface'); const c = dev.col.raid('mire'); assert.ok(c); assert.equal(c.at, 'world'); assert.equal(c.w, 'mire');
  assert.ok(dev.col.land('mire').includes(c.i), 'at the colony\'s land'); assert.match(dev.def.alert().t, /coming at your colony on Mirewater/);
  dev.act('df:look'); assert.equal(dev.view(), 'away'); assert.equal(dev.col.awk(), 'mire'); assert.equal(dev.col.sel(), c.i);
  let p = text(dev.panel()); assert.match(p, /coming: \d+ s/); assert.match(p, /to hold/); assert.doesNotThrow(() => dev.draw());
  dev.def.tick(c.left + 1); assert.equal(S.raid.cur.phase, 'here'); assert.match(dev.def.alert().t, /at your colony on Mirewater/); assert.equal(JSON.stringify(dev.def.alert().b.map(x => x[1]).slice(0, 2)), '["Fight it out","Defenses fight"]');
  // lost: something there is wrecked, and repaired from its tile
  const had = Object.keys(B.sdmg).length; dev.def.out(false); assert.equal(S.raid.cur, null);
  assert.match(S.log[0], /broke into your colony on Mirewater/); const w = Object.keys(B.sdmg).map(Number); assert.equal(w.length, had + 1, 'one building wrecked');
  dev.run(0.01); assert.ok(!dev.cave.info('w:mire').sst.has(w[0]), 'a wrecked building does nothing');
  dev.col.go('mire'); dev.sel(w[0]); p = text(dev.panel()); assert.match(p, /Wrecked by raiders/); const sc = S.res.scrap; dev.act('df:rep'); assert.ok(!B.sdmg[w[0]], 'repaired'); assert.ok(S.res.scrap < sc);
  // won: loot, and the wall takes the wear
  S.raid.on = true; dev.col.raid('mire'); dev.def.tick(60); const won = S.raid.won; dev.def.out(true); assert.equal(S.raid.won, won + 1); assert.ok(S.log.slice(0, 3).some(x => /Drove off .* at your colony on Mirewater/.test(x)), S.log.slice(0, 3).join(' | '));
  // a fight there uses its defenses and its people
  dev.col.raid('mire'); dev.def.tick(60); dev.act('df:quick'); assert.equal(S.raid.cur, null, 'the defenses fought it out');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('a colony saves; abandoning its bunker strips its buildings and sends any raid away; it never touches the home world\'s tiles', () => {
  const { dev, S, A } = base(); const { B } = colony(dev, S, 'mire'); S.x = null; dev.run(0.01); dev.col.go('mire'); rich(S); S.bp.push('concrete');
  const L = freeLand(dev, 'mire', dev.col.of('mire')); dev.sel(L[0]); dev.act('build:still'); dev.sel(L[1]); dev.act('build:green'); dev.sel(L[1]); dev.act('df:open'); dev.act('df:b:wall');
  B.sdmg[L[0]] = 1; S.raid.on = true; const c = dev.col.raid('mire'); assert.ok(c);
  const homeBld = JSON.stringify(S.bld), homeOwned = [...S.owned].join();
  // saved and loaded: the land, the buildings, the walls, the damage and the raid on its way
  const save = JSON.parse(JSON.stringify(dev.ser())), b2 = boot(new Map([['ashen-sphere-v9', JSON.stringify({ ...save, saved: Date.now() })]])), d2 = b2.dev, S2 = d2.S(); d2.run(0.01);
  const C2 = d2.col.of('mire'); assert.equal(C2.sb[L[0]], 'still'); assert.equal(C2.sb[L[1]], 'green'); assert.equal(C2.dfs[L[1]].wall, 1); assert.ok(C2.sdmg[L[0]]);
  assert.equal(JSON.stringify([...C2.land].sort()), JSON.stringify([...B.land].sort())); assert.equal(S2.raid.cur.at, 'world'); assert.equal(S2.raid.cur.w, 'mire');
  assert.equal(JSON.stringify(S2.bld), homeBld, 'the home world\'s buildings are its own'); assert.equal([...S2.owned].join(), homeOwned);
  d2.col.go('mire'); assert.doesNotThrow(() => d2.draw()); assert.equal(b2.A.bugs.length, 0, b2.A.bugs.join('; '));
  // a broken save doesn't break it
  const bad = JSON.parse(JSON.stringify(save)); Object.assign(bad.cbs['w:mire'], { land: 'x', sb: { 99999: 'still', [L[0]]: 'nope', [L[1]]: 'green' }, so: null, dfs: { 5: null }, sdmg: 7 });
  const b3 = boot(new Map([['ashen-sphere-v9', JSON.stringify({ ...bad, saved: Date.now() })]])); b3.dev.run(0.01); const C3 = b3.dev.col.of('mire');
  assert.ok(C3.land.includes(C3.tile)); assert.equal(JSON.stringify(Object.values(C3.sb).sort()), '["bunker","green"]'); assert.equal(JSON.stringify(C3.so), JSON.stringify([L[1]])); assert.equal(JSON.stringify(C3.dfs), '{}'); assert.equal(JSON.stringify(C3.sdmg), '{}');
  b3.dev.col.go('mire'); assert.doesNotThrow(() => b3.dev.draw()); assert.equal(b3.A.bugs.length, 0, b3.A.bugs.join('; '));
  // abandon: the buildings are stripped for parts, the raid finds nobody, and you're back home
  dev.cave.go('w:mire'); const sc = S.res.scrap; dev.cave.act('quit'); dev.cave.act('quitgo'); assert.ok(!S.cbs['w:mire']);
  assert.match(S.log[0], /rooms and buildings were stripped for \d+ scrap/); assert.ok(S.res.scrap > sc); assert.equal(S.raid.cur, null); assert.notEqual(dev.view(), 'away');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('nobody builds on the Tide\'s village, and every planet\'s colony keeps to its own land', () => {
  const { dev, S } = base(); const { B } = colony(dev, S, 'cinder'); S.x = null; dev.run(0.01); dev.col.go('cinder'); rich(S);
  const C = dev.col.of('cinder'), T = dev.col.tiles('cinder'), t = freeLand(dev, 'cinder', C)[0]; assert.equal(T[t].ab !== undefined, true);
  assert.ok(dev.col.mult('cinder', t, 'camp') > dev.col.mult('mire', t, 'camp'), 'a forge world digs more scrap');
  dev.sel(t); dev.act('build:camp'); assert.equal(C.sb[t], 'camp'); assert.ok(!dev.col.of('mire'), 'no colony on Mirewater');
  // the Tide's village on Mirewater
  const { dev: d2, S: S2 } = base(); colony(d2, S2, 'mire'); S2.x = null; d2.run(0.01);
  const C2 = d2.col.of('mire'); const village = d2.col.tiles('mire').findIndex((x, i) => d2.col.busy('mire', i)); assert.ok(village >= 0);
  C2.land.push(village); d2.col.go('mire'); d2.sel(village); const p = text(d2.panel()); assert.match(p, /someone lives here|Tide's village/); assert.doesNotMatch(p, /Scav Camp/);
  rich(S2); d2.act('build:camp'); assert.ok(!C2.sb[village], 'nothing built there');
});

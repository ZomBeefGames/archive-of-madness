// Ashen Sphere: one world system (owner, 28 Dec 2026: "claiming tiles should work the same as starter world across all
// worlds, bunkers should work the same ect.", "the starting worlds mechanics is the base systems that extends to new worlds,
// we keep rebuilding separate pieces but it should be recursive", and "planet population should have a way to grow, like
// reproduction. but there are rooms/facilities you need to build"). A colony runs the home world's own code: its squad
// clears land and Spires the way a home squad does, and every bunker grows by the same rule, with a nursery for children.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, readyToCrack, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function base(storage) { const b = boot(storage); readyBase(b.dev); const S = b.dev.S(); S.res = { scrap: 3000, water: 900, food: 900 }; S.pop = Math.max(S.pop, 14); b.dev.run(0.01); return { ...b, S }; }
// a crew digs a bunker in on another world and flies home; the colony gets a few more people so it can spare a squad
function colony(dev, S, w, extra = 2) {
  const crew = S.people.splice(0, 3); S.pop = S.people.length; const site = dev.col.home(w);
  S.x = { w, phase: 'orbit', t: 0, total: 30, crew, steps: 60, hold: { scrap: 0, water: 0, food: 0 }, cap: 400, notes: [], site: -1, hurt: 0, boost: -1,
    paid: { parts: 0, rations: {}, fuel: 0 }, veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
  dev.run(0.01); dev.setView('away'); dev.sel(site); dev.act('land'); dev.act('cb:wfound:' + w); const B = S.cbs['w:' + w]; assert.ok(B);
  for (let n = 0; n < extra; n++) B.people.push({ id: 9100 + n, name: 'Hand' + n, sk: 'scav', lv: 2, tr: 'calm' });
  S.x = null; dev.run(0.01); return B;
}
// walk the squad to every threat on its tile and win each fight
function clearTile(dev, S) {
  const M = dev.map(), ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length);
  for (const pi of M.pois.map((p, ix) => p.type === 'threat' && !ms.got.includes(ix) ? ix : -1).filter(ix => ix >= 0)) {
    S.exp.sup = 999;
    for (let n = 0; n < 30; n++) {
      dev.path(M.pois[pi].k); const c = dev.walk();
      if (c && c.kind === 'threat') break;
      if (c) { if (c.kind === 'event') dev.act('ev:close'); else dev.act('ok'); if (dev.card()) dev.act('back'); }
    }
    assert.equal(dev.card() && dev.card().kind, 'threat', 'standing at a threat'); dev.mats.win();
  }
}
const frontier = (dev, w) => { const own = new Set(dev.col.land(w)), T = dev.col.tiles(w);
  return [...own].flatMap(i => T[i].n).find(j => !own.has(j) && T[j].b !== 'sea' && !T[j].five && !dev.col.busy(w, j)); };

test('a colony\'s squad takes the land next to it the way a home squad does, and the home world is left alone', () => {
  const { dev, S, A } = base(); const B = colony(dev, S, 'mire'); rich(S);
  const homeOwned = [...S.owned], homePop = S.pop, nb = frontier(dev, 'mire');
  dev.col.go('mire'); dev.sel(nb); let p = text(dev.panel());
  assert.match(p, /Send a squad 2 people/); assert.match(p, /Clear them all and the tile is yours/); assert.doesNotMatch(p, /Claim this tile/);
  dev.act('explore'); assert.ok(S.exp && S.exp.col === 'mire' && S.exp.i === nb, 'the squad is out on Mirewater'); assert.equal(dev.view(), 'map');
  dev.run(0.01); assert.equal(dev.cave.info('w:mire').squad.length, 2, 'two of the colony go out, and stop working there');
  assert.equal(S.pop, homePop, 'nobody at home goes'); assert.doesNotThrow(() => dev.draw());
  clearTile(dev, S);
  assert.ok(dev.col.land('mire').includes(nb), 'every threat gone: the tile is the colony\'s'); assert.ok(S.xw.mire.charted[nb], 'and charted, as a crew would have it');
  assert.deepEqual([...S.owned].sort(), homeOwned.sort(), 'the home world\'s land is as it was');
  assert.ok(S.log.some(l => /On Mirewater · Every threat on this .* is gone\. It's yours\./.test(l)), 'the feed says where');
  dev.act('leave'); assert.equal(S.exp, null); assert.equal(dev.view(), 'away'); assert.equal(dev.col.awk(), 'mire', 'back to the colony');
  dev.sel(nb); assert.match(text(dev.panel()), /Scav Camp/, 'its own land now: build on it'); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('a colony\'s squad can beat a Spire\'s Warden there: the Spire is held, it teaches, and that world can be cracked', () => {
  const { dev, S } = base(); const B = colony(dev, S, 'mire'); rich(S); S.h.secret = true;
  const T = dev.col.tiles('mire'), spire = T.findIndex(t => t.five && t.n.some(n => T[n].b !== 'sea' && !dev.col.busy('mire', n)));
  const nb = T[spire].n.find(n => T[n].b !== 'sea' && !dev.col.busy('mire', n)); B.land.push(nb);   // its land runs up to the Spire
  dev.col.go('mire'); dev.sel(spire); let p = text(dev.panel()); assert.match(p, /A Spire, with its Warden at the door/); assert.match(p, /Send a squad/);
  assert.equal(dev.ark.crackSpire('mire'), undefined, 'not yet');
  const n0 = B.people.length, l0 = S.k.lessons | 0, sc0 = S.res.scrap;
  dev.act('explore'); assert.equal(S.exp.col, 'mire'); assert.ok(dev.map().pois.some(q => q.type === 'threat' && q.t === 'warden'), 'its Warden waits'); clearTile(dev, S);
  assert.equal(dev.ark.crackSpire('mire'), spire, 'the Spire counts for the crack'); assert.ok(dev.ark.keys().includes('mire'));
  assert.equal(S.k.lessons | 0, l0 + 1, 'it holds a lesson'); assert.equal(B.people.length, n0 + 1, 'the stranger guarding it joins the colony'); assert.ok(S.res.scrap >= sc0 + 120, 'its cache');
  dev.act('leave'); dev.sel(spire); assert.match(text(dev.panel()), /Your Spire: its Warden is beaten\. The ark can crack this world/);
});

test('a planet held out in the atlas works the same: its own land and maps, its squad clears them, its Spire can be cracked', () => {
  const { dev, S, A } = base(); rich(S);
  const P = dev.fleet.all().find(x => x.terrain && x.terrain.kind !== 'giant' && x.terrain.spire && dev.col.tiles(x.key).length) ||
            dev.fleet.all().find(x => x.terrain && x.terrain.kind !== 'giant' && dev.col.tiles(x.key).length);
  assert.ok(P, 'a planet to settle');
  S.pl = { [P.key]: { own: true, people: 6, b: {}, at: 0 } }; dev.cave.wfound(P.key); const B = S.cbs['w:' + P.key]; assert.ok(B, 'a bunker on it');
  B.people.push({ id: 9200, name: 'Wren', sk: 'scav', lv: 2, tr: 'calm' }, { id: 9201, name: 'Ash', sk: 'scav', lv: 2, tr: 'calm' }); dev.run(0.01);
  const nb = frontier(dev, P.key); dev.col.go(P.key); dev.sel(nb); assert.match(text(dev.panel()), /Send a squad/);
  dev.act('explore'); assert.equal(S.exp.col, P.key); const M = dev.map(); assert.ok(M && M.pois.length, 'a map of its own');
  clearTile(dev, S); assert.ok(dev.col.land(P.key).includes(nb), 'the tile is the colony\'s'); dev.act('leave'); assert.equal(dev.view(), 'away');
  if (P.terrain.spire) {
    const T = dev.col.tiles(P.key), sp = T.findIndex(t => t.pent && t.n.some(n => T[n].b !== 'sea'));
    B.land.push(T[sp].n.find(n => T[n].b !== 'sea')); dev.sel(sp); dev.act('explore'); assert.equal(S.exp.col, P.key); clearTile(dev, S); dev.act('leave');
    assert.equal(dev.ark.crackSpire(P.key), sp, 'its Spire counts for the crack'); assert.ok(dev.ark.keys().includes(P.key));
  }
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('one squad goes out at a time, whichever world it is on', () => {
  const { dev, S } = base(); colony(dev, S, 'mire'); rich(S);
  const T = dev.home(), h = [...S.owned].flatMap(i => T[i].n).find(j => T[j].b !== 'sea' && !T[j].pent && !S.owned.has(j));
  S.seen.add(h); dev.setView('surface'); dev.sel(h); dev.act('explore'); assert.ok(S.exp && !S.exp.col, 'a squad out at home');
  const home = S.exp; dev.col.go('mire'); dev.sel(frontier(dev, 'mire')); dev.act('explore'); assert.equal(S.exp, home, 'the colony can\'t send one too');
});

test('a colony\'s squad out on its land is saved and picked up again', () => {
  const storage = new Map(); { const { dev, S } = base(storage); colony(dev, S, 'mire'); rich(S); dev.col.go('mire'); dev.sel(frontier(dev, 'mire')); dev.act('explore'); assert.equal(S.exp.col, 'mire'); }   // sending it out saves
  const { dev, A } = boot(storage), S = dev.S(); assert.ok(S.exp && S.exp.col === 'mire', 'still out on Mirewater'); assert.equal(dev.view(), 'map');
  assert.ok(dev.map().pois.length); assert.doesNotThrow(() => { dev.draw(); dev.run(0.5); }); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('every bunker grows by one rule: with a free bed and food and water to spare, a working nursery raises a child who joins you', () => {
  const { dev, S } = base(); const B = colony(dev, S, 'cinder', 0); rich(S);
  assert.equal(B.people.length, 2); dev.run(200); assert.equal(B.people.length, 2, 'nobody lives on Cinderfall to walk in, and there\'s no tower or nursery');
  dev.cave.go('w:cinder'); dev.cave.pick('0,5'); let p = text(dev.panel()); assert.match(p, /Nursery/); dev.cave.act('room:nursery'); dev.run(0.01);
  const I = dev.cave.info('w:cinder'); assert.equal(I.nurs, 1, 'the nursery runs, with someone looking after it');
  dev.run(60); assert.equal(B.people.length, 3, 'a child grew up and joined the colony'); assert.ok(S.log.some(l => /grew up in the nursery of your colony on Cinderfall/.test(l)));
  // no free bed, no child
  const fill = I.cap - B.people.length; for (let n = 0; n < fill; n++) B.people.push({ id: 9300 + n, name: 'Bed' + n, sk: 'eng', lv: 1, tr: 'calm' }); const full = B.people.length;
  dev.run(120); assert.equal(B.people.length, full, 'every bed taken: nobody new');
});

test('the home bunker\'s nursery works the same way, beside the walk-ins and the radio', () => {
  const { dev, S } = base(); rich(S); S.ug['0,4'] = S.ug['0,4'] || { d: 1 };
  S.ug['0,3'] = { d: 1, room: 'nursery' }; S.ug['0,5'] = { d: 1, room: 'gen' }; S.order.push('u:0,3', 'u:0,5');
  for (let n = 0; n < 4; n++) { S.ug['1,' + n] = { d: 1, room: 'bunks' }; S.order.push('u:1,' + n); } dev.run(0.01);
  assert.equal(dev.E().nurs, 1, 'the nursery runs'); assert.ok(dev.E().cap > S.pop, 'with beds to spare');
  dev.run(90); assert.ok(S.log.some(l => /grew up in the nursery and joins you/.test(l)), 'a child grew up at home');
});

test('the ark can crack a planet out in the atlas whose Spire your colony holds: it breaks on screen, and you land in a new galaxy', () => {
  const { dev, S, A } = readyToCrack(); rich(S);
  const P = dev.fleet.all().find(x => x.terrain && x.terrain.kind !== 'giant' && x.terrain.spire && dev.col.tiles(x.key).length); assert.ok(P);
  S.pl = Object.assign(S.pl || {}, { [P.key]: { own: true, people: 6, b: {}, at: 0 } }); dev.cave.wfound(P.key); const B = S.cbs['w:' + P.key]; assert.ok(B);
  B.people.push({ id: 9400, name: 'Kit', sk: 'scav', lv: 3, tr: 'calm' }, { id: 9401, name: 'Rue', sk: 'scav', lv: 3, tr: 'calm' }); dev.run(0.01);
  const T = dev.col.tiles(P.key), sp = T.findIndex(t => t.pent && t.n.some(n => T[n].b !== 'sea')); B.land.push(T[sp].n.find(n => T[n].b !== 'sea'));
  dev.col.go(P.key); dev.sel(sp); dev.act('explore'); clearTile(dev, S); dev.act('leave'); assert.equal(dev.ark.crackSpire(P.key), sp);
  dev.setView('surface'); dev.orbit.tileSel([...S.owned].find(i => S.bld[i] === 'bunker')); let h = dev.panel();
  assert.match(h, new RegExp('data-act="crk:' + P.key + '"')); dev.act('crk:' + P.key); assert.equal(dev.ark.target(), P.key);
  assert.match(text(dev.panel()), new RegExp('A Spire charted on ' + P.name + ' for the coupling'));
  const pf = dev.ark.pre(); assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
  dev.act('harvest-arm'); assert.match(text(dev.panel()), new RegExp(P.name + ' cracks'));
  dev.act('harvest-go'); assert.equal(S.h.crack.w, P.key); assert.match(S.log[0], new RegExp('The ark leaves orbit for ' + P.name));
  assert.match(dev.panel(), new RegExp(P.name + ' is breaking')); assert.doesNotThrow(() => dev.draw(), 'the breaking world draws');
  dev.run(10); const N = dev.S(); assert.equal(N.world, 1, 'landfall in a new galaxy');
  assert.match(N.log.find(x => /Landed on /.test(x)) || '', new RegExp(P.name + ' is a galaxy behind you')); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

// Ashen Sphere: every bunker is the home bunker's map (owner, 15 Dec 2026: "how do I build on mireworld like we need a
// way to start a new bunker / and bunker maps functionality should work like the main bunker they are 2 different kind of
// maps rn it should be uniform", and "the new world bunker and the bunkers you can start in caves should be uniform like
// this they don't need to be able to make the rocket or be as big but they should look the same"). A cave bunker and a
// bunker on another planet are drawn and run by the home bunker's own code, six rows deep, with no silo and no fuel plant.
// A crew that lands on another planet can dig one in; so can a planet you hold, from the Fleet tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, readyToCrack, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function base() { const b = boot(); readyBase(b.dev); const S = b.dev.S(); S.res = { scrap: 3000, water: 900, food: 900 }; S.pop = Math.max(S.pop, 14); b.dev.run(0.01); return { ...b, S, T: b.dev.home() }; }
function caveTile(dev, S, T) {
  const i = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.owned.has(j) && S.bld[j] !== 'bunker' && dev.genMap(j).pois.some(p => p.type === 'cave'));
  S.owned.add(i); S.seen.add(i); dev.setView('surface'); dev.sel(i); dev.act('walk'); const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length); dev.act('leave');
  dev.setView('surface'); dev.sel(i); return i;
}
const open = cb => Object.keys(cb.ug).filter(k => cb.ug[k].d && !cb.ug[k].room && !k.endsWith(',4'));
// a crew down on another world
function landOn(dev, S, w, n) {
  const crew = S.people.splice(0, n); S.pop = S.people.length; const A = dev.away(w), site = A.findIndex(t => t.b !== 'msea' && !t.pent);
  S.x = { w, phase: 'orbit', t: 0, total: 30, crew, steps: 60, hold: { scrap: 0, water: 0, food: 0 }, cap: 400, notes: [], site: -1, hurt: 0, boost: -1,
    paid: { parts: 0, rations: {}, fuel: 0 }, veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
  dev.run(0.01); dev.setView('away'); dev.sel(site); dev.act('land'); assert.equal(S.x.phase, 'landed'); return { A, site };
}

test('a cave bunker is the home bunker\'s map: the same panel, rooms and rules, six rows deep, with no silo and no fuel plant', () => {
  const { dev, S, T, A } = base(); S.h.secret = true; const i = caveTile(dev, S, T); dev.cave.found(i); const cb = S.cbs[i];
  dev.cave.pick(open(cb)[0]); let p = text(dev.panel());
  assert.match(p, /Row \d+ · \d+ m down · (Topsoil|Clay)/, 'a row, its depth and its layer, as at home'); assert.match(p, /Open space/);
  for (const n of ['Bunks', 'Water Pump', 'Hydroponics', 'Generator', 'Furnace', 'Workshop', 'Storage', 'Freezer', 'Med Bay', 'Radio Room', 'Lab']) assert.ok(p.includes(n), n);
  assert.doesNotMatch(p, /Electrolysis Plant/, 'no rocket fuel down here');
  // its shaft is a shaft (the silo for the rocket is the home bunker's): dug from the top, one row at a time
  dev.cave.pick('0,4'); p = text(dev.panel()); assert.match(p, /The cave mouth/); assert.doesNotMatch(p, /The silo/);
  dev.cave.pick('1,4'); p = text(dev.panel()); assert.match(p, /Extend the shaft one row down/); assert.doesNotMatch(p, /silo/i);
  dev.cave.pick('5,4'); assert.match(text(dev.panel()), /Dig the shaft above this first/);
  assert.equal(dev.cave.dig(6, 4), 'far', 'nothing past six rows'); dev.draw(); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
  // a chip for each bunker, and the bunker as a whole folded under its summary
  p = text(dev.panel()); assert.match(p, /Home Cave \d+/); assert.match(p, /This bunker 2 of 2 beds/);
  // the home bunker is as it was: twelve rows and its silo
  S.ug['0,4'] = { d: 1 }; dev.act('cb:home'); assert.equal(dev.cave.at(), ''); dev.selU('0,4'); assert.match(text(dev.panel()), /The silo/); dev.selU('11,4'); assert.match(text(dev.panel()), /Row 12/);
  assert.doesNotThrow(() => dev.draw());
});

test('old cave bunkers move over once: the mouth onto the shaft, pools into water seams, and a room in the way is paid back', () => {
  const { dev, S, T } = base(); const i = caveTile(dev, S, T);
  // a cave bunker as an older save has it: seven columns, the mouth in column 3, a pool, and a workshop where the shaft now runs
  S.cbs = { [i]: { ug: { '0,3': { d: 1 }, '1,3': { d: 1, room: 'shop' }, '1,2': { d: 1, pool: 1, room: 'pump' }, '2,2': { d: 1, vein: 'iron', left: 12 }, '0,4': { d: 1, room: 'bunks' }, '1,1': { d: 1 } },
    order: ['0,4', '1,2', '1,3'], people: S.people.splice(0, 2), dig: { k: '2,1', left: 3, total: 9 } } }; S.pop = S.people.length;
  S.k.cbOld = { [S.world + ':99']: { '0,3': { d: 1 }, '1,2': { d: 1, pool: 1 } } };
  const save = JSON.parse(JSON.stringify(dev.ser())), b2 = boot(new Map([['ashen-sphere-v9', JSON.stringify({ ...save, saved: Date.now() })]]));
  const S2 = b2.dev.S(); b2.dev.run(0.01); const cb = S2.cbs[i];
  assert.equal(cb.v, 2); assert.equal(cb.kind, 'cave'); assert.ok(cb.ug['0,4'].d && !cb.ug['0,4'].room, 'the mouth is the top of the shaft');
  assert.equal(cb.ug['1,3'].room, 'pump'); assert.equal(cb.ug['1,3'].f, 'aquifer', 'the pool is a water seam'); assert.ok(!('pool' in cb.ug['1,3']));
  assert.equal(cb.ug['0,5'].room, 'bunks'); assert.equal(cb.ug['2,3'].vein, 'iron'); assert.equal(cb.ug['2,3'].left, 12); assert.ok(cb.ug['1,2'].d);
  assert.ok(cb.ug['1,4'].d && !cb.ug['1,4'].room, 'the workshop where the shaft runs is gone');
  assert.equal(JSON.stringify(cb.order), JSON.stringify(['0,5', '1,3'])); assert.equal(cb.dig.k, '2,2', 'the dig going on moves too');
  assert.ok(S2.log.some(x => /The cave bunker under tile \d+ now has a shaft down the middle, like the home bunker\. The workshop in its way was taken apart: 100 scrap back/.test(x)));
  assert.equal(cb.people.length, 2, 'its people stay'); b2.dev.run(0.01); assert.ok(b2.dev.cave.info(i).on.has('1,3') || b2.dev.cave.info(i).paused.has('1,3'), 'the pump is counted');
  b2.dev.setView('surface'); b2.dev.sel(i); b2.dev.act('cb:open'); assert.equal(b2.dev.view(), 'below'); assert.doesNotThrow(() => b2.dev.draw());
  // a remembered old cave is moved over when it's settled again
  S2.owned.add(99); const d2 = b2.dev; assert.ok(d2.S().k.cbOld[S2.world + ':99']);
});

test('a crew that lands on another planet can start a bunker there: two stay, and it runs like the home bunker', () => {
  const { dev, S, A } = base(); const { site } = landOn(dev, S, 'mire', 3);
  dev.setView('away'); dev.sel(site); let p = text(dev.panel()); assert.match(p, /Start a bunker here/); assert.match(p, /2 of the crew stay/);
  const sc = S.res.scrap; dev.act('cb:wfound:mire'); const B = S.cbs['w:mire'];
  assert.ok(B, 'a bunker on Mirewater'); assert.equal(B.kind, 'world'); assert.equal(B.people.length, 2); assert.equal(S.x.crew.length, 1, 'one flies the ship home'); assert.equal(S.res.scrap, sc - 150);
  assert.equal(dev.view(), 'below'); assert.equal(dev.cave.at(), 'w:mire'); assert.match(text(dev.panel()), /The bunker on Mirewater · 2 people/);
  assert.ok(B.ug['0,4'].d && B.ug['0,3'].room === 'bunks' && B.ug['0,5'].d, 'it starts like the home bunker\'s hatch'); assert.match(S.log[0], /A bunker on Mirewater: .* stay behind and dig in/);
  dev.cave.pick('0,4'); assert.match(text(dev.panel()), /The hatch/); assert.doesNotThrow(() => dev.draw(), 'it draws, with Mirewater above it'); assert.equal(dev.cave.look('w:mire').style, 'bog');
  // fit it out like the home bunker: a generator, then dig and fit a workshop; it runs on its own power and people
  rich(S); dev.cave.pick('0,5'); dev.cave.act('room:gen'); dev.cave.pick('0,6'); assert.equal(dev.cave.dig(0, 6), null); dev.cave.act('dig'); dev.run(20); assert.ok(B.ug['0,6'].d, 'dug');
  const sc0 = dev.E().sc; dev.cave.pick('0,6'); dev.cave.act('room:shop'); dev.run(0.01); const I = dev.cave.info('w:mire');
  assert.ok(I.on.has('0,5') && I.on.has('0,6'), 'the generator and the workshop run'); assert.ok(I.who.get('0,6'), 'someone works it'); assert.ok(dev.E().sc > sc0, 'its scrap comes to your stores');
  // its rock holds Mirewater's veins
  const kinds = new Set(); for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) { const v = dev.cave.vein('w:mire', r, c); if (v) kinds.add(v); }
  assert.ok(kinds.has('gel') && [...kinds].every(k => ['bone', 'gel', 'copper', 'iron'].includes(k)), [...kinds].join());
  // back up: to the crew on Mirewater; the bunker is in Places and on the system map
  dev.cave.act('up'); assert.equal(dev.view(), 'away'); assert.equal(dev.cave.at(), '');
  dev.sel(site); p = text(dev.panel()); assert.match(p, /Your bunker is dug in here/); assert.match(p, /Go into the bunker/); assert.doesNotMatch(p, /Start a bunker here/);
  dev.uix.setTab('places'); p = text(dev.panel()); assert.match(p, /Bunker on Mirewater/); dev.act('wh:bk:w:mire'); assert.equal(dev.view(), 'below'); assert.equal(dev.cave.at(), 'w:mire');
  dev.emp.body('mire'); assert.match(text(dev.emp.stars()), /Your bunker is dug in here: 2 people live in it/);
  dev.emp.body('cinder'); assert.match(text(dev.emp.stars()), /Land a crew here, or hold the planet, and you can dig a bunker of your own/);
  // the Guide says how; the achievement for it
  dev.uix.setTab('guide'); dev.act('help:bunkers'); p = text(dev.panel()); assert.match(p, /Every bunker works the same way/); assert.match(p, /Start a bunker here/); assert.match(p, /Dig a bunker/);
  assert.ok(dev.ach.tick().map(a => a.k).includes('dugin'), 'Dug in');
  // its people are on the People tab
  dev.uix.setTab('people'); assert.match(text(dev.panel()), /in the bunker on Mirewater · works the (generator|workshop)/);
  // and it saves
  const save = JSON.parse(JSON.stringify(dev.ser())), b2 = boot(new Map([['ashen-sphere-v9', JSON.stringify({ ...save, saved: Date.now() })]]));
  b2.dev.run(0.01); assert.equal(b2.dev.S().cbs['w:mire'].people.length, 2); b2.dev.cave.go('w:mire'); assert.doesNotThrow(() => b2.dev.draw()); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('one bunker to a planet; a lone crew member can\'t stay; a planet you hold gets one from the Fleet tab, its people going out on a supply run', () => {
  const { dev, S } = base();
  assert.match(dev.cave.why('mire'), /Land a crew there, or hold the planet/);
  landOn(dev, S, 'glass', 1); assert.match(dev.cave.why('glass'), /Someone has to fly the ship home/); dev.act('cb:wfound:glass'); assert.ok(!(S.cbs || {})['w:glass'], 'not with one aboard');
  S.pl = { mire: { own: true, people: 6, b: {}, at: 0 } }; dev.uix.setTab('fleet'); dev.act('fold:pl:mire:0'); let h = dev.panel(); assert.match(h, /data-act="cb:wfound:mire"(?![^>]*disabled)/);
  const pop = S.pop; dev.act('cb:wfound:mire'); const B = S.cbs['w:mire']; assert.ok(B); assert.equal(B.people.length, 2); assert.equal(S.pop, pop - 2, 'two people from home');
  assert.match(S.log[0], /go out on the next supply run/); assert.equal(dev.view(), 'below'); assert.equal(dev.uix.tab(), 'here', 'the bunker shows');
  dev.uix.setTab('fleet'); assert.match(dev.panel(), /data-act="cb:go:w:mire"/); assert.match(dev.cave.why('mire'), /You have a bunker there/);
  // people go and come back as they do for a cave bunker
  dev.cave.go('w:mire'); rich(S); dev.cave.pick('0,5'); dev.cave.act('room:bunks'); dev.run(0.01); dev.act('fold:bk:0'); const p = text(dev.panel());
  assert.match(p, /Send someone On the next supply run/); dev.cave.act('send'); assert.equal(B.people.length, 3); assert.match(S.log[0], /goes out to the bunker on Mirewater/);
  dev.cave.act('recall'); assert.equal(B.people.length, 2);
  // abandon it: back to the system map, and it can be dug again
  dev.cave.act('quit'); dev.cave.act('quitgo'); assert.ok(!S.cbs['w:mire']); assert.match(S.log[0], /Abandoned the bunker on Mirewater/); assert.notEqual(dev.view(), 'below');
  assert.equal(dev.cave.why('mire'), '', 'it can be dug again');
});

test('a world that cracks takes its bunker (its people come home first); when home cracks, a bunker on a planet that stays carries on', () => {
  { // Glasswind cracks: the bunker there empties into the home colony, which carries on; Mirewater's stays as it is
    const { dev, S } = readyToCrack(), A = dev.ark;
    S.pl = { glass: { own: true, people: 4, b: {}, at: 0 }, mire: { own: true, people: 4, b: {}, at: 0 } }; rich(S); dev.cave.wfound('glass'); rich(S); dev.cave.wfound('mire'); dev.cave.go('');
    const gp = S.cbs['w:glass'].people.map(p => p.id); assert.equal(gp.length, 2);
    const G = dev.away('glass'), gs = G.findIndex(t => t.pent); S.xw = S.xw || {}; S.xw.glass = { charted: { [gs]: 1 }, maps: {}, caves: {}, visits: 1, gifts: 0 };
    dev.act('crk:glass'); rich(S); dev.act('harvest-arm'); dev.act('harvest-go'); assert.ok(S.h.crack && S.h.crack.w === 'glass'); dev.run(10);
    const N = dev.S(), home = N.emp.find(w => w.save); assert.ok(home, 'home carries on');
    assert.ok(!home.save.cbs['w:glass'], 'the bunker on Glasswind is gone'); assert.ok(gp.every(id => home.save.people.some(p => p.id === id)), 'its people came home');
    assert.equal(home.save.cbs['w:mire'].people.length, 2, 'the one on Mirewater stays');
  }
  { // home cracks (for the rebellion, the only way it can): the bunker on Mirewater carries on, and sends what it can spare
    const { dev, S } = readyToCrack(); dev.side.join('rebel');
    const G = dev.away('glass'); S.h.base = { w: 'glass', i: G.findIndex(t => t.b !== 'msea' && !t.pent), at: 0 }; S.owned.add(dev.home().findIndex(t => t.pent));
    S.pl = { mire: { own: true, people: 4, b: {}, at: 0 } }; rich(S); dev.cave.wfound('mire'); rich(S); S.cbs['w:mire'].ug['0,6'] = { d: 1 }; dev.cave.pick('0,5'); dev.cave.act('room:gen'); dev.cave.pick('0,6'); dev.cave.act('room:pump'); dev.run(0.01); dev.cave.go('');
    const kept = dev.cave.keep(); assert.equal(kept.length, 1); assert.equal(kept[0].name, 'Your bunker on Mirewater'); assert.equal(kept[0].people, 2); assert.ok(kept[0].rates.wa > 0, 'its pump sends water');
    rich(S); const pf = dev.ark.pre(); assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
    dev.act('harvest-arm'); dev.act('harvest-go'); dev.run(10); const N = dev.S(); assert.equal(N.world, 1);
    const e = N.emp.find(w => w.id === 'bk:mire'); assert.ok(e && e.base, 'in your worlds, sending supplies'); assert.equal(e.people, 2); assert.ok(N.emp.some(w => w.id === 'rb'), 'and the rebels\' base');
    assert.ok(N.log.some(x => /Your settlements? on Mirewater carr/.test(x)));
  }
});

test('folded sections remember being open, across a reload', () => {
  const { dev, S, T, storage } = base(); const i = caveTile(dev, S, T); dev.cave.found(i);
  assert.doesNotMatch(text(dev.panel()), /Abandon this bunker/, 'folded at first'); dev.act('fold:bk:0'); assert.match(text(dev.panel()), /Abandon this bunker/);
  assert.match(dev.panel(), /data-act="fold:bk:1" aria-expanded="true"/);
  const b2 = boot(storage); b2.dev.run(0.01); b2.dev.cave.go(String(i)); assert.match(text(b2.dev.panel()), /Abandon this bunker/, 'still open after a reload');
  b2.dev.act('fold:bk:1'); assert.doesNotMatch(text(b2.dev.panel()), /Abandon this bunker/, 'and it folds again');
});

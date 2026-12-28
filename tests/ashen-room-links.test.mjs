// Ashen Sphere: linked rooms and room combos (owner, 28 Dec 2026: "rooms should give bonus and link 2x2 4x4 of the same room
// type that makes sense storage, water, food, workshop, lab, freezer, furnace ect.", and "having combinations next to each
// other unlock things like a workshop next to a lab could decrease repair cost if you add a radio next to it it could
// automatically repair gear/facilities"). Four of a room in a 2x2 square do half again as much, sixteen in a 4x4 double;
// different rooms that touch, both running, work together. Every bunker runs the same rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg + ': ' + a + ' vs ' + b);
// a base where everyone works the same (no skill or trait bonuses), so rooms can be compared exactly
function base(n = 30, storage) {
  const b = boot(storage); readyBase(b.dev); const { dev } = b, S = dev.S(); rich(S); S.pop = n; dev.run(0.01);
  for (const p of S.people) { p.sk = 'scav'; p.lv = 1; p.tr = 'calm'; delete p.kin; }
  dev.run(0.01); return { ...b, S, T: dev.home() };
}
// the home bunker's rooms, and nothing else, as given; the generators sit apart so they don't link
const GENS = { '6,6': 'gen', '6,8': 'gen', '8,6': 'gen', '8,8': 'gen', '10,6': 'gen', '10,8': 'gen' };
function layout(dev, S, rooms, gens = GENS) {
  for (const k of Object.keys(S.ug)) if (S.ug[k].room) { delete S.ug[k].room; delete S.ug[k].wreck; }
  S.order = S.order.filter(id => typeof id !== 'string' || !id.startsWith('u:'));
  for (const [k, room] of Object.entries({ ...gens, ...rooms })) { S.ug[k] = { d: 1, room }; S.order.push('u:' + k); }
  dev.run(0.01); return dev.E();
}
const cells = (r0, c0, n, m, room) => { const o = {}; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) o[(r0 + i) + ',' + (c0 + j)] = room; return o; };
const SPREAD = room => ({ '1,0': room, '1,2': room, '3,0': room, '3,2': room });   // four apart: no row, no block

test('four of a room in a 2x2 square link up for half again as much, sixteen in a 4x4 double, and the row bonus still counts', () => {
  const { dev, S, A } = base();
  // storage: more room in the stores
  const s0 = layout(dev, S, {}).store, sA = layout(dev, S, SPREAD('store')).store, sB = layout(dev, S, cells(1, 0, 2, 2, 'store')).store, s4 = layout(dev, S, cells(1, 0, 4, 4, 'store')).store;
  const per = (sA - s0) / 4; assert.ok(per > 0);
  near(sB - s0, 4 * per * 1.5, 'a 2x2 of storage holds half again as much'); near(s4 - s0, 16 * per * 2, 'a 4x4 holds double');
  let L = dev.E().links; assert.equal(L.blk.get('2,2'), 4); assert.equal(L.reg.length, 1, 'one linked region'); assert.equal(L.reg[0].n, 4);
  // water pumps: three in a row +30% each, a 2x2 +50% each
  const w0 = layout(dev, S, {}).home.wa, wA = layout(dev, S, SPREAD('pump')).home.wa, wRow = layout(dev, S, { '1,0': 'pump', '1,1': 'pump', '1,2': 'pump', '3,0': 'pump' }).home.wa, wB = layout(dev, S, cells(1, 0, 2, 2, 'pump')).home.wa;
  const pw = (wA - w0) / 4; assert.ok(pw > 0, 'the pumps run');
  near(wRow - w0, pw * (3 * 1.3 + 1), 'three in a row: +30% each'); near(wB - w0, pw * 4 * 1.5, 'a 2x2 beats the row: +50% each');
  L = dev.E().links; assert.deepEqual([...L.blk.values()], [2, 2, 2, 2]);
  // generators: more power each
  const p0 = layout(dev, S, {}, {}).power.supply, pA = layout(dev, S, SPREAD('gen'), {}).power.supply, pB = layout(dev, S, cells(1, 0, 2, 2, 'gen'), {}).power.supply;
  near(pB - p0, (pA - p0) * 1.5, 'a 2x2 of generators gives half again as much power');
  // bunks: more beds; nurseries: children half again as fast; a med bay block: people hold on three times as long
  const c0 = layout(dev, S, {}).cap, cA = layout(dev, S, SPREAD('bunks')).cap, cB = layout(dev, S, cells(1, 0, 2, 2, 'bunks')).cap;
  near(cB - c0, (cA - c0) * 1.5, 'a 2x2 of bunks sleeps half again as many');
  near(layout(dev, S, cells(1, 0, 2, 2, 'nursery')).nurs, 6, 'four linked nurseries raise children like six');
  assert.equal(layout(dev, S, SPREAD('med')).medHold, 2); assert.equal(layout(dev, S, cells(1, 0, 2, 2, 'med')).medHold, 3, 'a med bay block: three times as long');
  // a radio block calls survivors in like a radio tower
  const t0 = layout(dev, S, SPREAD('radio')).towers, tB = layout(dev, S, cells(1, 0, 2, 2, 'radio')).towers; near(tB - t0, 1, 'like one radio tower');
  // a wrecked room breaks the link
  layout(dev, S, cells(1, 0, 2, 2, 'store')); S.ug['1,1'].wreck = 1; dev.run(0.01); assert.equal(dev.E().links.blk.size, 0, 'wrecked: no block');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('furnaces in a block heat more for less scrap; freezers keep more; and the panel says so', () => {
  const { dev, S } = base(6);
  // a cold night, few people, no generators: the furnaces have work to do
  const night = (() => { let t0 = S.t, lo = null; for (let k = 0; k < 90; k += 3) { S.t = t0 + k; dev.run(0.001); if (!lo || dev.E().tOut < lo.v) lo = { v: dev.E().tOut, t: S.t }; } return lo.t; })();
  const at = rooms => { layout(dev, S, rooms, {}); S.t = night; dev.run(0.001); return { ...dev.E() }; };
  const none = at({}), A = at(SPREAD('furnace')), B = at(cells(1, 0, 2, 2, 'furnace'));
  assert.ok(A.heatUse > 0 && A.heatUse < 1, 'the furnaces are working');
  assert.ok(Math.abs(A.temp - B.temp) < 1e-9, 'the same warmth');
  near(B.heatUse, A.heatUse / 1.5, 'linked, each works a third less hard'); assert.ok(B.sc > A.sc, 'so less scrap burns');
  assert.ok(none.sc > A.sc);
  // freezers: a 2x2 keeps half again as much food fresh each
  const fA = layout(dev, S, SPREAD('freezer')).frozen, fB = layout(dev, S, cells(1, 0, 2, 2, 'freezer')).frozen; near(fB, fA * 1.5, 'linked freezers keep half again as much');
  // the panel: the block and what it does; the row line gives way to it
  dev.setView('below'); layout(dev, S, cells(1, 0, 2, 2, 'pump')); dev.selU('1,1'); let p = text(dev.panel());
  assert.match(p, /Pumping Station: four Water Pumps made one big room\. Half again as much water from each room in it\./); assert.doesNotMatch(p, /in a row: \+15%/);
  assert.match(p, /Works with: Irrigation \(a Water Pump next to Hydroponics or an Algae Vat\)/);
  // an open space next to three pumps: the pump button says it links a block
  S.ug['2,1'] = { d: 1 }; S.order = S.order.filter(x => x !== 'u:2,1'); dev.run(0.01); dev.selU('2,1'); p = text(dev.panel());
  assert.match(p, /four in a square make one big room/); assert.match(dev.panel(), /data-act="room:pump"[^>]*>(?:(?!<\/button>).)*links a 2x2 block/s);
  assert.doesNotThrow(() => dev.draw(), 'the bunker draws with its frames');
});

test('combos: water and warmth for farms, a cold store, a heat exchanger, a sick bay, a maternity ward, an ore line, a fuel line', () => {
  const { dev, S, A } = base();
  // irrigation: a pump next to hydroponics grows a quarter more food; a furnace next to it, a fifth more
  const f0 = layout(dev, S, { '2,2': 'pump', '4,2': 'furnace' }).home.fo;
  const fApart = layout(dev, S, { '2,0': 'hydro', '2,2': 'pump', '4,2': 'furnace' }).home.fo, fIrr = layout(dev, S, { '2,0': 'hydro', '2,1': 'pump', '4,2': 'furnace' }).home.fo;
  near(fIrr - f0, (fApart - f0) * 1.25, 'irrigation: a quarter more'); assert.ok(dev.E().links.fx.get('2,0').has('irrig'));
  const fHot = layout(dev, S, { '2,0': 'hydro', '2,2': 'pump', '3,0': 'furnace' }).home.fo;
  assert.equal(dev.E().plant, 1, 'a warm bunker'); near(fHot - f0, (fApart - f0) * 1.2, 'a hothouse: a fifth more');
  const fBoth = layout(dev, S, { '2,0': 'hydro', '2,1': 'pump', '3,0': 'furnace' }).home.fo; near(fBoth - f0, (fApart - f0) * 1.25 * 1.2, 'both at once');
  // a cold store: a freezer next to storage keeps twice as much fresh
  const kA = layout(dev, S, { '2,0': 'freezer', '2,2': 'store' }).frozen, kB = layout(dev, S, { '2,0': 'freezer', '2,1': 'store' }).frozen; near(kB, kA * 2, 'a cold store');
  // a maternity ward: a nursery next to a med bay raises children half again as fast
  near(layout(dev, S, { '2,0': 'nursery', '2,2': 'med' }).nurs, 1); near(layout(dev, S, { '2,0': 'nursery', '2,1': 'med' }).nurs, 1.5, 'a maternity ward');
  // a fuel line: the plant next to a pump uses half the water
  S.k.fuel = 0; const wP = layout(dev, S, { '2,2': 'pump' }).home.wa, wApart = layout(dev, S, { '2,0': 'fuel', '2,2': 'pump' }).home.wa, wLine = layout(dev, S, { '2,0': 'fuel', '2,1': 'pump' }).home.wa;
  assert.ok(wP - wApart > 0, 'the plant uses water'); near(wP - wLine, (wP - wApart) / 2, 'a fuel line: half the water');
  // a sick bay: a med bay next to bunks heals the squad twice as fast
  const heal = rooms => { layout(dev, S, rooms); S.wounded = 20; dev.run(1); return 20 - S.wounded; };
  const hA = heal({ '2,0': 'med', '2,2': 'bunks' }), hB = heal({ '2,0': 'med', '2,1': 'bunks' }); near(hB, hA * 2, 'a sick bay'); S.wounded = 0;
  // an ore line: a mine next to a workshop digs half again as fast
  const dig = rooms => { layout(dev, S, rooms); const c = S.ug['2,0']; c.vein = 'iron'; c.left = 100; c.mp = 0; const n0 = S.mats.iron | 0; dev.run(40); return (S.mats.iron | 0) - n0 + c.mp; };
  const dA = dig({ '2,0': 'mine', '2,2': 'shop' }), dB = dig({ '2,0': 'mine', '2,1': 'shop' }); assert.ok(dA > 0, 'the mine digs'); near(dB, dA * 1.5, 'an ore line');
  // a combo needs both rooms running: a pump with no power doesn't irrigate
  layout(dev, S, { '2,0': 'hydro', '2,1': 'pump' }, {}); const E = dev.E();
  if (!E.on.has('u:2,1')) assert.ok(!(E.links.fx.get('2,0') || new Set()).has('irrig'), 'a paused pump waters nothing');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('a heat exchanger: a furnace next to a running generator burns no scrap', () => {
  const { dev, S } = base(6);
  const night = (() => { let t0 = S.t, lo = null; for (let k = 0; k < 90; k += 3) { S.t = t0 + k; dev.run(0.001); if (!lo || dev.E().tOut < lo.v) lo = { v: dev.E().tOut, t: S.t }; } return lo.t; })();
  const at = rooms => { layout(dev, S, rooms, {}); S.t = night; dev.run(0.001); return { ...dev.E() }; };
  const apart = at({ '3,0': 'furnace', '3,2': 'gen' }), hx = at({ '3,0': 'furnace', '3,1': 'gen' });
  assert.ok(apart.heatUse > 0, 'the furnace has work to do'); near(apart.temp, hx.temp, 'the same warmth');
  assert.ok(hx.sc > apart.sc + 1e-6, 'and no scrap burned for it'); assert.ok(hx.links.fx.get('3,0').has('hx'));
});

test('a workshop next to a lab halves repairs; a radio room touching them repairs wrecks and worn gear on its own', () => {
  const { dev, S, A } = base(); rich(S);
  const i = [...S.owned].find(j => S.bld[j] === 'tank'); S.raid = S.raid || {}; S.raid.dmg = S.raid.dmg || {}; S.raid.dmg[i] = 1;
  layout(dev, S, { '2,0': 'shop', '2,2': 'lab' }); const full = dev.pol.wrecks()[0].scrap;
  layout(dev, S, { '2,0': 'shop', '2,1': 'lab' }); assert.ok(dev.E().bench, 'a repair bench'); const half = dev.pol.wrecks()[0].scrap;
  assert.ok(half >= Math.floor(full / 2) && half <= Math.ceil(full / 2), 'repairs cost half: ' + full + ' → ' + half);
  assert.ok(!dev.E().crew, 'no crew yet'); dev.run(12); assert.ok(S.raid.dmg[i], 'nobody repairs it on their own');
  // the panel tells you, and an empty space next to the bench offers the crew
  dev.setView('below'); dev.selU('2,0'); let p = text(dev.panel()); assert.match(p, /Repair Bench with the Lab to the right: repairs cost half everywhere/);
  S.ug['3,0'] = { d: 1 }; dev.run(0.01); dev.selU('3,0'); assert.match(dev.panel(), /data-act="room:radio"[^>]*>(?:(?!<\/button>).)*Repair Crew/s, 'the radio button says it would make a repair crew');
  // a radio room under the workshop: the repair crew
  layout(dev, S, { '2,0': 'shop', '2,1': 'lab', '3,0': 'radio' }); assert.ok(dev.E().crew, 'a repair crew');
  const sc0 = S.res.scrap; dev.run(11); assert.ok(!S.raid.dmg[i], 'it repaired the tank on its own'); assert.ok(S.res.scrap < sc0 + 30, 'and paid for it');
  assert.ok(S.log.some(l => /The repair crew fixed the .* on tile/.test(l)), 'the feed says so: ' + S.log[0]);
  // worn gear, under 70%: patched up at the bench price
  const g = 'steelarm'; assert.ok(dev.mats.gear().includes(g)); S.gear[g] = 1; S.wear = S.wear || {}; S.wear[g] = 40; dev.run(11); assert.equal(S.wear[g], 100, 'the crew patched up the gear');
  // stand it down: nothing more is repaired until it's back at work
  dev.selU('3,0'); p = text(dev.panel()); assert.match(p, /Repair Crew with the Workshop above: wrecks and worn gear get repaired on their own/); assert.match(p, /Stand the repair crew down/);
  dev.act('crew:off'); S.raid.dmg[i] = 1; dev.run(25); assert.ok(S.raid.dmg[i], 'stood down'); dev.act('crew:on'); dev.run(11); assert.ok(!S.raid.dmg[i], 'back at work');
  assert.doesNotThrow(() => dev.draw(), 'the studs draw'); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('a cave bunker links and combos the same way, and the Guide explains it', () => {
  const { dev, S, T, A } = base(); S.h.secret = true;
  const i = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.owned.has(j) && S.bld[j] !== 'bunker' && dev.genMap(j).pois.some(p => p.type === 'cave'));
  S.owned.add(i); S.seen.add(i); dev.setView('surface'); dev.sel(i); dev.act('walk'); const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length); dev.act('leave');
  dev.setView('surface'); dev.sel(i); rich(S); dev.cave.found(i); const cb = S.cbs[i]; assert.ok(cb);
  const put = (k, room) => { cb.ug[k] = { d: 1, room }; cb.order.push(k); };
  const st0 = dev.E().store; for (const k of ['1,0', '1,1', '2,0', '2,1']) put(k, 'store'); put('3,0', 'freezer'); dev.run(0.01);
  const I = dev.cave.info(String(i)); assert.equal(I.links.blk.get('1,1'), 2, 'a 2x2 in the cave bunker');
  assert.ok(dev.E().store - st0 > 4 * 200, 'more than four plain storage rooms: ' + (dev.E().store - st0));
  if (I.on.has('3,0')) assert.ok(I.links.fx.get('3,0').has('cold'), 'its freezer under the storage is a cold store');
  // inside it, the panel tells the same story
  dev.setView('below'); assert.equal(dev.cave.at(), String(i)); dev.selU('1,0'); assert.match(text(dev.panel()), /Warehouse: four Storage rooms made one big room\. Half again as much storage/);
  assert.doesNotThrow(() => dev.draw(), 'the cave bunker draws with its frame');
  dev.uix.setTab('guide'); dev.act('help:rooms'); const g = text(dev.panel()); assert.match(g, /Four of the same room filling a 2x2 square link up/); assert.match(g, /Repair Crew ?, a Radio Room touching a Repair Bench: wrecks and worn gear get repaired on their own/);
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('the repair crew sees to a colony\'s buildings too, and standing it down is kept after a reload', () => {
  const storage = new Map();
  { const { dev, S } = base(30, storage); rich(S);
    const crew = S.people.splice(0, 3); S.pop = S.people.length; const site = dev.col.home('mire');
    S.x = { w: 'mire', phase: 'orbit', t: 0, total: 30, crew, steps: 60, hold: { scrap: 0, water: 0, food: 0 }, cap: 400, notes: [], site: -1, hurt: 0, boost: -1,
      paid: { parts: 0, rations: {}, fuel: 0 }, veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
    dev.run(0.01); dev.setView('away'); dev.sel(site); dev.act('land'); dev.act('cb:wfound:mire'); S.x = null; dev.setView('surface'); dev.run(0.01);
    const W = dev.col.of('mire'); assert.ok(W, 'a colony on Mirewater'); const t = dev.col.land('mire').find(i => !W.sb[i]);
    W.sb[t] = 'camp'; W.so.push(t); W.sdmg[t] = 1; rich(S);
    layout(dev, S, { '2,0': 'shop', '2,1': 'lab', '3,0': 'radio' }); assert.ok(dev.E().crew);
    dev.run(11); assert.ok(!W.sdmg[t], 'the crew repaired the colony\'s camp'); assert.ok(S.log.some(l => /The repair crew fixed the scav camp on Mirewater/.test(l)), S.log[0]);
    dev.act('crew:off'); assert.equal(S.k.crewOff, true); }
  const { dev } = boot(storage), S = dev.S(); assert.equal(S.k.crewOff, true, 'still stood down after a reload');
});

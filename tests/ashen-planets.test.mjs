// Ashen Sphere: every planet can be visited, and you choose which one to crack. Cinderfall and Glasswind have land,
// creatures, finds, stories and codex finds of their own; a Spire Drive (opened by Mirewater's Spire marks) or the space
// elevator gets a ship there. The ark can crack home, or any world whose Spire the crew has charted: that world breaks,
// home is spared, and each choice throws the ark somewhere else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, readyBase } from './ashen-harness.mjs';

const page = readFileSync(new URL('../ashen-sphere.html', import.meta.url), 'utf8');
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);

test('Cinderfall and Glasswind have land, creatures, finds and stories of their own', () => {
  const { dev } = boot();
  const POOLS = {
    cinder: { looks: ['lava', 'ashflat', 'obsidian', 'slag', 'vent', 'spire'], th: ['cinderling', 'forgehound', 'slagback', 'haze', 'warden'], mats: ['iron', 'copper', 'powder'], ev: ['rig', 'vent', 'hotspring', 'birds', 'bones', 'lavafall'], lm: ['bores', 'lenses', 'slagcrete', 'sulfur', 'spire2'] },
    glass: { looks: ['ice', 'drift', 'crystal', 'iceshelf', 'rime', 'spire'], th: ['rimemite', 'howler', 'icewyrm', 'whiteout', 'warden'], mats: ['crystal', 'wire', 'copper'], ev: ['lander', 'aurora', 'crevasse', 'icecave', 'thaw', 'bones'], lm: ['icecore', 'tuning', 'coldstore', 'frostglass', 'spire3'] } };
  for (const [k, P] of Object.entries(POOLS)) {
    const A = dev.away(k); assert.equal(A.length, 642); assert.equal(A.filter(t => t.b === 'spire').length, 12, k + ': a Spire on every pentagon');
    const looks = new Set(A.map(t => t.look)); for (const l of P.looks) assert.ok(looks.has(l), k + ' has ' + l);
    assert.ok(!looks.has('reeds') && !looks.has('bog'), k + ' looks nothing like Mirewater');
    const th = new Set(), mats = new Set(), ev = new Set(), lm = new Set();
    for (let i = 0; i < A.length && (th.size < 4 || mats.size < 2 || ev.size < 4 || lm.size < 3); i++) {
      if (A[i].b === 'msea') continue; const M = dev.awayMap(k, i);
      for (const p of M.pois) { if (p.type === 'threat') th.add(p.t); if (p.type === 'cache' && p.mat) mats.add(p.mat); if (p.type === 'event') ev.add(p.e); if (p.type === 'landmark') lm.add(p.cx); }
    }
    for (const t of th) assert.ok(P.th.includes(t), k + ': ' + t + ' belongs there'); for (const m of mats) assert.ok(P.mats.includes(m), k + ': caches hold ' + m);
    for (const e of ev) assert.ok(P.ev.includes(e), k + ': story ' + e); for (const l of lm) assert.ok(P.lm.includes(l), k + ': landmark ' + l);
    assert.ok(th.size >= 3 && mats.size >= 2 && ev.size >= 3 && lm.size >= 2, k + ': enough variety');
    for (const t of P.th) if (t !== 'warden' && t !== 'haze' && t !== 'whiteout') assert.ok(dev.fight.FOES[t], t + ' has a body to fight with');
  }
});

test('the Spire Drive blueprint opens once Mirewater\'s Spire marks are home, and its codex finds pay off at home', () => {
  const { dev } = boot(); readyBase(dev); const S = dev.S();
  S.people[0].iq = 2; dev.run(0.01); dev.uix.setTab('research'); let p = text(dev.panel());
  assert.match(p, /Spire Drive/); assert.match(p, /needs Mirewater Spire marks \(from the Sunken Spire on Mirewater\)/);
  S.codex.found.push('spire1'); dev.run(0.01); p = text(dev.panel()); assert.doesNotMatch(p, /needs Mirewater Spire marks/);
  assert.match(dev.panel(), /data-act="bp:sdrive"(?![^>]*disabled)/, 'it can be researched');
  // codex finds from the new worlds change the economy at home
  const E0 = dev.E(); S.unl.icecore = 1; S.unl.tuning = 1; dev.run(0.01); const E1 = dev.E();
  if (E0.rsRate > 0) assert.ok(E1.rsRate > E0.rsRate * 1.15, 'research a fifth faster');
  // Cinderfall's Slag concrete halves what walls cost
  dev.def.tick(0.001); const i = [...S.owned].find(j => S.bld[j] !== 'bunker'); dev.uix.setTab('here'); dev.setView('surface'); dev.def.open(i);
  assert.match(text(dev.panel()), /blocks 1 hit every round · 30 scrap/); S.unl.slagcrete = 1; dev.def.open(i); assert.match(text(dev.panel()), /blocks 1 hit every round · 15 scrap/);
  assert.match(page, /const wallCost=lv=>/); assert.match(page, /U\.sulfur\?1\.25:1/); assert.match(page, /U\.coldstore\?\.5:1/); assert.match(page, /U\.frostglass\?1\.25:1/); assert.match(page, /bores\?1\.5:1/);
});

test('an expedition to Cinderfall: no landing on lava, no bell into it, a crew walks the ash', () => {
  const { dev, frame, A: AH } = boot(); const pad = readyBase(dev), S = dev.S();
  S.codex.found.push('spire1'); S.bp.push('sdrive'); S.k.ship.engine = 'sdrive'; S.k.dest = 'cinder'; S.veh.bell = 1; S.k.veh = 'bell';
  dev.setView('surface'); dev.sel(pad); const crewIds = S.people.slice(0, 2).map(p => p.id); S.k.crew = []; S.k.crewTouched = true;
  for (const id of crewIds) dev.act('xc:' + id); dev.act('xr:+'); S.res.scrap = 3000; S.res.food = 400; S.res.water = 400; S.k.fuel = 400; dev.run(0.01);
  dev.sel(pad); assert.doesNotMatch(dev.panel(), /✗/, 'every check green: ' + (dev.panel().match(/✗[^<]*/g) || []).join(' | '));
  dev.act('xlaunch'); assert.ok(S.x && S.x.w === 'cinder'); dev.run(21); dev.run(43); assert.equal(S.x.phase, 'orbit');
  dev.setView('away'); frame(2200); const A = dev.away('cinder');
  const lava = A.findIndex(t => t.b === 'msea'); dev.sel(lava); assert.match(text(dev.panel()), /You can't land on the lava sea/);
  const site = A.findIndex((t, i) => t.b !== 'msea' && !t.pent && t.n.filter(j => A[j].b !== 'msea' && !A[j].pent).length >= 5);
  dev.sel(site); dev.act('land'); assert.equal(S.x.phase, 'landed'); assert.match(S.log[0], /Landed on Cinderfall, on the /);
  const nearLava = A.findIndex(t => t.b === 'msea' && t.n.some(j => j === site)); if (nearLava >= 0) { dev.sel(nearLava); assert.match(text(dev.panel()), /the bell would melt/); }
  dev.sel(site); dev.act('xwalk'); assert.equal(dev.view(), 'map'); assert.ok(S.exp.away); frame(2400); frame(2500);
  assert.doesNotThrow(() => dev.draw(), 'the ash draws'); dev.act('leave'); dev.setView('away'); frame(2600);
  assert.equal(AH.bugs.length, 0, AH.bugs.join('; '));
});

const MATS = () => ({ copper: 200, iron: 200, wire: 200, crystal: 200, powder: 10 });
const rich = S => { S.res = { scrap: 3000, water: 900, food: 900 }; S.k.fuel = 300; S.mats = MATS(); };
const fit = (dev, S, sl, k) => { rich(S); dev.orbit.pick(sl); dev.orbit.act('fit:' + k); dev.run(16); };
// a colony with a station, a shipyard and a running elevator (as in the ark tests), the silo done and the ark whole
function readyToCrack() {
  const b = boot(); readyBase(b.dev); const { dev } = b, S = dev.S(), T = dev.home(); S.pop = Math.max(S.pop, 14); S.mats = MATS();
  const more = [...new Set([...S.owned].flatMap(i => T[i].n))].filter(j => T[j].b !== 'sea' && !T[j].pent && !S.owned.has(j));
  for (const j of more) { if (S.owned.size >= 10) break; S.owned.add(j); S.seen.add(j); } dev.run(0.01);
  rich(S); dev.orbit.board(); dev.run(21); dev.orbit.act('open'); fit(dev, S, 0, 'solar'); fit(dev, S, 7, 'solar');
  const eq = T.findIndex((t, j) => t.b !== 'sea' && !t.pent && !S.bld[j] && Math.abs(dev.orbit.lat(j)) <= 10); S.owned.add(eq); S.seen.add(eq);
  S.bp.push('ecology', 'yard', 'tether'); dev.run(0.01); rich(S); dev.orbit.anchor(eq); dev.run(31);
  dev.orbit.act('open'); fit(dev, S, 4, 'spool'); for (let n = 0; n < 6; n++) { rich(S); dev.orbit.act('spin'); dev.run(25); }
  rich(S); dev.orbit.act('climber'); assert.ok(dev.orbit.lift(), 'the elevator runs');
  fit(dev, S, 2, 'hab'); for (let n = 0; n < 3; n++) { rich(S); dev.orbit.act('send'); dev.run(1); }
  dev.orbit.act('open'); fit(dev, S, 1, 'yard');
  const SILO = ['floor', 'cmd', 'lift', 'feed', 'cradle', 'fuel', 'ring', 'engine', 'coupling'];
  S.h.secret = true; for (const k of SILO) S.h.silo.parts[k] = 1; S.h.ark = { done: ['keel', 'hull', 'hold', 'drive'], job: null };
  rich(S); S.h.hold.people = [S.people[0].id]; return { ...b, S, T };
}
test('you choose which world to crack: one whose Spire your crew has charted, and home is spared', () => {
  const { dev, S, T } = readyToCrack(), A = dev.ark;
  // the harvest panel offers home and the other worlds; a world is ready once its Spire is charted
  dev.setView('surface'); dev.orbit.tileSel([...S.owned].find(i => S.bld[i] === 'bunker')); let h = dev.panel(), p = text(h);
  assert.match(p, /Which world to crack/); for (const k of ['home', 'mire', 'cinder', 'glass']) assert.match(h, new RegExp('data-act="crk:' + k + '"'));
  assert.match(p, /Chart its Spire first: beat its Warden/); assert.equal(A.target(), 'home');
  const G = dev.away('glass'), gs = G.findIndex(t => t.pent); S.xw = S.xw || {}; S.xw.glass = { charted: { [gs]: 1 }, maps: {}, caves: {}, visits: 1, gifts: 0 };
  assert.equal(A.crackSpire('glass'), gs); dev.act('crk:glass'); assert.equal(A.target(), 'glass');
  h = dev.panel(); p = text(h); assert.match(p, /A Spire charted on Glasswind for the coupling/); assert.doesNotMatch(p, /You hold a Spire for the coupling/);
  const dest = A.dest(gs, 'glass'), homeDest = A.dest(A.crackSpire('home'), 'home');
  assert.notEqual(JSON.stringify(dest.at), JSON.stringify(homeDest.at), 'another world throws the ark somewhere else');
  assert.ok(p.includes('Throws the ark toward ' + dest.name), 'the choice says where it leads');
  // crack it: Glasswind breaks on screen, then landfall, and home was spared
  const pf = dev.ark.pre ? dev.ark.pre() : null; if (pf) assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
  dev.act('harvest-arm'); assert.match(text(dev.panel()), /Glasswind cracks/); assert.match(text(dev.panel()), /is spared/);
  dev.act('harvest-go'); assert.ok(S.h.crack && S.h.crack.w === 'glass'); assert.match(S.log[0], /The ark leaves orbit for Glasswind/);
  assert.match(dev.panel(), /Glasswind is breaking/); assert.doesNotThrow(() => dev.draw(), 'the breaking world draws');
  dev.run(10); const N = dev.S(); assert.equal(N.world, 1); same(N.k.gal, dest, 'landed where the choice said');
  const landed = N.log.find(x => /Landed on /.test(x)) || ''; assert.match(landed, /Glasswind is a galaxy behind you/); assert.match(landed, /was spared: everyone you left there lives on/);
});

test('in a new galaxy only home can be cracked, and an old save with no choice cracks home', () => {
  const { dev } = boot(); readyBase(dev); const S = dev.S(), A = dev.ark;
  S.h.target = 'cinder'; S.world = 1; assert.equal(A.target(), 'home', 'other worlds are back in the first system'); S.world = 0;
  delete S.h.target; assert.equal(A.target(), 'home');
});

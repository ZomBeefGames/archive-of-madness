// Ashen Sphere: planets and ships (owner, 14 Dec 2026). The planets of your star system are an economy: settle the empty
// ones, talk neutral ones round or take them by force, take the Republic's by force. Each kind of planet is good for
// something and bad for something; you build them up, and what they make keeps your ships flying (every ship needs a crew,
// and crews eat and ships wear). Every Spire you hold after the crack teaches Builder tech, up to the fold drive that takes
// a jump ship to another galaxy. The Ashen World keeps its twelve Spires; a world you land on has two.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyToCrack, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
// a ship put straight into the fleet, its crew and anyone aboard taken from the colony
function addShip(dev, t, crew, cargo = 0) {
  const S = dev.S(), f = dev.fleet.of(), P = S.people.splice(0, crew + cargo); S.pop = S.people.length;
  const s = { id: f.next++, t, crew: P.slice(0, crew), cargo: P.slice(crew), at: 'dock' }; f.ships.push(s); return s;
}
const more = (S, n) => { for (let k = 0; k < n; k++) S.pop++; };
// crack Glasswind from home (its Spire charted) and land in a new galaxy, home spared
function crackGlass(storage) {
  const r = readyToCrack(storage), { dev, S } = r;
  const G = dev.away('glass'), gs = G.findIndex(t => t.pent); S.xw = S.xw || {}; S.xw.glass = { charted: { [gs]: 1 }, maps: {}, caves: {}, visits: 1, gifts: 0 };
  dev.setView('surface'); dev.orbit.tileSel([...S.owned].find(i => S.bld[i] === 'bunker')); dev.act('crk:glass');
  const pf = dev.ark.pre(); assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
  dev.act('harvest-arm'); dev.act('harvest-go'); dev.run(10); assert.equal(dev.S().world, 1, 'landed in a new galaxy');
  return r;
}

test('Spires: twelve on the Ashen World, two on a world the ark lands on, and each one held out there teaches Builder tech', () => {
  const r = crackGlass(), { dev } = r, N = dev.S(), T = dev.home();
  assert.equal(T.filter(t => t.five).length, 12, 'every world has twelve five-sided tiles');
  assert.equal(T.filter(t => t.pent).length, 2, 'two of them hold Spires out here'); assert.equal(dev.fleet.spires().length, 2);
  assert.ok(T.filter(t => t.five && !t.pent).every(t => t.b !== 'spire'), 'the rest are ordinary ground');
  assert.equal(N.seen.size >= 2, true); for (const i of dev.fleet.spires()) assert.ok(N.seen.has(i), 'the resonance map shows both');
  // the two Spires teach Builder tech once you hold them
  const sp = dev.fleet.spires(); assert.equal(dev.fleet.bs().length, 0);
  N.owned.add(sp[0]); dev.spire.gift(sp[0]); assert.equal(dev.fleet.bs().length, 1); assert.ok(N.unl.b_hull, 'Builder hulls');
  assert.match(N.log.join(' '), /The Spires teach Builder tech: Builder hulls/);
  N.owned.add(sp[1]); dev.spire.gift(sp[1]); assert.ok(N.unl.b_lance, 'resonance lances'); assert.ok(!N.unl.b_hab);
  dev.uix.setTab('fleet'); assert.match(text(dev.panel()), /Builder tech · 2 Spires held since the crack 2 of 5 learned/); dev.act('fold:btech:0'); assert.match(text(dev.panel()), /✓ Builder hulls/);
  // back home: the Ashen World has its twelve, and what you learned comes with you
  dev.emp.go('w0'); assert.equal(dev.home().filter(t => t.pent).length, 12); assert.ok(dev.S().unl.b_lance); assert.equal(dev.fleet.bs().length, 2);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('settle Cinderfall with a colony ship and build it up: a forge world digs scrap, and needs food and water sent in', () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet;
  same(F.planets().map(p => p.key + ':' + p.fac), ['mire:neutral', 'cinder:empty', 'glass:empty']);
  assert.equal(F.yard(), '', 'the station has a shipyard'); assert.equal(F.why('settle', 'cinder'), 'Build a colony ship first');
  const n0 = S.people.length; dev.act('fx:build:colony'); assert.equal(S.people.length, n0 - 6, 'two crew and four settlers leave the colony');
  assert.match(F.yard(), /The yard is building a colony ship/); dev.run(31);
  const [s] = F.of().ships; assert.equal(s.t, 'colony'); assert.equal(s.crew.length, 2); assert.equal(s.cargo.length, 4); assert.match(S.log.join(' '), /The yard launches the Ember/);
  // ships eat: every crew and passenger, and a little scrap for the hull
  same(F.use(), { sc: .01, wa: .24, fo: .24 }); dev.run(0.01); same(dev.E().fu, F.use(), 'it comes out of the colony');
  dev.act('fx:settle:cinder'); assert.equal(F.of().mis.length, 1); assert.match(S.log[0], /leaves for Cinderfall with 6 settlers/);
  dev.uix.setTab('fleet'); assert.match(text(dev.panel()), /Settlers on the way, \d+ s/);
  dev.run(43); const o = F.pl('cinder'); assert.ok(o && o.own, 'a settlement'); assert.equal(o.people, 6); assert.equal(F.of().ships.length, 0, 'the ship became their homes');
  same(F.use(), { sc: 0, wa: 0, fo: 0 }); assert.match(S.log.join(' '), /6 people start a settlement/);
  // build it up: a mine, a farm and a still; a forge world is all metal
  rich(S); const sc0 = S.res.scrap; for (const b of ['mine', 'farm', 'still']) dev.act('fx:b:cinder:' + b);
  assert.equal(S.res.scrap, sc0 - 40 - 50 - 45); same(o.b, { hab: 0, farm: 1, still: 1, mine: 1, guns: 0, dome: 0 });
  const q = F.rates('cinder'); assert.ok(q.sc > .4, 'plenty of scrap: ' + JSON.stringify(q)); assert.ok(q.fo < 0 && q.wa < 0, 'but it eats more than it grows');
  dev.run(0.01); same(dev.E().pl, F.pin(), 'what it makes reaches the colony');
  assert.equal(F.cap('cinder'), 6, 'a forge world has room for few'); dev.act('fx:b:cinder:hab'); assert.equal(F.cap('cinder'), 9);
  // it grows while the colony can feed it, and shrinks when nobody can
  rich(S); for (let k = 0; k < 47; k++) dev.run(1); assert.equal(o.people, 7, 'one more in 45 seconds');
  S.res.food = 0; S.res.water = 0; o.starve = 44; dev.fleet.tick(2); assert.equal(o.people, 6, 'short of food, someone leaves');
  // the Fleet tab says what each planet is good and bad for
  dev.uix.setTab('fleet'); assert.match(text(dev.panel()), /Cinderfall Yours: 6 of 9 people/, 'folded under how it stands'); dev.act('fold:pl:cinder:0'); dev.act('fold:pl:mire:0'); const p = text(dev.panel());
  assert.match(p, /Cinderfall .*Forge world · good: metal everywhere · bad: food and water must come in/); assert.match(p, /Yours: 6 of 9 people/);
  assert.match(p, /Mirewater .*The Tidefolk live there/); assert.match(p, /Glasswind .*Nobody lives there/);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('ships need a shipyard, crews and supplies: short of supplies they fight at half strength, and broken up their crews come home', () => {
  const { dev } = boot(), S = dev.S(), F = dev.fleet;
  assert.match(F.yard(), /Board a space station first/); dev.uix.setTab('fleet'); assert.match(text(dev.panel()), /No ships yet/);
  assert.match(text(dev.panel()), /Builder tech · after the crack/); assert.doesNotMatch(dev.panel(), /data-act="fx:build:jump"/, 'no jump ship before the fold drive');
  more(S, 10); dev.run(0.01); rich(S); S.mats = { iron: 100, wire: 100 };
  const g = addShip(dev, 'gun', 2), fr = addShip(dev, 'frig', 4); dev.run(0.01);
  assert.equal(F.str(), 7, 'a gunship and a frigate'); S.unl.b_hull = 1; assert.equal(F.str(), 10.5, 'Builder hulls: half again');
  S.res.food = 0; assert.equal(F.str(), 5.25, 'short of supplies: half strength'); dev.uix.setTab('fleet'); assert.match(text(dev.panel()), /Short of supplies/); rich(S);
  assert.equal(F.ship('frig'), '', 'enough to build another'); S.mats = {}; assert.match(F.ship('frig'), /Not enough/);
  const n = S.people.length, sc = S.res.scrap; dev.act('fx:scrap:' + fr.id); assert.equal(S.people.length, n + 4, 'the crew come home'); assert.equal(S.res.scrap, sc + 80);
  assert.equal(F.of().ships.length, 1); assert.equal(F.of().ships[0], g);
});

test("Mirewater's Tidefolk: an envoy with a gift each visit wins them over, and at 3 of 3 they join you", () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet; more(S, 4); dev.run(0.01); rich(S);
  assert.equal(F.why('envoy', 'mire'), 'Build an envoy first'); const e = addShip(dev, 'envoy', 1);
  for (let v = 1; v <= 3; v++) {
    const sc = S.res.scrap; dev.act('fx:envoy:mire'); assert.equal(S.res.scrap, sc - 40, 'a gift');
    dev.run(31); if (v < 3) { assert.match(S.log.join(' '), new RegExp('\\(' + v + ' of 3\\)')); dev.run(31); assert.equal(e.at, 'dock', 'the envoy is back'); }
  }
  const o = F.pl('mire'); assert.ok(o && o.own, 'Mirewater is yours'); assert.equal(o.people, 6); assert.equal(o.natives, 'tide');
  assert.match(S.log.join(' '), /The people of Mirewater agree to join you/);
  rich(S); dev.act('fx:b:mire:farm'); const grown = F.rates('mire').fo + o.people * .04; assert.ok(grown > .25 * 1.3 * 1.4, 'Tidefolk growers on a bog world: ' + grown);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('take a planet by force: the troops hold what the warships win, and a lost battle costs a ship', () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet; more(S, 30); dev.run(0.01); rich(S);
  addShip(dev, 'frig', 4); assert.match(F.why('attack', 'mire'), /Build a troop ship first/);
  // a lone troop ship against the Tidefolk: the battle waits in the events bar; lose it and the ship goes down
  const lone = addShip(dev, 'troop', 2, 6); F.of().ships = F.of().ships.filter(s => s.t === 'troop');
  dev.act('fx:attack:mire'); dev.run(31); const m = F.of().mis[0]; assert.equal(m.phase, 'fight');
  const a = dev.uix.alerts().find(x => x.k === 'fleet'); assert.ok(a, 'the battle is in the events bar'); assert.equal(a.hot, 2);
  assert.equal(a.b.map(b => b[0]).join(), 'fx:fight:' + m.id + ',fx:quick:' + m.id);
  F.outcome(false, m.id); assert.match(S.log[0], /drive your fleet off/); assert.ok(!F.of().ships.includes(lone), 'the troop ship is lost'); assert.equal(F.of().mis.length, 0);
  assert.ok(!(F.pl('mire') || {}).own); assert.ok(!dev.uix.alerts().some(x => x.k === 'fleet'), 'the battle is over');
  // three frigates and a troop ship: left alone, the battle settles itself as a quick fight after a minute, and the troops
  // land and hold what the warships win
  for (let k = 0; k < 3; k++) addShip(dev, 'frig', 4); addShip(dev, 'troop', 2, 6); S.unl.b_hull = 1;
  dev.act('fx:attack:mire'); assert.equal(F.of().mis[0].ships.length, 4); assert.match(S.log[0], /4 ships set out to take Mirewater/);
  dev.run(31); assert.equal(F.of().mis[0].phase, 'fight'); dev.run(55); assert.equal(F.of().mis[0].phase, 'fight', 'it waits for you'); dev.run(5);
  const o = F.pl('mire'); assert.ok(o && o.own, 'taken: ' + S.log[0]); assert.equal(o.people, 3 + 8, 'half the Tidefolk stay, and the troops land'); assert.ok(o.unrest > 0, 'unsettled');
  assert.equal(dev.tide.state().t.trust, 0, 'the Tidefolk remember'); assert.match(S.log.join(' '), /The troops land and hold it: Mirewater is yours/);
  assert.equal(F.of().ships.filter(s => s.t === 'frig').length, 3, 'the frigates come back'); dev.run(31); assert.ok(F.of().ships.every(s => s.at === 'dock'));
  assert.ok(F.rates('mire').fo < 0, 'unsettled: half the work gets done');
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('out in a new galaxy: empty planets to settle, people to talk round or fight, the Republic to fight; whose side you are on matters', () => {
  const r = crackGlass(), { dev } = r, N = dev.S(), F = dev.fleet, P = F.planets();
  assert.ok(P.length >= 1, 'the landing system has other worlds'); assert.ok(!P.some(p => p.name === N.k.gal.world), 'not your own world');
  for (const p of P) { assert.ok(['empty', 'neutral', 'republic', 'giant'].includes(p.fac), p.fac); assert.ok(p.spires >= 0 && p.spires <= 2); assert.ok(p.travel >= 20 && p.travel <= 80); }
  same(F.planets(), P, 'the same every time');
  const land = P.filter(p => p.fac !== 'giant'); if (land.length >= 2) assert.ok(land.some(p => p.fac === 'republic'), 'the Republic is out here');
  more(N, 20); dev.run(0.01); rich(N);
  const rep = P.find(p => p.fac === 'republic');
  if (rep) {
    addShip(dev, 'troop', 2, 6); assert.equal(F.why('envoy', rep.key), "The Republic doesn't talk: it only answers force");
    N.k.side = 'republic'; assert.equal(F.why('attack', rep.key), 'You serve the Republic');
    N.k.side = ''; dev.act('fx:attack:' + rep.key); assert.equal(N.k.side, 'rebel', 'attacking the Republic puts you with the rebellion');
    assert.match(N.log.join(' '), /Attacking the Republic puts you with the rebellion/);
  }
  // settling a world with Spires teaches Builder tech
  const empty = P.find(p => p.fac === 'empty');
  if (empty) {
    addShip(dev, 'colony', 2, 4); dev.act('fx:settle:' + empty.key); dev.run(empty.travel + 1);
    assert.ok(F.pl(empty.key).own); assert.equal(dev.fleet.bs().length, empty.spires, 'its Spires count');
  }
  dev.uix.setTab('fleet'); assert.match(text(dev.panel()), new RegExp("The planets of " + N.k.gal.star + "'s system"));
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('the fold drive: with four Spires held after the crack, a jump ship takes its people to another galaxy, and this world stays yours', () => {
  const r = crackGlass(), { dev } = r, N = dev.S(), F = dev.fleet; more(N, 10); dev.run(0.01);
  const j = addShip(dev, 'jump', 3, 3); assert.equal(F.jumpWhy(j.id), 'Needs the Builder fold drive');
  F.bs().push('a', 'b', 'c', 'd'); F.tick(0.01); assert.ok(N.unl.b_fold && N.unl.b_hab, 'four Spires: the fold drive'); assert.equal(F.jumpWhy(j.id), '');
  dev.uix.setTab('fleet'); assert.match(dev.panel(), /data-act="fx:jumparm:/); dev.act('fx:jumparm:' + j.id); assert.match(text(dev.panel()), /Jump to another galaxy\?/);
  const from = dev.ark.name(), dest = F.dest(); dev.act('fx:jumpgo');
  const J = dev.S(); assert.equal(J.world, 2, 'a new world'); assert.equal(J.people.length, 6, 'everyone aboard'); assert.notEqual(dev.ark.name(), from);
  assert.ok(J.k.gal && J.k.gal.at !== N.k.gal.at, 'another galaxy'); assert.equal(dev.home().filter(t => t.pent).length, 2, 'two Spires here too');
  assert.match(J.log[0], /Out of the fold over/); assert.ok(J.unl.b_fold, 'what you learned comes with you'); assert.equal(dev.fleet.bs().length, 4);
  const kept = J.emp.filter(w => !w.base).map(w => w.world).sort(); same(kept, [0, 1], 'home and the colony you left both stay yours');
  assert.ok(dev.emp.go('w1')); assert.equal(dev.S().world, 1); assert.ok(!dev.S().fl.ships.some(s => s.t === 'jump'), 'the jump ship went');
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
  void dest;
});

test('the save keeps your ships, missions and planets, drops broken ones, and a settlement outlives the crack of home', () => {
  const storage = new Map(), r = readyToCrack(storage), { dev, S } = r, F = dev.fleet; more(S, 12); dev.run(0.01); rich(S);
  addShip(dev, 'gun', 2); addShip(dev, 'colony', 2, 4); dev.act('fx:settle:glass');
  S.pl = S.pl || {}; S.pl.cinder = { own: true, people: 5, b: { mine: 2, farm: 1 } };
  const o = JSON.parse(JSON.stringify(dev.ser())); const d = dev.deser(JSON.parse(JSON.stringify(o)));
  assert.equal(d.fl.ships.length, 2); assert.equal(d.fl.mis.length, 1); assert.equal(d.pl.cinder.people, 5);
  o.fl.ships.push({ id: 99, t: 'nope' }, null); o.fl.mis.push({ id: 98, k: 'dance', to: 'mire', phase: 'out' }); o.pl = [1, 2];
  const B = boot(new Map([['ashen-sphere-v9', JSON.stringify({ ...o, saved: Date.now() })]])), L = B.dev.S();
  assert.equal(B.dev.fleet.of().ships.length, 2, 'broken ships are dropped'); assert.equal(B.dev.fleet.of().mis.length, 1); assert.equal(Object.keys(L.pl || {}).length, 0, 'a broken planet list is dropped');
  // the rebellion cracks home: the settlement on Cinderfall carries on as one of your worlds
  dev.side.join('rebel'); S.h.base = { w: 'mire', i: dev.away('mire').findIndex(t => t.b !== 'msea' && !t.pent), at: 0 };
  const sp = dev.home().findIndex(t => t.pent); S.owned.add(sp); rich(S); F.of().mis = []; for (const s of F.of().ships) s.at = 'dock';
  dev.setView('surface'); dev.orbit.tileSel([...S.owned].find(i => S.bld[i] === 'bunker')); dev.act('harvest-arm'); dev.act('harvest-go'); dev.run(10);
  const N = dev.S(), st = N.emp.find(w => w.id === 'st:cinder'); assert.equal(N.world, 1); assert.ok(st && st.base, 'kept as one of your worlds');
  assert.equal(st.name, 'Your settlement on Cinderfall'); assert.equal(st.people, 5); assert.ok(st.rates.sc > 0, 'it sends its scrap');
  assert.match(N.log.find(x => /Landed on /.test(x)) || '', /Your settlement on Cinderfall carries on/);
  dev.uix.setTab('places'); assert.match(text(dev.panel()), /Your settlement on Cinderfall 5 people · sends \+/);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('the Guide explains planets and ships', () => {
  const { dev } = boot(); dev.uix.setTab('guide'); dev.act('help:fleet'); const g = text(dev.panel());
  assert.match(g, /Your planets: settle empty planets with a colony ship/); assert.match(g, /Builder tech: every Spire you hold after the crack/); assert.match(g, /fold drive \(4\)/);
  assert.match(g, /Spires: the Ashen World has twelve/);
});

test('nearby stars: the systems beside yours have planets of their own, and ships reach them in a few minutes', () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet; more(S, 20); dev.run(0.01); rich(S);
  const near = F.near(); assert.ok(near.length >= 2 && near.length <= 3, 'two or three stars beside yours');
  for (const s of near) {
    assert.match(s.name, /'s system$/); assert.ok(s.travel >= 150 && s.travel <= 210, 'a few minutes: ' + s.travel);
    for (const p of s.planets) { assert.ok(p.key.startsWith('n' + s.b + 'p')); assert.equal(p.near, s.name); assert.ok(p.travel >= s.travel); }
    const land = s.planets.filter(p => p.fac !== 'giant'); if (land.length >= 2) assert.ok(land.some(p => p.fac === 'republic'), 'the Republic is out there');
  }
  assert.equal(F.all().length, F.planets().length + near.reduce((a, s) => a + s.planets.length, 0));
  // the Fleet tab folds each one away until you open it
  dev.uix.setTab('fleet'); let p = text(dev.panel()); const s0 = near[0];
  assert.match(p, new RegExp('Nearby · ' + s0.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' · ' + s0.travel + ' s away'));
  assert.ok(!dev.panel().includes('fx:settle:' + s0.planets[0].key), 'folded'); dev.act('fx:near:' + s0.b); assert.match(text(dev.panel()), /Fold it away/);
  // settle an empty planet out there: the trip counts as a hop to another star
  const target = near.flatMap(s => s.planets).find(p => p.fac === 'empty');
  if (target) {
    addShip(dev, 'colony', 2, 4); dev.act('fx:settle:' + target.key); dev.run(target.travel + 1);
    assert.ok(F.pl(target.key) && F.pl(target.key).own, 'a settlement at another star'); assert.equal(dev.ach.n('hop'), 1);
    assert.ok(F.pin().fo < 0, 'it eats from the colony like any other');
  }
  // and the Republic's planets out there can be taken
  const rep = near.flatMap(s => s.planets).find(p => p.fac === 'republic');
  if (rep) {
    addShip(dev, 'frig', 4); addShip(dev, 'troop', 2, 6); dev.act('fx:attack:' + rep.key); dev.run(rep.travel + 1);
    const m = F.of().mis.find(x => x.to === rep.key); assert.equal(m.phase, 'fight'); F.outcome(true, m.id);
    const o = F.pl(rep.key); assert.ok(o.own && o.fromRep, 'taken from the Republic'); assert.ok(o.people >= 8);
  }
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('attacks on your planets: a warning first, then guns and warships defend; lose and people die, and the Republic takes back what was its', () => {
  const r = readyToCrack(), { dev, S } = r, F = dev.fleet; more(S, 12); dev.run(0.01); rich(S);
  F.tick(0.01); assert.equal(F.thr().next, 0, 'no planets, no attacks');
  S.pl = { cinder: { own: true, people: 8, b: { mine: 2, farm: 1 } } }; F.tick(0.01); const t = F.thr();
  assert.ok(Math.abs(t.next - (S.t + 900)) < 2, 'the first comes a while after you settle');
  t.next = S.t; F.tick(0.01); assert.ok(t.cur && t.cur.key === 'cinder', 'someone is coming'); assert.equal(t.cur.who, 'pirates');
  const a = dev.uix.alerts().find(x => x.k === 'pdef'); assert.ok(a); assert.equal(a.b.map(x => x[0]).join(), 'fx:dfight,fx:dquick'); assert.match(a.t, /Pirates are coming for Cinderfall/);
  assert.match(dev.uix.feed()[0].text, /Pirates are coming for Cinderfall: 60 seconds/);
  dev.uix.setTab('fleet'); assert.match(text(dev.panel()), /Under attack Pirates are coming for Cinderfall/);
  // defence: guns on the planet and warships at the yard
  assert.equal(F.def('cinder'), 0); dev.act('fx:b:cinder:guns'); assert.equal(F.def('cinder'), 2); addShip(dev, 'gun', 2); assert.equal(F.def('cinder'), 4);
  // lose: a quarter of the people, and a building
  F.doutcome(false); const o = F.pl('cinder'); assert.equal(o.people, 6); assert.equal(o.b.mine + o.b.farm + o.b.guns, 3, 'one building wrecked');
  assert.match(S.log[0], /The pirates hit Cinderfall: 2 people are lost/); assert.ok(t.next >= S.t + 720 && !t.cur, 'the next one is a while off');
  // win: they leave something behind
  t.next = S.t; F.tick(0.01); const sc = S.res.scrap, lvl = t.cur.lvl; F.doutcome(true); assert.equal(S.res.scrap, sc + 10 * lvl); assert.equal(dev.ach.n('pdef'), 1);
  assert.match(S.log[0], /Your defenders drive the pirates off Cinderfall/);
  // left alone, it settles itself after the warning
  t.next = S.t; F.tick(0.01); assert.ok(t.cur); F.tick(61); assert.equal(t.cur, null); assert.ok(/pirates/i.test(S.log[0]), S.log[0]);
  // the Republic comes back for what you took from it, and takes it if it wins
  S.pl.glass = { own: true, people: 30, b: {}, fromRep: 1 }; t.next = S.t; F.tick(0.01); assert.equal(t.cur.key, 'glass', 'the biggest one'); assert.equal(t.cur.who, 'republic');
  F.doutcome(false); assert.ok(!F.pl('glass'), 'taken back'); assert.match(S.log[0], /The Republic takes Glasswind back/);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

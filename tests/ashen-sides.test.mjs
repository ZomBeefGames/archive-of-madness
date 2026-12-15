// Ashen Sphere: rebellion or Republic (owner, 14 Dec 2026). Once you know the Spires' secret you choose a side, once.
// Stay with the Republic: the inspectors stop coming, every quota you pay counts toward your next rank, and the Ashen
// World is never cracked (the ark can still crack another world). Join the rebellion: raise a hidden base on another
// world first, then crack the Ashen World; everyone the ark doesn't take goes to the base, lives on with the rebellion,
// and sends your new colony what it can spare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, readyToCrack, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const SILO = ['floor', 'cmd', 'lift', 'feed', 'cradle', 'fuel', 'ring', 'engine', 'coupling'];
const bunker = S => [...S.owned].find(i => S.bld[i] === 'bunker');
const atBunker = (dev, S) => { dev.setView('surface'); dev.sel(bunker(S)); return dev.panel(); };
// a crew of two down on another world, with scrap in the hold
function landOn(dev, S, w, scrap = 120) {
  const crew = S.people.splice(0, 2); S.pop = S.people.length; const A = dev.away(w), site = A.findIndex(t => t.b !== 'msea' && !t.pent);
  S.x = { w, phase: 'orbit', t: 0, total: 30, crew, steps: 60, hold: { scrap, water: 0, food: 0 }, cap: 400, notes: [], site: -1, hurt: 0, boost: -1,
    paid: { parts: 0, rations: {}, fuel: 0 }, veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
  dev.run(0.01); dev.setView('away'); dev.sel(site); dev.act('land'); assert.equal(S.x.phase, 'landed'); return { A, site };
}

test('the secret comes with a choice: an icon in the events bar takes you to the bunker, where you pick a side, once', () => {
  const { dev } = boot(), S = dev.S(), U = dev.uix;
  U.tick(); assert.ok(!U.alerts().some(a => a.k === 'side'), 'not before the secret'); assert.equal(dev.side.html(), '');
  dev.side.learn(); assert.ok(S.h.secret); assert.match(S.log[0], /A rebel signal rides in on Kestrel's relay/); assert.match(S.log[1], /the Spires are Builder engines/);
  readyBase(dev);
  const a = U.alerts().find(x => x.k === 'side'); assert.ok(a, 'a choice waits'); assert.equal(a.ic, 'fork'); assert.equal(a.hot, 0, 'it waits: it does not flash');
  assert.equal(a.b[0].join('|'), 'side:show|Choose a side'); U.tick(); assert.match(U.icons(), /data-al="side"/); assert.match(U.icons(), /<svg/);
  // the icon's button brings you to the bunker
  dev.setView('stars'); dev.act('side:show'); assert.equal(dev.view(), 'surface');
  let p = dev.panel(); assert.match(text(p), /Rebellion or Republic/); assert.match(p, /data-act="side:arm:rebel"/); assert.match(p, /data-act="side:arm:republic"/);
  // a tap asks once more; "Not yet" puts it back
  dev.act('side:arm:republic'); p = dev.panel(); assert.match(text(p), /Stay with the Republic\? You hand them Kestrel's logs/); assert.match(p, /data-act="side:go"/);
  assert.equal(S.h.side, ''); dev.act('side:no'); assert.match(dev.panel(), /data-act="side:arm:rebel"/); assert.equal(S.h.side, '');
  dev.act('side:arm:rebel'); assert.match(text(dev.panel()), /Join the rebellion\? You keep the Spires' secret/); dev.act('side:go');
  assert.equal(S.h.side, 'rebel'); assert.match(S.log[0], /You answer the rebel signal/); assert.match(text(atBunker(dev, S)), /The rebellion Raise a hidden base on another world/);
  assert.ok(!U.alerts().some(x => x.k === 'side'), 'chosen: nothing waits'); assert.equal(dev.side.join('republic'), false, 'once, for good'); assert.equal(S.h.side, 'rebel');
  // the Guide explains both sides
  U.setTab('guide'); dev.act('help:side'); const g = text(dev.panel());
  assert.match(g, /Stay with the Republic: no more inspections/); assert.match(g, /Overseer, then Prefect, then Commissioner, then Governor/);
  assert.match(g, /Join the rebellion: the inspectors keep coming/); assert.match(g, /You joined the rebellion\. Your hidden base isn't built yet/);
  // in a new galaxy there is no Republic, and no choice
  S.h.side = ''; S.world = 1; assert.ok(!U.alerts().some(x => x.k === 'side')); assert.equal(dev.side.html(), ''); S.world = 0;
});

test('stay with the Republic: the inspectors stop coming, every quota counts toward your rank, and home is never cracked', () => {
  const b = boot(), { dev } = b; readyBase(dev); const S = dev.S(), D = dev.side;
  // something to undo: suspicion, someone held for questioning, a sealed silo
  S.h.susp = 60; const held = S.people.pop(); S.pop = S.people.length; S.h.detained = { person: held, left: 80 }; S.h.sealed = true; S.h.silo.power = false; S.h.target = 'home';
  dev.act('side:arm:republic'); dev.act('side:go');
  assert.equal(S.h.side, 'republic'); assert.equal(S.h.rank, 1); assert.equal(S.h.merit, 0); assert.match(S.log.join(' '), /You send Kestrel's logs to the Republic/);
  assert.equal(S.h.susp, 0); assert.equal(S.h.detained, null); assert.ok(S.people.includes(held), 'whoever was held comes home');
  assert.equal(S.h.sealed, false); assert.equal(S.h.silo.power, true, 'no more hiding the silo');
  // the first inspection comes and goes, and nobody lands (an undecided colony gets the visit)
  const t0 = D.times()[0]; S.h.active = t0 - 200; D.active(400); assert.equal(S.h.insp.i, 0, 'nobody came'); assert.ok(!S.log.some(x => /Republic inspectors/.test(x)));
  { const o = boot(); readyBase(o.dev); const O = o.dev.S(); O.h.active = t0 - 200; o.dev.side.active(400); assert.equal(O.h.insp.i, 1, 'the undecided colony was inspected'); }
  // quotas: each one paid counts, with a supply drop that grows with your rank and a crate with each new insignia
  rich(S); const quota = () => { S.h.quota.next = S.h.active; D.active(1); assert.ok(S.h.quota.due, 'a quota is due'); };
  quota(); assert.equal(S.h.quota.amount, 20); let food = S.res.food, water = S.res.water, scrap = S.res.scrap; D.pay();
  assert.equal(S.h.merit, 1); assert.equal(S.h.rank, 2, 'Prefect after the first quota'); assert.equal(S.res.food, food + 10, "an Overseer's drop: 10 food");
  assert.equal(S.res.scrap, scrap - 20 + 60, 'a 60-scrap crate with the insignia'); assert.match(S.log[0], /The Republic makes you Prefect of the Ashen World\. A crate comes down with the insignia: 60 scrap/);
  quota(); food = S.res.food; water = S.res.water; D.pay(); assert.equal(S.res.food, food + 20); assert.equal(S.res.water, water + 10, "a Prefect's drop: 20 food and 10 water");
  assert.equal(S.h.rank, 2, 'Commissioner takes three'); assert.match(text(D.html()), /Each quota you pay counts toward Commissioner: 2 of 3 paid/);
  quota(); D.pay(); assert.equal(S.h.rank, 3);
  // a missed quota counts against you, and nothing else happens
  quota(); D.active(130); assert.equal(S.h.quota.due, false); assert.equal(S.h.merit, 2); assert.equal(S.h.susp, 0); assert.match(S.log[0], /It counts against your next rank/);
  for (let n = 0; n < 4; n++) { rich(S); quota(); D.pay(); } assert.equal(S.h.rank, 4); assert.match(S.log.join(' '), /makes you Governor of the Ashen World/);
  quota(); assert.equal(S.h.quota.amount, 10, "a Governor's quota is half"); assert.equal(D.drop().food, 40); assert.equal(D.drop().water, 30);
  assert.match(text(atBunker(dev, S)), /You're Governor of the Ashen World/);
  b.frame(5000); const clock = b.els.get('clock').innerHTML; assert.match(clock, /<b>Governor<\/b>/); assert.doesNotMatch(clock, /suspicion/);
  // the Ashen World is never cracked: home isn't offered, the ark aims at another world
  for (const k of SILO) S.h.silo.parts[k] = 1; S.h.target = 'home'; assert.equal(dev.ark.target(), 'mire', 'never home'); S.h.target = 'glass'; assert.equal(dev.ark.target(), 'glass');
  dev.act('crk:home'); assert.equal(dev.ark.target(), 'mire'); const p = atBunker(dev, S); assert.doesNotMatch(p, /data-act="crk:home"/); assert.match(p, /data-act="crk:cinder"/);
  assert.match(text(p), /You stayed with the Republic, so the Ashen World is never cracked/); assert.match(text(p), /with the Republic's blessing|Pack the hold/);
  // and a Republic cutter leaves its own officers alone
  S.x = { w: 'mire', phase: 'out', t: 0, total: 30, crew: [], steps: 0, hold: { scrap: 0, water: 0, food: 0 }, cap: 100, notes: [], site: -1, hurt: 0, boost: -1, paid: { parts: 0, rations: {}, fuel: 0 }, veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
  let n = 1; S.h.side = ''; for (; n < 400; n++) { S.xs.trips = n; S.x.enc = null; S.x.encLeg = ''; dev.fight.spaceRoll(); if (S.x.enc && S.x.enc.k === 'cutter') break; }
  assert.ok(n < 400, 'a cutter stops an undecided ship now and then'); S.h.side = 'republic'; S.x.enc = null; S.x.encLeg = ''; dev.fight.spaceRoll();
  assert.equal(S.x.enc && S.x.enc.k, 'salvage', 'the same trip with the Republic: no cutter'); S.x = null;
  // it all survives a save
  const back = dev.deser(JSON.parse(JSON.stringify(dev.ser()))).h; assert.equal(back.side, 'republic'); assert.equal(back.rank, 4); assert.equal(back.merit, 6);
  assert.equal(b.A.bugs.length, 0, b.A.bugs.join('; '));
});

test('join the rebellion: a tip-off before each inspection, and a hidden base on another world before home can crack', () => {
  const b = boot(), { dev } = b; readyBase(dev); const S = dev.S(), D = dev.side;
  assert.equal(D.homeWhy(), 'Join the rebellion first'); D.join('rebel'); assert.equal(S.h.side, 'rebel');
  // the inspectors still come, but a rebel tip-off warns you twice as early
  const t0 = D.times()[0]; S.h.active = t0 - 170; D.active(1); assert.equal(S.h.insp.phase, 'warn');
  assert.match(dev.uix.feed()[0].text, /Republic inspectors land in 180 seconds \(a rebel tip-off\)/); D.active(200); assert.equal(S.h.insp.i, 1, 'and they land');
  // no home crack without the base
  for (const k of SILO) S.h.silo.parts[k] = 1;
  const row = re => dev.ark.pre().find(c => re.test(c[0]));
  assert.equal(row(/joined the rebellion/)[1], true); assert.equal(row(/hidden base on another world/)[1], false); assert.equal(D.homeWhy(), 'Raise a hidden base first');
  assert.match(text(atBunker(dev, S)), /Raise a hidden base first/);
  // land on Cinderfall: the base goes where the crew stands, never on lava, a Spire or land nobody has walked
  const { A, site } = landOn(dev, S, 'cinder');
  dev.sel(site); assert.match(dev.panel(), /data-act="side:base"/); assert.match(text(dev.panel()), /50 scrap from the hold/);
  const far = A.findIndex((t, i) => t.b !== 'msea' && !t.pent && i !== site && !S.xw.cinder.charted[i]); assert.equal(D.spot(far), false, 'only where the crew stands');
  assert.equal(D.spot(A.findIndex(t => t.pent)), false, 'not on a Spire'); const lava = A.findIndex(t => t.b === 'msea'); if (lava >= 0) assert.equal(D.spot(lava), false, 'not on lava');
  const j = A[site].n.find(i => A[i].b !== 'msea' && !A[i].pent); S.xw.cinder.charted[j] = 1;
  S.x.hold.scrap = 40; dev.sel(j); assert.match(dev.panel(), /data-act="side:base" disabled/); dev.act('side:base'); assert.equal(S.h.base, null, 'not without the scrap');
  S.x.hold.scrap = 120; dev.sel(j); dev.act('side:base');
  assert.equal(S.h.base.w, 'cinder'); assert.equal(S.h.base.i, j); assert.equal(S.x.hold.scrap, 70); assert.match(S.log[0], /The crew digs in a hidden base on Cinderfall/);
  assert.match(text(dev.panel()), /Your hidden base is dug in here/); assert.doesNotMatch(dev.panel(), /data-act="side:base"/, 'one base');
  dev.sel(site); assert.doesNotMatch(dev.panel(), /data-act="side:base"/); assert.doesNotThrow(() => dev.draw(), 'the base draws on Cinderfall');
  dev.emp.body('cinder'); assert.match(text(dev.emp.stars()), /Your hidden base is dug in here/);
  assert.match(text(D.html()), /Your hidden base is dug in on Cinderfall/); assert.equal(row(/hidden base on another world/)[1], true); assert.equal(D.homeWhy(), '');
  // it survives a save; a broken one is dropped
  const o = JSON.parse(JSON.stringify(dev.ser())); assert.equal(JSON.stringify(dev.deser(o).h.base), JSON.stringify({ w: 'cinder', i: j, at: S.h.base.at }));
  o.h.base = { w: 'nowhere', i: 3 }; assert.equal(dev.deser(o).h.base, null); o.h.side = 'pirates'; o.h.rank = 9;
  const d = dev.deser(o).h; assert.equal(d.side, ''); assert.equal(d.rank, 0);
  assert.equal(b.A.bugs.length, 0, b.A.bugs.join('; '));
});

test('crack the Ashen World for the rebellion: everyone the ark leaves goes to the hidden base, which lives on and sends what it can spare', () => {
  const storage = new Map(), r = readyToCrack(storage), { dev, S } = r; dev.side.join('rebel');
  const G = dev.away('glass'); S.h.base = { w: 'glass', i: G.findIndex(t => t.b !== 'msea' && !t.pent), at: 0 };
  const sp = dev.home().findIndex(t => t.pent); S.owned.add(sp); rich(S);   // a Spire for the coupling
  dev.setView('surface'); dev.orbit.tileSel(bunker(S)); const pf = dev.ark.pre(); assert.ok(pf.every(c => c[1]), pf.filter(c => !c[1]).map(c => c[0]).join('; '));
  const left = S.people.filter(p => !S.h.hold.people.includes(p.id)).length + (S.orb ? S.orb.crew.length : 0) + Object.values(S.cbs || {}).reduce((a, c) => a + (c && c.people ? c.people.length : 0), 0);
  dev.act('harvest-arm'); assert.match(text(dev.panel()), /Rebel ships lift everyone not in the hold to your hidden base on Glasswind first/);
  dev.act('harvest-go'); assert.match(S.log[0], /Rebel ships lift everyone the ark won't carry to the hidden base on Glasswind/); dev.run(10);
  const N = dev.S(); assert.equal(N.world, 1, 'landed in a new galaxy'); assert.equal(N.emp.length, 1, 'home is gone, the base is not');
  const B = N.emp[0]; assert.equal(B.base, true); assert.equal(B.w, 'glass'); assert.equal(B.name, 'The hidden base on Glasswind'); assert.equal(B.people, left);
  for (const v of Object.values(B.rates)) assert.ok(v > 0 && v <= 3, JSON.stringify(B.rates));
  assert.equal(JSON.stringify(dev.E().emp), JSON.stringify({ sc: B.rates.sc, wa: B.rates.wa, fo: B.rates.fo }), 'what it sends arrives');
  const sent = B.sent.scrap; dev.run(5); assert.ok(Math.abs(B.sent.scrap - sent - B.rates.sc * 5) < 1e-6, 'and is counted');
  const landed = N.log.find(x => /Landed on /.test(x)) || '';
  assert.match(landed, /The Republic has lost the Ashen World\. Everyone you left went to the hidden base on Glasswind: \d+ people living on with the rebellion/);
  // the Places tab lists it, with no way to step there
  dev.uix.setTab('places'); const h = dev.panel(); assert.match(text(h), /The hidden base on Glasswind/); assert.match(text(h), /people with the rebellion · sends \+/);
  assert.doesNotMatch(h, /wh:world:rb/); assert.equal(dev.emp.go('rb'), false); assert.equal(dev.S(), N);
  // in the save, and there after a reload
  assert.ok(dev.deser(JSON.parse(JSON.stringify(dev.ser()))).emp.some(w => w.base && w.w === 'glass'));
  const R = boot(storage); assert.equal(R.dev.S().world, 1); assert.ok(R.dev.S().emp.some(w => w.base && w.people === left)); assert.equal(R.A.bugs.length, 0, R.A.bugs.join('; '));
});

test('an old save has no side: it loads undecided, the choice waits, and home cracks only for the rebellion', () => {
  const { dev } = boot(); readyBase(dev); const o = JSON.parse(JSON.stringify(dev.ser()));
  for (const k of ['side', 'rank', 'merit', 'base']) delete o.h[k];
  const d = dev.deser(o).h; assert.equal(d.side, ''); assert.equal(d.rank, 0); assert.equal(d.merit, 0); assert.equal(d.base, null);
  assert.equal(dev.side.homeWhy(), 'Join the rebellion first'); assert.ok(dev.uix.alerts().some(a => a.k === 'side'));
});

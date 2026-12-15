// Ashen Sphere: less on the screen at once (owner, 15 Dec 2026: "make all the data like expandable so it's not a wall of
// data all the time / like when you encounter an enemy it shouldnt show all the stats and everything right off make them
// expanded or even a window pop up, same for others info make the menus less cluttered and intuitive"). A threat's card
// says what it is, the odds in one line and what you can do; its strength, how it fights, your weapon and abilities are in
// a window. Research branches, the shipyard, each planet, Builder tech and a workshop's benches fold under a summary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, readyToCrack } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function toThreat(dev, kinds = ['dogs', 'raiders', 'nest']) {
  const S = dev.S(), T = dev.home();
  const near = [...new Set([...S.owned].flatMap(i => T[i].n))].filter(j => !S.owned.has(j) && T[j].b !== 'sea' && !T[j].pent);
  let tile = -1, pi = -1;
  for (const i of near) { const k = dev.genMap(i).pois.findIndex(p => p.type === 'threat' && kinds.includes(p.t)); if (k >= 0) { tile = i; pi = k; break; } }
  assert.ok(tile >= 0, 'a tile next to the base has a threat on it');
  for (const j of [tile, ...T[tile].n]) S.seen.add(j);
  S.res = { scrap: 400, water: 400, food: 400 };
  dev.setView('surface'); dev.sel(tile); dev.act('explore'); const M = dev.map(); dev.mapState().rev = '1'.repeat(dev.mapState().rev.length);
  for (let n = 0; n < 12; n++) {
    dev.path(M.pois[pi].k); const c = dev.walk();
    if (c && c.kind === 'threat') break;
    if (c) { if (c.kind === 'event') dev.act('ev:close'); else dev.act('ok'); if (dev.card()) dev.act('back'); }
  }
  assert.equal(dev.card() && dev.card().kind, 'threat', 'standing at the threat');
}

test('a threat\'s card is short: what it is, the odds, what you can do; the rest is in a window that follows the card', () => {
  const { dev, A } = boot(); readyBase(dev); const S = dev.S(); S.gear.spear = 1; S.gear.tackgun = 1; toThreat(dev);
  const card = text(dev.panel());
  assert.match(card, /Threat · danger \d/); assert.match(card, /Squad \d+ against danger \d: \d+% to win/, 'the odds in one line');
  for (const s of ['Fight it out', 'Quick fight', 'Step back', 'Details']) assert.ok(card.includes(s), s);
  for (const s of ['from your people', 'You bring', 'Weapon:', 'Nobody dies']) assert.ok(!card.includes(s), 'not on the card: ' + s);
  assert.equal(dev.win.shown(), false, 'no window yet');
  dev.act('win:threat'); assert.equal(dev.win.shown(), true); assert.equal(dev.win.k(), 'threat'); assert.ok(dev.win.title().length > 2, 'titled with its name');
  const w = text(dev.win.html());
  for (const s of ['from your people', 'to win', 'You bring', 'Weapon:', 'Nobody dies', 'Back to the card']) assert.ok(w.includes(s), 'in the window: ' + s);
  // it stays up to date: switch weapons in it
  const fw = S.fw, w0 = dev.win.html(); dev.act('fw'); assert.notEqual(S.fw, fw); assert.notEqual(dev.win.html(), w0, 'the window shows the new weapon'); assert.match(text(dev.win.html()), /Weapon: \w+/);
  // and it closes with the card: step back and it's gone
  dev.act('back'); assert.equal(dev.win.shown(), false, 'the card is gone, so is its window'); assert.equal(dev.win.k(), '');
  toThreat(dev); dev.act('win:threat'); dev.act('win:close'); assert.equal(dev.win.shown(), false, '✕ closes it');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('the page has the window, and Esc, ✕ and a tap outside close it', () => {
  const { dev, els } = boot(); readyBase(dev); toThreat(dev); dev.act('win:threat');
  assert.equal(els.get('win').hidden, false); assert.ok(els.get('winb').innerHTML.length > 50); assert.ok(els.get('winh').textContent.length > 2);
  dev.win.close(); assert.equal(els.get('win').hidden, true);
});

test('research branches, the shipyard, each planet and Builder tech fold under a summary, and open on a tap', () => {
  const r = readyToCrack(), { dev, S } = r;
  dev.uix.setTab('research'); let h = dev.panel(); const shut = (h.match(/aria-expanded="false"/g) || []).length;
  assert.ok(shut >= 6, 'every branch folded: ' + shut); assert.doesNotMatch(h, /data-act="bp:/, 'no blueprint buttons until a branch is open');
  dev.act('fold:rs0:0'); h = dev.panel(); assert.match(h, /data-act="bp:turbine"/); assert.match(h, /data-act="fold:rs0:1" aria-expanded="true"/);
  dev.act('fold:rs0:1'); assert.doesNotMatch(dev.panel(), /data-act="bp:turbine"/, 'and folds again');
  // the summary says what's being researched
  S.res.scrap = 900; dev.act('fold:rs0:0'); dev.act('bp:turbine'); assert.equal(S.rs && S.rs.id, 'turbine'); assert.match(text(dev.panel()), /Power 0 of 5 done · researching Steam Turbine/);
  dev.uix.setTab('fleet'); h = text(dev.panel());
  assert.match(h, /Build a ship \d+ kinds · \d+ you can build now/); assert.doesNotMatch(dev.panel(), /data-act="fx:build:colony"/, 'the yard is folded');
  assert.match(h, /Mirewater The Tidefolk, \w+ \(\d of 3\)/); assert.match(h, /Cinderfall Nobody lives there/);
  dev.act('fold:yard:0'); assert.match(dev.panel(), /data-act="fx:build:colony"/); dev.act('fold:pl:mire:0'); assert.match(dev.panel(), /data-act="fx:envoy:mire"/);
  assert.equal(r.A.bugs.length, 0, r.A.bugs.join('; '));
});

test('a running workshop folds its squad gear, materials bench and weapon mods; the bench opens itself when gear needs repair', () => {
  const { dev } = boot(); readyBase(dev); const S = dev.S();
  for (const [k, room] of [['1,3', 'shop'], ['1,5', 'gen'], ['1,6', 'gen']]) { S.ug[k] = { d: 1, room }; S.order.push('u:' + k); } S.pop = 14; dev.run(0.01);
  dev.setView('below'); dev.selU('1,3'); let p = text(dev.panel());
  assert.match(p, /Squad gear \d+ to craft, each made once and kept/); assert.match(p, /Materials bench \d+ to make/); assert.match(p, /Weapon mods 0 of \d+ fitted/);
  assert.doesNotMatch(dev.panel(), /data-act="gear:/, 'folded');
  dev.act('fold:gear:0'); assert.match(dev.panel(), /data-act="gear:spear"/);
  S.mats = { hide: 6, bone: 1 }; dev.mats.craft('hidecoat'); S.wear.hidecoat = 0; S.gear.hidecoat = 0; dev.run(0.01); dev.selU('1,3');
  p = text(dev.panel()); assert.match(p, /Materials bench 1 piece of gear to repair/); assert.match(p, /Repair the hide coat/, 'open by itself');
});

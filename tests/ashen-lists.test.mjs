// Ashen Sphere: long lists of people. In a big colony the Spire card's Teach button sits above the names, and every
// list of people (the Spire card, the People tab, the ark's hold, the expedition crew) scrolls in a window of its own,
// so the buttons around it stay in reach. The panel is rebuilt only when what it shows has changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, readyBase } from './ashen-harness.mjs';

const page = readFileSync(new URL('../ashen-sphere.html', import.meta.url), 'utf8');

const SILO = ['floor', 'cmd', 'lift', 'feed', 'cradle', 'fuel', 'ring', 'engine', 'coupling'];
function bigColony(n = 100) {
  const b = boot(); const pad = readyBase(b.dev); const S = b.dev.S(), T = b.dev.home(); S.k.tut = 0;
  S.pop = n; S.res = { scrap: 3000, water: 3000, food: 3000 }; b.dev.run(0.01);
  const sp = T.findIndex(t => t.pent); S.owned.add(sp); S.seen.add(sp); b.dev.spire.gift(sp); b.dev.run(0.01);
  return { ...b, S, T, sp, pad };
}
const at = (h, s) => h.indexOf(s);

test('the Spire card puts Teach above a hundred names, and the names scroll in their own window', () => {
  const { dev, S, sp } = bigColony(), P = dev.pol; assert.ok(S.people.length >= 100, 'a big colony: ' + S.people.length);
  dev.setView('surface'); dev.sel(sp); let h = dev.panel();
  assert.ok(h.includes('<div class="lrows" data-keep="les">'), 'the names are in a window of their own');
  assert.ok(at(h, 'Tap a name to choose') > 0 && at(h, 'Tap a name to choose') < at(h, 'class="lrows"'), 'the hint is above the names');
  assert.ok(h.includes('>' + S.people.length + ' people<'), 'how many'); assert.ok(h.includes('scroll the list'), 'and a hint to scroll');
  for (const p of S.people) assert.ok(at(h, 'data-act="les:pick:' + p.id + '"') > at(h, 'class="lrows"'), p.name + ' is in the window');
  const far = P.order().filter(id => !P.gain(id).max).at(-1), who = S.people.find(p => p.id === far);
  dev.act('les:pick:' + far); h = dev.panel(); assert.equal(P.pick(), far);
  const go = at(h, 'data-act="les:go"'); assert.ok(go > 0, 'Teach is there'); assert.ok(go < at(h, 'class="lrows"'), 'and it is above the list, even for the last name');
  assert.ok(at(h, 'data-act="les:no"') < at(h, 'class="lrows"'), 'Not yet too');
  assert.ok(h.slice(go, at(h, 'class="lrows"')).includes('Teach ' + who.name), 'it names who');
  const iq = who.iq | 0; dev.act('les:go'); assert.equal(S.k.taught, 1); assert.ok((who.iq | 0) > iq, 'the one picked at the bottom was taught');
});

test('the People tab, the ark hold and the expedition crew scroll in their own windows', () => {
  const { dev, S, pad } = bigColony();
  dev.uix.setTab('people'); let h = dev.panel();
  assert.ok(h.includes('<div class="plist pscroll" data-keep="ppl">'), 'the People list is a window');
  for (const p of S.people.slice(0, 5).concat(S.people.slice(-5))) assert.ok(h.lastIndexOf('<b>' + p.name + '</b>') > at(h, 'data-keep="ppl"'), p.name + ' is in it');
  dev.uix.setTab('here'); dev.setView('surface'); dev.sel(pad); h = dev.panel();
  assert.ok(h.includes('<div class="acts pscroll" data-keep="xcrew">'), 'the crew picker is a window');
  assert.ok(at(h, 'data-act="xr:+"') > at(h, 'data-keep="xcrew"'), 'the rations under it stay in the panel');
  for (const k of SILO) S.h.silo.parts[k] = 1; const bunker = [...S.owned].find(i => S.bld[i] === 'bunker'); dev.sel(bunker); h = dev.panel();
  assert.ok(h.includes('<div class="acts pscroll" data-keep="hold">'), 'the ark hold is a window');
  for (const p of S.people) assert.ok(h.includes('data-act="hold:p:' + p.id + '"'), p.name + ' can board');
});

test('the list window takes its height from the panel, and the panel is rebuilt only when it changes', () => {
  assert.match(page, /cs\.setProperty\("--list-max",/, 'the layout sets how tall a list window is');
  assert.match(page, /\.lrows\{[^}]*max-height:var\(--list-max/); assert.match(page, /\.pscroll\{[^}]*overflow-y:auto/);
  const { dev, S, sp, els } = bigColony(); dev.setView('surface'); dev.sel(sp); dev.run(0.01);
  const P = els.get('panel'); P.innerHTML += '<!--mark-->'; dev.run(0.01);
  assert.match(P.innerHTML, /mark/, 'nothing changed, so the panel was left alone (a list being scrolled keeps moving)');
  dev.act('les:pick:' + S.people[0].id); assert.doesNotMatch(dev.panel(), /mark/, 'a change rebuilds it');
});

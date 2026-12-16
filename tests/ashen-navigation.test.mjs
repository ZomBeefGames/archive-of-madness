// Navigate with the actual field buttons as well as drawer actions. A route must
// preserve the destination, selected tile, and separation of the colony saves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase } from './ashen-harness.mjs';

function base() {
  const b = boot(), { dev } = b;
  readyBase(dev);
  const S = dev.S();
  S.ug['0,4'] = { d: 1 }; // The ready base already has rooms on the left of the shaft.
  S.res = { scrap: 3000, water: 900, food: 900 };
  S.pop = 20;
  dev.run(0.01);
  dev.act('view:home');
  return { ...b, S, arrow: b.els.get('dive'), click: id => dev.zoomx.click(id) };
}

function settle({ dev, S }, pk) {
  S.pl ||= {};
  S.pl[pk] = { own: true, people: 6, b: {} };
  dev.act('cb:wfound:' + pk);
  assert.equal(dev.view(), 'below');
  assert.equal(dev.cave.at(), 'w:' + pk);
  return dev.col.of(pk);
}

function makeCave({ dev, S }) {
  const i = dev.home().findIndex((t, j) => !t.pent && t.b !== 'sea' && !S.owned.has(j)
    && dev.genMap(j).pois.some(p => p.type === 'cave'));
  assert.ok(i >= 0);
  S.owned.add(i);
  S.seen.add(i);
  dev.sel(i);
  dev.act('walk');
  const ms = dev.mapState();
  ms.rev = '1'.repeat(ms.rev.length);
  dev.act('leave');
  dev.act('cb:found');
  assert.equal(dev.cave.at(), String(i));
  return i;
}

test('the same arrow opens the selected cave or home and surfaces at the corresponding hatch', () => {
  const b = base(), { dev, click, arrow, A, els, frame } = b;
  const tile = makeCave(b);
  assert.match(arrow.title, /Back to the surface/);
  const up = arrow.innerHTML;
  click('dive');
  frame(1350);
  assert.equal(dev.view(), 'surface');
  assert.equal(dev.col.sel(), tile);
  assert.notEqual(arrow.innerHTML, up);
  assert.equal(arrow.title, 'Go below · Cave ' + tile);
  assert.ok(els.get('locator').innerHTML.includes('Cave ' + tile));
  dev.uix.setTab('places');
  dev.uix.set('peek');
  click('dive');
  frame(1700);
  assert.equal(dev.uix.tab(), 'here');
  assert.equal(dev.uix.st().st, 'half');
  assert.equal(dev.cave.at(), String(tile));
  assert.match(dev.panel(), /The cave mouth/);
  dev.act('cb:up');
  click('home');
  frame(2050);
  assert.equal(dev.col.sel(), A.start);
  assert.equal(arrow.title, 'Go below · Home bunker');
  click('dive');
  assert.equal(dev.cave.at(), '');
  assert.equal(dev.view(), 'below');
  dev.act('surface');
  assert.equal(dev.col.sel(), A.start);
  dev.act('wh:go:' + tile);
  dev.act('cb:open');
  assert.equal(dev.cave.at(), String(tile));
  dev.act('surface');
  assert.equal(dev.col.sel(), tile);
  assert.equal(A.bugs.length, 0);
});

test('a locked home never blocks another hatch or charges the player for opening it', () => {
  const b = base(), { dev, S, click, arrow } = b;
  const i = makeCave(b);
  settle(b, 'mire');
  S.hatch = false;
  const cost = S.res.scrap;
  dev.act('view:home');
  assert.equal(arrow.hidden, true);
  click('dive');
  assert.equal(dev.view(), 'surface');
  dev.sel(i);
  assert.equal(arrow.hidden, false);
  click('dive');
  assert.equal(dev.cave.at(), String(i));
  dev.act('cb:home');
  assert.equal(dev.cave.at(), String(i));
  dev.act('wh:col:mire');
  assert.equal(arrow.hidden, false);
  click('dive');
  assert.equal(dev.cave.at(), 'w:mire');
  click('dive');
  assert.equal(dev.view(), 'away');
  assert.equal(S.hatch, false);
  assert.equal(S.res.scrap, cost);
});

test('every expedition planet has the same controls without a ship or crew', () => {
  const b = base(), { dev, arrow, click, A, frame } = b;
  let t = 1000;
  for (const pk of ['mire', 'cinder', 'glass']) {
    const B = settle(b, pk);
    click('dive');
    frame(t += 350);
    assert.equal(dev.view(), 'away');
    assert.equal(dev.col.awk(), pk);
    assert.equal(dev.col.sel(), B.tile);
    assert.equal(arrow.hidden, false);
    assert.match(arrow.title, /^Go below/);
    assert.ok(dev.panel().includes('cb:go:w:' + pk));
    dev.sel(B.land.find(i => i !== B.tile));
    click('home');
    assert.equal(dev.col.sel(), B.tile);
    click('sys');
    assert.equal(dev.emp.body(), pk);
    assert.equal(arrow.hidden, true);
    click('sys');
    assert.equal(dev.col.awk(), pk);
    click('dive');
    frame(t += 350);
    assert.equal(dev.cave.at(), 'w:' + pk);
    assert.match(dev.panel(), /Back to the surface/);
    assert.match(arrow.title, /^Back to the surface/);
    dev.act('cb:up');
    assert.equal(dev.col.sel(), B.tile);
    dev.act('view:home');
    assert.equal(dev.col.sel(), A.start);
  }
  assert.equal(A.bugs.length, 0);
});

test('switching from a ship to a different colony keeps the crew and hatch controls separate', () => {
  const b = base(), { dev, S, click, arrow } = b;
  const B = settle(b, 'mire');
  const crew = S.people.splice(0, 3);
  S.pop = S.people.length;
  S.x = { w: 'cinder', phase: 'orbit', t: 0, total: 30, crew, steps: 60, hold: { scrap: 0, water: 0, food: 0 },
    cap: 400, notes: [], site: -1, hurt: 0, boost: -1, paid: { parts: 0, rations: {}, fuel: 0 },
    veh: '', arts: [], glyphs: 0, enc: null, encLeg: '' };
  dev.act('view:away');
  assert.equal(arrow.hidden, true);
  click('dive');
  assert.equal(dev.view(), 'away');
  const site = dev.col.home('cinder');
  dev.sel(site);
  dev.act('land');
  assert.equal(S.x.site, site);
  dev.act('wh:col:mire');
  assert.equal(dev.col.sel(), B.tile);
  click('dive');
  assert.equal(dev.cave.at(), 'w:mire');
  click('dive');
  assert.equal(dev.col.awk(), 'mire');
  dev.act('view:away');
  assert.equal(dev.col.awk(), 'cinder');
  assert.equal(dev.col.sel(), site);
  dev.act('cb:wfound:cinder');
  click('dive');
  assert.equal(dev.col.sel(), site);
  dev.sel(dev.col.of('cinder').land.find(i => i !== site));
  assert.match(dev.panel(), /data-act="view:ship"/);
  dev.act('view:ship');
  assert.match(dev.panel(), /Your ship/);
  dev.act('xwalk');
  assert.equal(dev.view(), 'map');
  dev.act('wh:col:mire');
  dev.act('df:sqback');
  dev.act('leave');
  assert.equal(dev.view(), 'away');
  assert.equal(dev.col.awk(), 'cinder');
  assert.equal(dev.col.sel(), site);
  assert.equal(S.x.site, site);
});

test('a Fleet bunker opens its own atlas globe, builds there and keeps that surface after reload', () => {
  const b = base(), { dev, S, A, click, frame } = b;
  const p = dev.fleet.near().flatMap(s => s.planets).find(x => x.fac !== 'giant');
  const pk = p.key, B = settle(b, pk);
  assert.ok(B && B.land.length > 1);
  const geo = dev.atlas.tiles(dev.atlas.chart(p.chart).worlds[p.terrain.k]);
  assert.deepEqual(dev.col.tiles(pk)[B.tile].base, geo[B.tile].base);
  click('dive');
  dev.draw();
  frame(1400);
  assert.equal(dev.col.awk(), pk);
  assert.equal(dev.col.sel(), B.tile);
  assert.ok(dev.panel().includes(p.name));
  const i = B.land.find(j => j !== B.tile), before = S.bld[i];
  dev.sel(i);
  dev.act('build:still');
  assert.equal(B.sb[i], 'still');
  assert.equal(S.bld[i], before);
  dev.act('sys');
  assert.equal(dev.atlas.ui().open, true);
  assert.equal(S.atlas.at, p.chart);
  assert.equal(dev.atlas.ui().w, p.terrain.k);
  assert.ok(dev.panel().includes('cb:col:' + pk));
  dev.draw();
  dev.act('atl:close');
  assert.equal(dev.view(), 'away');
  assert.equal(dev.col.awk(), pk);
  click('sys');
  dev.act('cb:col:' + pk);
  assert.equal(dev.col.sel(), B.tile);
  click('dive');
  assert.equal(dev.cave.at(), 'w:' + pk);
  assert.equal(A.bugs.length, 0);
  S.raid.on = true;
  const raid = dev.col.raid(pk);
  assert.equal(raid.w, pk);
  const save = JSON.stringify({ ...dev.ser(), saved: Date.now() });
  const { dev: d } = boot(new Map([['ashen-sphere-v9', save]]));
  d.act('df:look');
  assert.equal(d.col.awk(), pk);
  assert.equal(d.col.sel(), raid.i);
  d.act('wh:col:' + pk);
  assert.equal(d.col.sel(), B.tile);
  assert.equal(d.col.of(pk).sb[i], 'still');
  d.zoomx.click('dive');
  assert.equal(d.cave.at(), 'w:' + pk);
  d.act('cb:up');
  assert.equal(d.col.awk(), pk);
  d.draw();
});

test('zoom, room selection and active dig countdown belong to the current bunker', () => {
  const b = base(), { dev, click, els, S, frame, A } = b;
  const B = settle(b, 'glass');
  dev.draw();
  click('z-in');
  const z = dev.zoomx.cam('below').z;
  assert.ok(z > 1);
  assert.equal(els.get('home').hidden, false);
  dev.selU('1,4');
  dev.act('dig');
  assert.ok(B.dig);
  S.dig = { k: '1,4', left: 79, total: 80 };
  frame(1400);
  assert.equal(+els.get('digleft').textContent, Math.ceil(B.dig.left));
  dev.act('cb:home');
  assert.equal(dev.zoomx.cam('below').z, 1);
  dev.selU('1,4');
  frame(1800);
  assert.equal(+els.get('digleft').textContent, Math.ceil(S.dig.left));
  dev.act('cb:go:w:glass');
  assert.equal(dev.zoomx.cam('below').z, z);
  assert.match(dev.panel(), /id="digleft"/);
  click('dive');
  click('dive');
  frame(2200);
  assert.equal(+els.get('digleft').textContent, Math.ceil(B.dig.left));
  assert.match(dev.panel(), /id="digleft"/);
  assert.equal(dev.zoomx.cam('below').z, z);
  click('home');
  assert.equal(dev.zoomx.cam('below').z, 1);
  assert.equal(els.get('home').hidden, true);
  assert.equal(A.bugs.length, 0);
});

test('abandoning a bunker removes the route and a replacement starts with a fresh camera', () => {
  const b = base(), { dev, S, click, A } = b;
  settle(b, 'mire');
  click('z-in');
  dev.act('cb:quit');
  dev.act('cb:quitgo');
  assert.equal(dev.view(), 'surface');
  assert.equal(dev.col.sel(), A.start);
  assert.equal(S.cbs['w:mire'], undefined);
  dev.act('wh:bk:w:mire');
  assert.equal(dev.view(), 'surface');
  settle(b, 'mire');
  assert.equal(dev.zoomx.cam('below').z, 1);
});

test('older Fleet saves with only underground rooms gain a valid hatch without losing people or rooms', () => {
  const b = base(), { dev } = b;
  const pk = dev.fleet.near().flatMap(s => s.planets).find(p => p.fac !== 'giant').key;
  settle(b, pk);
  const old = JSON.parse(JSON.stringify(dev.ser()));
  const key = 'w:' + pk, B = old.cbs[key];
  B.tile = 0;
  for (const f of ['land', 'sb', 'so', 'sdmg', 'dfs']) delete B[f];
  const { dev: d } = boot(new Map([['ashen-sphere-v9', JSON.stringify(old)]]));
  d.act('wh:bk:' + key);
  d.zoomx.click('dive');
  assert.equal(d.view(), 'away');
  const C = d.col.of(pk);
  assert.equal(d.col.sel(), C.tile);
  assert.equal(C.sb[C.tile], 'bunker');
  assert.notEqual(d.col.tiles(pk)[C.tile].b, 'sea');
  assert.equal(d.col.tiles(pk)[C.tile].pent, false);
  assert.equal(JSON.stringify(C.ug), JSON.stringify(B.ug));
  assert.equal([...C.people].map(p => p.id).join(), B.people.map(p => p.id).join());
  d.zoomx.click('dive');
  assert.equal(d.cave.at(), key);
});

test('system map, Places and bunker switcher agree on the destination, including a cave at index zero', () => {
  const { dev, S, A, click, frame } = base();
  S.cbs ||= {};
  S.cbs[0] = { v: 2, kind: 'cave', ug: { '0,4': { d: 1 } }, order: [], people: [], dig: null };
  dev.run(0.01);
  dev.act('wh:go:0');
  click('dive');
  assert.equal(dev.cave.at(), '0');
  dev.act('cb:home');
  click('dive');
  assert.equal(dev.col.sel(), A.start);
  click('sys');
  frame(1400);
  assert.equal(dev.view(), 'stars');
  assert.match(dev.panel().replace(/<[^>]+>/g, ' '), /Go below/);
  dev.act('wh:below');
  assert.equal(dev.view(), 'below');
  assert.equal(dev.cave.at(), '');
  dev.act('cb:go:0');
  click('dive');
  assert.equal(dev.col.sel(), 0);
  dev.cave.go(0);
  assert.equal(dev.cave.at(), '0');
});

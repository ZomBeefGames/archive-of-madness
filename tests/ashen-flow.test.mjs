import test from 'node:test';
import assert from 'node:assert/strict';
import { boot } from './ashen-harness.mjs';

test('the field guide selects reachable land without spending, then quotes the real map allowance', () => {
  const { dev, A } = boot();
  const S = dev.S(), before = { ...S.res };
  assert.match(dev.panel(), /data-act="tut:find"/);
  dev.act('tut:find');
  assert.deepEqual({ ...S.res }, before);
  assert.equal(S.exp, null);
  assert.equal(dev.uix.tutStep(), 1);
  const panel = dev.panel();
  const i = Number(panel.match(/Tile (\d+) ·/)[1]);
  assert.ok(!S.owned.has(i) && S.seen.has(i) && dev.fn.reachHome(i));
  assert.notEqual(dev.home()[i].b, 'sea');
  const quote = Number(panel.match(/data-act="explore"[^]*? · (\d+) steps/)[1]);
  dev.act('explore');
  assert.equal(S.exp.i, i);
  assert.equal(S.exp.sup, quote);
  dev.draw();
  assert.deepEqual([...A.bugs], []);
});

test('a resumed expedition returns to its original tile, with progress intact', () => {
  const { dev, storage } = boot();
  dev.act('tut:find');
  dev.act('explore');
  const i = dev.S().exp.i;
  const loaded = boot(storage).dev;
  assert.equal(loaded.view(), 'map');
  const seen = loaded.mapState().rev;
  loaded.act('leave');
  assert.equal(loaded.view(), 'surface');
  assert.match(loaded.panel(), new RegExp('Tile ' + i + ' ·'));
  assert.equal(loaded.S().maps[i].rev, seen);
});

test('the pause control survives a long frame and resumes at the previous speed', () => {
  const { dev, els, frame } = boot();
  const button = els.get('pause');
  dev.act('opt:spd:3');
  button.onclick();
  const t = dev.S().t;
  frame(1300);
  frame(40000);
  assert.equal(dev.S().t, t);
  assert.equal(dev.pol.spd(), 0);
  assert.equal(button.title, 'Resume colony clock');
  button.onclick();
  assert.equal(dev.pol.spd(), 3);
  frame(40200);
  assert.ok(dev.S().t > t + 0.59);
});

test('the active tab is keyboard reachable and a map selection resets the page', () => {
  const { dev } = boot(), U = dev.uix;
  for (const name of ['people', 'research', 'menu', 'guide', 'here']) {
    U.setTab(name);
    assert.equal((U.tabs().match(/tabindex="0"/g) || []).length, 1);
    assert.match(U.tabs(), new RegExp('id="nav-' + name + '" tabindex="0" aria-controls="panel"'));
  }
  dev.act('tut:find');
  U.setTab('places');
  dev.act('wh:go:' + dev.S().owned.values().next().value);
  assert.equal(U.tab(), 'here');
  assert.match(dev.panel(), /region-art/);
});

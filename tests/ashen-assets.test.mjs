// Exercise decoded artwork as well as the canvas-only fallback in ashen-art.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { boot, readyBase, rich } from './ashen-harness.mjs';

const page = await readFile(new URL('../ashen-sphere.html', import.meta.url), 'utf8');
const images = [...page.matchAll(/id="art-(\w+)" src="data:image\/webp;base64,([^"]+)"/g)].map(([, key, data]) => {
  const bytes = Buffer.from(data, 'base64');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, key + ' is complete');
  const extended = bytes.toString('ascii', 12, 16) === 'VP8X';
  const naturalWidth = extended ? bytes.readUIntLE(24, 3) + 1 : bytes.readUInt16LE(26) & 16383;
  const naturalHeight = extended ? bytes.readUIntLE(27, 3) + 1 : bytes.readUInt16LE(28) & 16383;
  return { key, naturalWidth, naturalHeight, src: 'data:image/webp;base64,' + data };
});

function illustrated(late = false) {
  const samples = [], load = [], classes = new Set();
  const b = boot(new Map(), ({ document }, ctx, els) => {
    document.documentElement = { style: { setProperty() {} }, classList: { add: c => classes.add(c) } };
    for (const img of images) {
      els.set('art-' + img.key, { ...img, complete: !late, addEventListener(event, fn) {
        if (event === 'load') load.push(fn);
      } });
    }
    ctx.drawImage = (img, ...rect) => {
      if (!img.key) return;
      const [x, y, w, h, , , dw, dh] = rect;
      assert.ok(rect.every(Number.isFinite) && w > 0 && h > 0 && dw > 0 && dh > 0, img.key + ' has a valid crop');
      assert.ok(x >= 0 && y >= 0 && x + w <= img.naturalWidth + .001 && y + h <= img.naturalHeight + .001, img.key + ' stays in bounds');
      samples.push({ key: img.key, row: Math.floor(4 * y / img.naturalHeight), col: Math.floor(4 * x / img.naturalWidth), rect });
    };
  });
  return { ...b, load, classes, draw(key) {
    samples.length = 0;
    b.dev.draw();
    assert.deepEqual([...b.A.bugs], []);
    return samples.filter(s => s.key === key);
  } };
}

test('late image loads activate both menus and leave undiscovered tiles under cloud cover', () => {
  const { dev, draw, classes, load } = illustrated(true);
  dev.setView('surface');
  assert.equal(draw('ground').length, 0);
  assert.equal(load.length, 4);
  load.forEach(fn => fn());
  assert.deepEqual(classes, new Set(['has-sites', 'has-rooms']));
  assert.ok(draw('sites').length >= 3);
  const S = dev.S(), hidden = draw('ground');
  assert.ok(hidden.some(s => s.row === 3), 'clouds cover unexplored land');
  assert.ok(hidden.some(s => s.row < 2), 'the landing site has terrain');
  for (const i of dev.home().keys()) S.seen.add(i);
  assert.ok(draw('ground').every(s => s.row < 2), 'no clouds remain after full discovery');
});

test('all 16 interior crops draw, including the moving lift, without changing the save', () => {
  const { dev, draw, els } = illustrated();
  readyBase(dev);
  const S = dev.S();
  S.ug['0,4'] = { d: 1 };
  S.ug['0,5'] = { d: 1 };
  const types = ['bunks', 'pump', 'hydro', 'gen', 'furnace', 'shop', 'store', 'freezer', 'med', 'radio', 'lab', 'fuel', 'algae', 'mine'];
  types.forEach((room, i) => {
    const k = (1 + Math.floor(i / 8)) + ',' + [0,1,2,3,5,6,7,8][i % 8];
    S.ug[k] = room === 'mine' ? { d: 1, room, vein: 'iron', left: 8 } : { d: 1, room };
    S.order.push('u:' + k);
  });
  dev.run(.01);
  dev.setView('below');
  dev.selU('0,5');
  assert.match(els.get('panel').innerHTML, /room-sample/);
  const save = () => JSON.stringify({ ...dev.ser(), saved: null });
  const before = save();
  assert.equal(new Set(draw('rooms').map(s => s.row * 4 + s.col)).size, 16);
  assert.equal(save(), before);
});

test('home, Mirewater, Cinderfall and Glasswind draw distinct skylines over the local bunker', () => {
  const { dev, draw } = illustrated();
  readyBase(dev);
  const S = dev.S();
  S.ug['0,4'] = { d: 1 };
  dev.setView('below');
  assert.deepEqual(draw('horizons').map(s => s.row), [0]);
  S.pl = {};
  for (const [key, row] of [['mire', 1], ['cinder', 2], ['glass', 3]]) {
    rich(S);
    S.pl[key] = { own: true, people: 6, b: {} };
    dev.act('cb:wfound:' + key);
    assert.equal(dev.cave.at(), 'w:' + key);
    assert.deepEqual(draw('horizons').map(s => s.row), [row]);
    assert.ok(draw('rooms').length);
    dev.zoomx.click('dive');
    assert.ok(draw('ground').length);
  }
});

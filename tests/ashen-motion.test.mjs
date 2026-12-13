// Ashen Sphere: the squad on a tile map glides from cell to cell and faces the way it walks (the second one follows),
// the little puppets walk on bent knees with a swinging arm, and under water the crew rides a proper diving bell over a
// seabed with kelp, light from the surface, marine snow and the odd shoal of fish.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boot, readyBase } from './ashen-harness.mjs';

const page = readFileSync(new URL('../ashen-sphere.html', import.meta.url), 'utf8');

test('on a map the squad glides between cells and turns to face the way it goes', () => {
  const { dev, frame, A } = boot(); readyBase(dev); const S = dev.S(), T = dev.home();
  const t = [...S.owned].find(i => T[i].b !== 'sea' && S.bld[i] !== 'bunker'); dev.setView('surface'); dev.sel(t); dev.act('explore'); assert.ok(S.exp, 'out on the map');
  const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length);
  const M = dev.map(), W = M.w, x0 = S.exp.pos % W, y0 = (S.exp.pos / W) | 0;
  let goal = -1; for (let dx = 2; dx < 6 && goal < 0; dx++) for (const sg of [-1, 1]) { const k = y0 * W + x0 + sg * dx; if (x0 + sg * dx >= 0 && x0 + sg * dx < W && dev.path(k)) { goal = k; break; } }
  assert.ok(goal >= 0, 'somewhere to walk to on the same row'); const dir = Math.sign((goal % W) - x0);
  frame(1000); frame(1001); const m0 = dev.mapx.mv(); assert.equal(m0.lx, x0, 'standing on its cell');
  frame(1140); const m1 = dev.mapx.mv(); assert.equal(S.exp.pos % W, x0 + dir, 'one step'); assert.equal(m1.f, dir, 'facing the way it walks');
  frame(1205); const m2 = dev.mapx.mv(); assert.ok((m2.lx - x0) * dir > 0.2 && (m2.lx - x0) * dir < 0.8, 'half way between the cells: ' + m2.lx);
  assert.ok((m2.fx - m2.lx) * dir < 0, 'the second one follows behind');
  for (let n = 0; n < 40; n++) frame(1270 + n * 65); const m3 = dev.mapx.mv(); assert.equal(m3.lx, goal % W, 'arrived'); assert.ok(Math.abs(m3.fx - m3.lx) < 0.6, 'and the other caught up alongside');
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('under water the crew rides the diving bell over a living seabed, and it all draws by any light', () => {
  const { dev, frame, A } = boot(); readyBase(dev); const S = dev.S(), T = dev.home();
  const shore = T.findIndex(t => t.b !== 'sea' && t.coast && !t.pent); S.owned.add(shore); const sea = T[shore].n.find(j => T[j].b === 'sea');
  for (const j of [shore, ...T[shore].n]) S.seen.add(j); S.veh.bell = 1; dev.setView('surface'); dev.sel(sea); S.res.food = 400; S.res.water = 400; dev.act('explore');
  assert.ok(S.exp && S.exp.sea, 'under water'); const ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length);
  for (let n = 0; n < 30; n++) frame(2000 + n * 700);   // long enough for a shoal to cross
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
  assert.match(page, /function bellFront\(/); assert.match(page, /function seaLive\(/); assert.match(page, /if\(e\.sea&&!e\.cave\)seaLive\(/);
  assert.match(page, /drawFog\(ox,oy,i,ms,cs,e\.sea&&!e\.cave\)/, 'the fog is deep water blue down there');
});

test('the little puppets walk on bent knees with a swinging arm', () => {
  assert.match(page, /function knee\(hx, hy, fx, fy, L, f\)/);
  assert.match(page, /legTo\(x \+ f \* \(sw \* 20 \+ 2\) \* k/, 'the legs take turns');
  assert.match(page, /var th = wk \? 0\.3 \+ sw \* 0\.62/, 'the arm swings against the near leg');
});

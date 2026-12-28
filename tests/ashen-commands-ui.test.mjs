// Ashen Sphere: big rooms, command buttons and pop-ups (owner, 28 Dec 2026: "the 2x2 and 4x4 rooms should turn into big rooms
// of thier version", "I want more buttons for control build send squad walk tile ect.", "if you click a tile you get buttons
// for control defenses walk tile slave ect if you hover over a button you get a small pop-up description same with hovering
// over tiles enemy's ect.", "a more clean less cluttered ui").
import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, readyBase, rich } from './ashen-harness.mjs';

const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
function base() { const b = boot(); readyBase(b.dev); const S = b.dev.S(); rich(S); S.pop = Math.max(S.pop, 20); b.dev.run(0.01); return { ...b, S, T: b.dev.home() }; }
const labs = L => [...L].map(c => c.lab);
// an empty tile of yours, next to your land
function emptyTile(S, T) { for (const i of S.owned) for (const j of T[i].n) if (T[j].b !== 'sea' && T[j].b !== 'spire' && !S.owned.has(j) && !S.bld[j]) { S.owned.add(j); S.seen.add(j); return j; } return -1; }

test('a tile you pick gets command buttons from the panel\'s own actions: build, walk tile, send squad, defenses, salvage, go below', () => {
  const { dev, S, T, A } = base();
  // an empty tile of yours: build (a picker), walk tile, defenses
  const empty = emptyTile(S, T); assert.ok(empty >= 0); dev.run(0.01); dev.setView('surface'); dev.sel(empty);
  let L = dev.cmds.list(); assert.deepEqual(labs(L).filter(l => ['Build', 'Walk tile', 'Defenses'].includes(l)), ['Build', 'Walk tile', 'Defenses'], labs(L).join(', '));
  const B = L.find(c => c.lab === 'Build'); assert.ok(B.items.length >= 3 && B.items.every(a => a.act.startsWith('build:')), 'the build picker holds the buildings');
  assert.ok(B.items.some(a => a.label === 'Scav Camp' && a.cost && a.cost.scrap > 0), 'with names and costs');
  const bar = dev.cmds.bar(); assert.match(bar, /data-pick="Build on this tile"/); assert.match(bar, /data-act="walk"/); assert.equal(dev.cmds.hidden(), false);
  assert.match(bar, /data-tip="&lt;b&gt;Walk this tile&lt;\/b&gt;&lt;br&gt;Free on your land/, 'each button carries its pop-up');
  // the picker, and building from it
  const pk = dev.cmds.pick('Build on this tile'); assert.match(pk, /class="pick" data-act="build:camp"/); assert.match(text(pk), /Scav Camp \d+ scrap/);
  dev.cmds.press('build:camp'); assert.equal(S.bld[empty], 'camp', 'built from the picker');
  // a building: salvage it (tear down), walk it; salvage comes last
  L = dev.cmds.list(); assert.ok(labs(L).includes('Salvage') && labs(L).includes('Walk tile')); assert.equal(labs(L).at(-1), 'Salvage');
  assert.match(L.find(c => c.lab === 'Salvage').sub, /Get some parts back/);
  // land next to yours: send a squad
  const fr = T.findIndex((t, i) => !S.owned.has(i) && t.b !== 'sea' && S.seen.has(i) && t.n.some(j => S.owned.has(j)));
  dev.sel(fr); assert.ok(labs(dev.cmds.list()).includes('Send squad'), labs(dev.cmds.list()).join(', '));
  // the bunker: go below
  dev.sel([...S.owned].find(i => S.bld[i] === 'bunker')); assert.ok(labs(dev.cmds.list()).includes('Go below'));
  // nothing picked: no bar
  dev.sel(-1); dev.cmds.bar(); assert.equal(dev.cmds.hidden(), true);
  assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

test('below, an open space offers its rooms in a picker, and a room offers repair or salvage', () => {
  const { dev, S } = base(); dev.setView('below');
  const open = '1,0'; S.ug[open] = { d: 1 }; S.order = S.order.filter(x => x !== 'u:' + open); dev.run(0.01); dev.selU(open);
  const L = dev.cmds.list(), R = L.find(c => c.lab === 'Build room'); assert.ok(R && R.items.some(a => a.act === 'room:pump'), labs(L).join(', '));
  dev.cmds.press('room:pump'); assert.equal(S.ug[open].room, 'pump');
  assert.ok(labs(dev.cmds.list()).includes('Salvage'), 'a room can be stripped');
});

test('the panel is cleaner with a mouse: buttons keep a cost line and show the rest on hover; the words stay for touch', () => {
  const { dev, S, T } = base(); const e = emptyTile(S, T); dev.run(0.01); dev.setView('surface'); dev.sel(e);
  const p = dev.panel(); assert.match(p, /<small>[^<]*scrap<\/small><em class="cost">\d+ scrap<\/em>/, 'the description stays in the button, with the cost on its own line');
  const acts = dev.cmds.acts(p); assert.ok(acts.find(a => a.act === 'walk').sub.length > 0);
});

test('pop-ups: a tile says what and whose it is, a room says if it runs, a creature says your odds', () => {
  const { dev, S, T } = base();
  const camp = [...S.owned].find(i => S.bld[i] && S.bld[i] !== 'bunker'); assert.match(text(dev.cmds.tile(camp)), /yours/);
  const fr = T.findIndex((t, i) => !S.owned.has(i) && t.b !== 'sea' && S.seen.has(i) && t.n.some(j => S.owned.has(j)));
  assert.match(text(dev.cmds.tile(fr)), /next to your land · \d+ threats? to clear/);
  const far = T.findIndex((t, i) => !S.seen.has(i)); assert.match(text(dev.cmds.tile(far)), /Unexplored/);
  // below: a big room by its name, an open space, the rock
  for (const k of Object.keys(S.ug)) if (S.ug[k].room) delete S.ug[k].room;
  S.order = S.order.filter(id => typeof id !== 'string' || !id.startsWith('u:'));
  for (const k of ['1,0', '1,1', '2,0', '2,1']) { S.ug[k] = { d: 1, room: 'store' }; S.order.push('u:' + k); } dev.run(0.01);
  assert.match(text(dev.cmds.room('2,1')), /Warehouse running · linked ×1\.5/); assert.match(text(dev.cmds.room('0,4')), /shaft/);
  assert.match(text(dev.cmds.room('11,0')), /Rock/);
  // a creature on a tile being walked
  dev.setView('surface'); dev.sel(fr); dev.act('explore'); assert.ok(S.exp, 'out walking'); const e = S.exp, M = dev.genMap(e.i);
  const ix = M.pois.findIndex(q => q.type === 'threat'); assert.ok(ix >= 0); const k = M.pois[ix].k, ms = dev.mapState(); ms.rev = '1'.repeat(ms.rev.length);
  assert.match(text(dev.cmds.map(k)), /Danger \d+ · your squad \d+ · about \d+% to win/);
});

test('linked blocks become big rooms with their own names; a bigger square wins, and leftover cells stay rooms', () => {
  const { dev, S, A } = base();
  for (const k of Object.keys(S.ug)) if (S.ug[k].room) delete S.ug[k].room;
  S.order = S.order.filter(id => typeof id !== 'string' || !id.startsWith('u:'));
  const put = (k, room) => { S.ug[k] = { d: 1, room }; S.order.push('u:' + k); };
  for (let r = 1; r <= 4; r++) for (let c = 0; c < 4; c++) put(r + ',' + c, 'store');   // a 4x4
  for (const k of ['1,5', '1,6', '1,7', '2,5', '2,6', '2,7']) put(k, 'pump');   // a 2x3: one big room, one column left over
  dev.run(0.01); const big = dev.links.big();
  assert.deepEqual([...big].map(b => b.room + b.n).sort(), ['pump2', 'store4']);
  const pumps = big.find(b => b.room === 'pump'); assert.deepEqual([...pumps.cells].sort(), ['1,5', '1,6', '2,5', '2,6']);
  dev.setView('below'); dev.selU('3,3'); assert.match(text(dev.panel()), /Grand Warehouse: sixteen Storage rooms made one big room\. Double the storage/);
  dev.selU('2,7'); assert.match(text(dev.panel()), /Linked 2x2 block\./, 'the leftover column is still linked, a room of its own');
  assert.doesNotThrow(() => dev.draw(), 'big rooms draw'); assert.equal(A.bugs.length, 0, A.bugs.join('; '));
});

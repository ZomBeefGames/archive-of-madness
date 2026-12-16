// Shared harness for the Ashen Sphere tests: runs the page script in a Node VM with a tiny stand-in for the browser
// (no canvas output, no network) and exposes the page's own test hooks (window.__ashen.dev).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const page = await readFile(new URL('../ashen-sphere.html', import.meta.url), 'utf8');
const script = page.match(/<script>([\s\S]*)<\/script>/)[1];

export function boot(storage = new Map(), prepare) {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = new Proxy({}, {
    get: (o, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => grad
      : k === 'measureText' ? s => ({ width: String(s).length * 7 })
      : k in o ? o[k] : noop,
    set: (o, k, v) => { o[k] = v; return true; },
  });
  const els = new Map();
  const el = id => {
    if (!els.has(id)) els.set(id, {
      id, hidden: false, innerHTML: '', textContent: '', className: '', dataset: {}, style: {}, width: 0, height: 0,
      classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
      setAttribute: noop, getAttribute: () => null, addEventListener: noop, focus: noop, setPointerCapture: noop,
      querySelectorAll: () => [], querySelector: () => null, closest: () => null, getContext: () => ctx,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 420, right: 390, bottom: 420 }),
    });
    return els.get(id);
  };
  let raf = null, rafs = 0;
  const sandbox = {
    document: { getElementById: el, activeElement: { dataset: {} }, hidden: false, addEventListener: noop },
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class { observe() {} },
    localStorage: { getItem: k => storage.has(k) ? storage.get(k) : null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) },
    requestAnimationFrame: f => { raf = f; rafs++; return 1; },
    setTimeout: () => 0, clearTimeout: noop,
    performance: { now: () => 1000 }, location: { search: '' }, URLSearchParams, devicePixelRatio: 1,
    console, Math, JSON, Date, Map, Set, Array, Object, Number, String, Boolean, Error, Proxy,
    addEventListener: noop, removeEventListener: noop,   // (the fight keys listen on the window)
  };
  sandbox.window = sandbox;
  prepare?.(sandbox, ctx, els);
  vm.createContext(sandbox);
  vm.runInContext(script, sandbox);
  const A = sandbox.__ashen;
  assert.ok(A && A.dev, 'test hooks are exposed');
  return { A, dev: A.dev, storage, els, frame: t => raf && raf(t), rafs: () => rafs };
}

// Put a base at the point the expedition opens up: Lantern-2 repaired, a crewed pad, fuel, storage, people.
export function readyBase(dev) {
  const S = dev.S();
  S.k.ping = S.k.scout = S.k.lantern = true; S.h.secret = true;
  S.hatch = true;
  const T = dev.home();
  // the pad goes on one of the starter tiles; two fuel tanks on free land next to the base
  const pad = [...S.owned].find(i => S.bld[i] !== 'bunker');
  delete S.bld[pad]; S.order = S.order.filter(x => x !== pad);
  S.bld[pad] = 'pad'; S.order.push(pad);
  const free = [...new Set([...S.owned].flatMap(i => T[i].n))].filter(j => !S.owned.has(j) && T[j].b !== 'sea');
  for (const j of free.slice(0, 2)) { S.owned.add(j); S.bld[j] = 'tank'; S.order.push(j); }
  S.ug['0,0'] = { d: 1, room: 'fuel' }; S.order.push('u:0,0');
  for (const c of [1, 2, 3]) { S.ug['0,' + c] = { d: 1, room: 'store' }; S.order.push('u:0,' + c); }
  S.pop = 12; S.k.fuel = 200;
  S.res = { scrap: 900, water: 400, food: 400 };
  dev.run(1);
  S.res = { scrap: 900, water: 400, food: 400 };
  dev.run(0.01);
  return pad;
}

// A colony ready to crack a world: a station with a shipyard and a running space elevator (as in the ark tests), the
// silo done, the ark whole and one person in its hold.
export const MATS = () => ({ copper: 200, iron: 200, wire: 200, crystal: 200, powder: 10 });
export const rich = S => { S.res = { scrap: 3000, water: 900, food: 900 }; S.k.fuel = 300; S.mats = MATS(); };
const fit = (dev, S, sl, k) => { rich(S); dev.orbit.pick(sl); dev.orbit.act('fit:' + k); dev.run(16); };
export function readyToCrack(storage) {
  const b = boot(storage); readyBase(b.dev); const { dev } = b, S = dev.S(), T = dev.home(); S.pop = Math.max(S.pop, 14); S.mats = MATS();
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

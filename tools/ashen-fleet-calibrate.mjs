// Ashen Sphere: recompute FLEET_CAL in ashen-sphere.html. For each enemy in space (the Republic, pirates, a planet's own
// people) and each weapon a ship can carry, it finds the skill correction that makes a battle come out even when your
// fleet's strength equals their defence, with no refits on your side, so a battle's odds follow strength (a weapon that's
// good against them, and your refits, come on top of that). Bots fight each pairing out hundreds of times, through the
// page's own code. Run it after changing what a ship can carry or how an enemy fights:
//   node tools/ashen-fleet-calibrate.mjs        (about a minute: each pairing at defence 2 and 3, averaged)
// then paste the printed table between the /*FCAL*/ marks in FLEET_CAL.
import { boot } from '../tests/ashen-harness.mjs';

const { dev } = boot(), P = dev.fight.PUP, FL = dev.fleet, N = +process.env.N || 60, LVLS = (process.env.LVLS || '2,3').split(',').map(Number);
const YOU = { name: 'YOU', col: '#7fb2ff', hat: 'hard', big: 1 };
const LOOK = { republic: { name: 'THE GARRISON', col: '#5d6f9a', hat: 'kepi', big: 1 }, pirates: { name: 'PIRATES', col: '#9a5d5d', hat: 'band', big: 1 },
  locals: { name: 'THE LOCALS', col: '#c49a5a', hat: 'band', big: 1 } };
const WKS = [...new Set(Object.values(FL.SHIPW).map(W => W.wk))];
const FBASE = L => [0.5, 0.5, 1.5, 2.5, 3][Math.max(0, Math.min(4, L | 0))];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function levels(b, c) { let you = b - c, foe = b + c; if (you < 0) { foe -= you; you = 0; } if (foe < 0) { you -= foe; foe = 0; } if (you > 4) { foe -= you - 4; you = 4; } if (foe > 4) { you -= foe - 4; foe = 4; } return { you: clamp(you, 0, 4), foe: clamp(foe, 0, 4) }; }
function win(kind, lvl, w0, c, salt) {
  const D = FL.SFOE[kind], L = levels(FBASE(lvl), c); let n = 0;
  for (let s = 0; s < N; s++) {
    const g = P.quick({ weapon0: w0, weapon1: D.wk, seed: (70001 + s * 7919 + salt * 104729) >>> 0, look0: { ...YOU }, look1: { ...LOOK[kind] }, ctl0: L.you, ctl1: L.foe,
      needs: [1, 1], ab0: [], ab1: D.ab, skin: 'space' });
    if (g.over.win === 0) n++;
  }
  return n / N;
}
// a skill correction c (your side c lower, theirs c higher) that evens the battle out, found by halving
function solve(kind, lvl, w0, salt) {
  let lo = -2.5, hi = 2.5;
  if (win(kind, lvl, w0, lo, salt) < 0.5) return lo;
  if (win(kind, lvl, w0, hi, salt) > 0.5) return hi;
  for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (win(kind, lvl, w0, m, salt) > 0.5) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const out = {}, t0 = Date.now(); let salt = 1;
for (const kind of Object.keys(FL.SFOE)) {
  out[kind] = {};
  for (const w of WKS) { let c = 0; for (const L of LVLS) c += solve(kind, L, w, salt++); out[kind][w] = +(c / LVLS.length).toFixed(2); }
  console.error(kind, JSON.stringify(out[kind]), ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
console.log(JSON.stringify(out));

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const index=await readFile(new URL('index.html',root),'utf8');
const page=await readFile(new URL('ashen-sphere.html',root),'utf8');

test('Ashen Sphere is a selectable game on the title screen',()=>{
  assert.match(index,/\{id:'ashen',label:'ASHEN SPHERE',[^}]*external:'ashen-sphere\.html'\}/);
  assert.match(index,/if\(FILM\.gameMode==='ashen'\)\{ashenLaunch\(\);return\}/);
});

test('Ashen Sphere never becomes a Library MODE type',()=>{
  assert.match(index,/GAME_TYPES\.some\(t=>t\.id===type&&!t\.external\)\?type:'story'/);
});

test('Ashen Sphere is solo only',()=>{
  assert.match(index,/FILM\.gameMode==='ashen'\)\{\s*FILM\.partyMode='solo'/);
});

test('the page has its own splash screen and a way back to the Archives',()=>{
  assert.match(page,/<title>Ashen Sphere<\/title>/);
  assert.match(page,/id="splash"/);
  assert.match(page,/id="begin"/);
  assert.match(page,/id="to-archives" href="index\.html" hidden/);
  assert.match(page,/get\("from"\)==="archives"/);
});

test('the page script parses',()=>{
  const m=page.match(/<script>([\s\S]*)<\/script>/);
  assert.ok(m,'inline script present');
  assert.doesNotThrow(()=>new Function(m[1]));
});

test('the planet is a Goldberg hex sphere: 642 tiles, 12 pentagons',()=>{
  // Pull the geometry builder out of the page and run it on its own.
  const src=page.match(/const norm=[\s\S]*?const P=buildPlanet\(FREQ\)/)[0];
  const P=new Function(src.replace(/const reduced=matchMedia[^;]*;/,'')+';return P')();
  assert.equal(P.tiles.length,642);
  assert.equal(P.tiles.filter(t=>t.pent).length,12);
  for(const t of P.tiles)assert.equal(t.n.length,t.pent?5:6);
});

test('the Kestrel programme and named people are wired in',()=>{
  assert.match(page,/space:\{scoutDv:2800,rescueDv:3200/);
  assert.match(page,/function rocket\(d,ms\)/);
  assert.match(page,/function reconcile\(\)/);
  assert.match(page,/!\[5,6,7,8,9\]\.includes\(o\.v\)/);   // v5 to v8 saves still load
});

test('expeditions: the ship, the system map and Mirewater are wired in',()=>{
  assert.match(page,/exped:\{maxTanks:5,maxPods:2/);
  assert.match(page,/const mission=\(\)=>!S\.k\.scout\?"scout":!S\.k\.lantern\?"rescue":S\.world===0\?"exped":"crew"/);
  for(const f of ['launchExp','abortExp','tickExp','landAt','startAwayExp','flyHome','landHome','drawStars','awayTiles','awayMap'])
    assert.match(page,new RegExp('function '+f+'\\('),f);
  assert.match(page,/<button id="sys" aria-label="System map" hidden>/);
  assert.match(page,/\["The expedition ship is home",!S\.x\]/);   // the world can't crack with the crew away
});

test('slice 2 is wired in: garage, vehicles, caves, seabeds, artifacts, glyphs',()=>{
  assert.match(page,/veh:\{garage:\{scrap:140\},crawler:\{scrap:120\},skimmer:\{scrap:150,water:20\},bell:\{scrap:170\}/);
  for(const f of ['seaMap','caveMap','caveState','addCaveMouth','enterCave','exitCave','buildVeh','garageHTML','seaHTML','reachHome','reachAway'])
    assert.match(page,new RegExp('function '+f+'\\('),f);
  assert.match(page,/if\(T\[i\]\.b==="sea"\)\{const m=seaMap\(i,null\);MAPS\.set\(mk,m\);return m\}/);   // seabeds for sea tiles (mk: the tile, on the world being worked on)
  assert.match(page,/const m=addPlace\(addCaveMouth\(\{g,pois,entry\},i,b,null\),i,b,null\);MAPS\.set\(mk,m\);return m\}/);   // the cave mouth, then a building, are appended last
  const arts=page.match(/const ARTS=\{([\s\S]*?)\n\};/)[1];
  assert.equal([...arts.matchAll(/^\s+(\w+):\s*\{name:/gm)].length,8,'eight rare artifacts');
});

test('expedition rocket maths: the default ship reaches Mirewater with a safe margin, a Thud ship cannot',()=>{
  const base=new Function('return {'+page.match(/parts:\{core:[\s\S]*?thud:\{[^}]*\}\}/)[0]+'}')().parts;
  const extra=new Function('return {'+page.match(/parts:\{capsule:[\s\S]*?glass:\{[^}]*\}\}/)[0]+'}')().parts;
  const P=Object.assign({},base,extra),g=9.81,need=+page.match(/mire:\s*\{name:"Mirewater",dv:(\d+)/)[1];
  const fly=(engine,tanks,pods)=>{const list=['capsule','frame','antenna',...Array(pods).fill('pod'),...tanks,engine];let dry=0,fuel=0;
    for(const p of list){dry+=P[p].mass;fuel+=P[p].fuel||0}const m0=dry+fuel;return{twr:P[engine].thrust/(m0*g),dv:P[engine].isp*g*Math.log(m0/dry)}};
  const a=fly('roc',['large','large','large','large'],1);assert.ok(a.twr>1.2&&a.dv>=need*1.05,'default ship: '+Math.round(a.dv));
  const b=fly('thud',['large','large','large'],0);assert.ok(b.dv<need,'a Thud ship falls short: '+Math.round(b.dv));
  const c=fly('roc',['glass','glass','glass','glass','glass'],2);assert.ok(c.dv>a.dv+300,'mire-glass tanks go further');
});

test('rocket maths: the default scout fails, Thud with two large tanks reaches orbit',()=>{
  const cfg=page.match(/parts:\{core:[\s\S]*?thud:\{[^}]*\}\}/)[0];
  const P=new Function('return {'+cfg+'}')().parts,g=9.81;
  const fly=(engine,tanks,extra=[])=>{const list=['core','frame','antenna',...extra,...tanks,engine];let dry=0,fuel=0;
    for(const p of list){dry+=P[p].mass;fuel+=P[p].fuel||0}const m0=dry+fuel;
    return{twr:P[engine].thrust/(m0*g),dv:P[engine].isp*g*Math.log(m0/dry)}};
  const a=fly('thud',['large','large']);assert.ok(a.twr>1.2&&a.dv>=2800);
  const b=fly('thud',['large']);assert.ok(b.dv<2800);
  const c=fly('thud',['large','large','large'],['arm']);assert.ok(c.twr>1.2&&c.dv>=3200);
});

test('Planet Harvester slice 1: secret silo, inspections, Spire harvest, next world',()=>{
  assert.match(page,/harvest:\{costScale:1\.5/);
  assert.match(page,/function inspect\(\)/);
  assert.match(page,/function harvestGo\(\)/);
  assert.match(page,/function completeJump\(\)/);
  assert.match(page,/data-act="harvest-arm"/);             // two-step confirm before the world cracks
  assert.match(page,/data-act="harvest-go"/);
  assert.match(page,/function regen\(w\)/);
  assert.match(page,/if\(gap>1\)catchUp\(gap\);else\{if\(!S\.h\.crack&&SPD\)step\(gap\*SPD\);if\(!document\.hidden&&SPD\)tickActive\(gap\*SPD\)/); // inspections never run during catch-up
});

test('the silo plan has nine parts ending in the Spire coupling, rows 0 to 7',()=>{
  const m=page.match(/silo:\[([\s\S]*?)\],\s*inspections/);assert.ok(m);
  const rows=[...m[1].matchAll(/row:(-?\d+)/g)].map(x=>+x[1]);
  assert.deepEqual(rows,[-1,0,1,2,3,4,5,6,7]);
  assert.match(m[1],/key:"coupling",name:"Spire coupling",row:7/);
});

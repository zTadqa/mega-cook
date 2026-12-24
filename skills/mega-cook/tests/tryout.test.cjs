'use strict';
// From the package directory: cmd /c start /affinity 1 /wait /b node tests/tryout.test.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {source,run,stats,openingKinds,playwright}=require('../scripts/tryout.cjs');
const observe=require('../scripts/observe.cjs'),edge=require('../scripts/edge.cjs');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'mega-tryout-')),began=Date.now();
const local=name=>path.join(__dirname,name+'.html');
for(const url of ['http://localhost.example/','https://example.org','http://127.0.0.2','file://machine/x','//machine/f','http://user@localhost/','javascript:alert(1)'])
  assert.throws(()=>source(url),url);
assert.equal(source(local('good')+'#sample').url,'http://127.0.0.1/good.html#sample');
assert.equal(source('http://[::1]:8080/test').url,'http://[::1]:8080/test');
assert.deepEqual(stats([3,9,0,5]),{n:3,median:5,p95:9,longest:9});

// Isolate three opening conditions without repeating keyboard and walk tests.
async function opening(browser,fixture,width,motion){
  const ctx=await browser.newContext({viewport:{width,height:720},reducedMotion:motion,offline:true});
  try{
    const p=await ctx.newPage();
    await p.addInitScript(observe,false);
    await p.route('**/*',route=>route.fulfill({path:local(fixture)}));
    await p.goto('http://127.0.0.1/opening.html');
    await p.waitForTimeout(950);
    return await p.evaluate(()=>window.__tryout.motion());
  }finally{await ctx.close()}
}
const size='640x720';
const steps=[{id:'form',because:'Đổi trang phải thấy dòng tiếp theo',size,
  do:[{type:['#name','An']},['key','End'],['wheel',0,12],{click:'#go'},['wait',490]],
  expect:[['visible','#message'],{'not-covered':'#message'},['inside','#message','main'],['moves','#message'],['max-gap-ms',1500]]}];
const phases=['opening','typing','rest','turn'];
async function exercise(browser,name){
  const dest=path.join(dir,name);
  fs.mkdirSync(dest,{recursive:true});
  // A deliberately implausible fast reference should be required to flag a regression.
  const timing=Object.fromEntries(phases.map(p=>[p,{n:120,median:1,p95:1,longest:2}]));
  const baseline={runs:['reduce','no-preference'].map(motion=>({size,motion,timing}))};
  const r=await run(browser,source(local(name)+'#form'),dest,[size],steps,name==='bad'?baseline:null,24);
  fs.writeFileSync(path.join(dest,'tryout.json'),JSON.stringify(r,null,2));
  const row=r.runs[0];
  assert.ok(row.actions.length<=12 && row.actions.some(a=>a.startsWith('click ')));
  for(const phase of phases)assert.ok(row.timing[phase]?.n>0,phase);
  assert.ok(row.fields.length && row.fields[0].checks.unikey!==undefined && row.fields[0].checks.composing,'Vietnamese input');
  for(const item of [...r.broken,...r.look]){
    assert.ok(item.place && item.size && item.sentence && item.crop,JSON.stringify(item));
    const png=fs.readFileSync(path.join(dest,item.crop));
    assert.ok(png.readUInt32BE(16)<=440 && png.readUInt32BE(20)<=190);
  }
  return r;
}
edge(playwright().chromium,async browser=>{
  // Identical median, but one frame in ten takes 200 ms.
  const file=path.join(dir,'lag.html'),normal=stats(Array(20).fill(16));
  fs.writeFileSync(file,'<!doctype html><button>Thử</button><script>window.__tryout.stop=()=>Array(18).fill(16).concat(200,200)</script>');
  const old={runs:['reduce','no-preference'].map(motion=>({size,motion,timing:{opening:normal,rest:{...normal,n:11},turn:{...normal,p95:92}}}))};
  const lag=await run(browser,source(file),dir,[size],[],old,0);
  assert.equal(lag.runs[0].timing.opening.p95,200);
  assert.deepEqual(lag.look.filter(x=>x.kind==='slower').map(x=>x.place),['opening'],'missed a p95 jump with a steady median');
  const repeat=await run(browser,source(file),dir,[size],[],lag,0);
  assert(!repeat.look.some(x=>x.kind==='slower'),'same page called slower');
  const bad=await exercise(browser,'bad'),good=await exercise(browser,'good');
  assert.deepEqual(good.broken,[]);assert.deepEqual(good.look,[]);
  assert.ok(Object.values(good.runs[0].fields[0].checks).every(Boolean));
  assert.ok(good.runs[0].actions.includes('back'));
  assert.equal(good.runs[0].steps[0].failed.length,0);
  assert.ok(bad.runs[0].steps[0].failed.some(x=>x.op==='moves'));
  assert.ok(bad.runs[0].fields[0].checks.plain===false && bad.runs[0].fields[0].checks.clear);
  assert.ok(!bad.skipped.some(msg=>/Error|timeout|không tải/i.test(msg)),bad.skipped.join(', '));
  const broken=bad.broken.map(x=>x.kind),look=bad.look.map(x=>x.kind);
  for(const kind of ['blank','last','console','value','step'])assert.ok(broken.includes(kind),kind+': '+broken);
  for(const kind of ['cut','covered','header','focus','faded','ink','font','caret','block','hidden','slower'])
    assert.ok(look.includes(kind),kind+': '+look);
  assert.ok(bad.broken.find(x=>x.kind==='step').sentence.includes(steps[0].because));
  assert.ok(bad.runs[0].fonts.some(x=>x.letter==='ă' && x.rendered && x.actual!==x.base));
  assert.ok(good.runs[0].fonts.some(x=>x.letter==='ă' && x.base===x.actual));
  const still=await opening(browser,'bad',320,'reduce');
  const off=await opening(browser,'bad',420,'reduce'),on=await opening(browser,'bad',420,'no-preference');
  assert.deepEqual(openingKinds(still),['still']);
  assert.deepEqual(openingKinds(off,on).sort(),['outside','reduced']);
  assert.deepEqual(openingKinds(await opening(browser,'good',420,'reduce')),[]);
  console.log(JSON.stringify({pass:true,broken,look,openings:['still','outside','reduced'],seconds:(Date.now()-began)/1000}));
}).catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}));

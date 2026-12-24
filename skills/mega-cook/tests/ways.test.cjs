// node tests/ways.test.cjs : six ways to build a page, each steered and measured as what it is
'use strict';
{ // Two pages drawn with these words lost because nobody could read them at a glance (24/12).
  const w=require('../scripts/ways.cjs'),deep={way:'film',picture:true},t=require('node:assert/strict');
  t.match(w.WAYS.film.build,/upright and sharp/,'words may be bent into the drawing');t.match(w.WAYS.film.build,/One spot draws the eye/,'nothing says where to look first');
  t.match(w.round(1,deep),/upright and sharp/,'round 2 pushes the words into the picture until nobody can read them');t.match(w.round(2,deep),/flicker/,'nobody looks for colours that flicker');
}
const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path'), {spawnSync}=require('node:child_process');
const ways=require('../scripts/ways.cjs'), t=require('../scripts/tryout.cjs'), {plan,WAYS}=ways, names=Object.keys(WAYS);
const start=Date.now(), here=process.cwd(), box=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'mega-ways-')));
const JOB='.mega/new.json', put=(f,s)=>{ fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f,typeof s==='string' ? s : JSON.stringify(s)) };
const job=()=>JSON.parse(fs.readFileSync(JOB,'utf8')), notes=(...lines)=>put('.mega/IDEAS.md',lines.join('\n')+'\n');
function node(script,args,input) {
  const env={...process.env,MEGA_EFFORT:'medium'};
  delete env.CODEX_THREAD_ID;
  return spawnSync(process.execPath,[path.join(__dirname,'../scripts',script),...args],{env,input,encoding:'utf8',windowsHide:true,timeout:80000});
}
function call(code) {
  const r=node('mega.cjs',['.'],code+' // ố');
  assert.equal(r.status,0,String(r.error||r.stderr));
  return r.stdout;
}
const fresh=name=>{ const dir=path.join(box,name); fs.mkdirSync(dir); process.chdir(dir) };

function words() {
  assert.deepEqual(names,['shop','read','app','one','film','cover']);
  assert.deepEqual([plan('').way,plan('').picture],[undefined,true],'without a way it is judged as before');
  for (const [line,way] of [['way: shop','shop'],['Why\r\nway: `read`\r\n','read'],['way: Film, the scroll is the time','film'],[ways.MENU,undefined],['way: film|one|shop',undefined],['way: website',undefined],['the way: app',undefined]])
    assert.equal(plan(line).way,way,line);
  for (const n of names) {
    const p=plan('way: '+n), use=['shop','read','app'].includes(n), all=[0,1].map(i=>ways.stage(i,p)).join()+[0,1,2].map(i=>ways.round(i,p)).join()+ways.push(p);
    assert.equal(p.picture,!use); assert.equal(p.mutes('split'),use,'goods stand beside their title'); assert(!p.mutes('cream'));
    assert(['Step 8.','Step 9.','poster: NAME'].every(w=>all.includes(w)) && WAYS[n].when.length<60 && !/undefined|\$\{/.test(all),n);
    assert.equal(all.includes('film('),n==='film','only a film gets pinned scenes: '+n);
    assert.equal(all.includes('the page where'),!use,n); assert.equal(/the bar\b/.test(all),!use,'no wall poster for things that get used: '+n);
    const last=ways.round(2,p); assert.equal(/the scroll|scenes?\b/.test(ways.round(1,p)+last),n==='film','steps of a film in '+n); assert.equal(/strip\(\)/.test([0,1,2].map(i=>ways.round(i,p)).join()),n!=='cover','a still has no strip');
    const kept=plan('way: '+n+'\nlocked: the blue cover');
    assert([ways.stage(1,kept),ways.push(kept),...[0,1,2].map(i=>ways.round(i,kept))].every(s=>s.includes('the blue cover')) && !/throw|draw it again|redraw|Choose/.test(ways.stage(1,kept)+ways.round(0,kept)+ways.push(kept)),'a locked screen is torn down: '+n);
  }
  assert.equal(new Set(names.map(n=>WAYS[n].build)).size,6);
  // The look of the bar was once an order in five places. It stays one example, and is called one.
  const both=p=>[false,true].flatMap(deep=>[ways.begin(deep,p,'bar.jpg'),ways.sketch(deep,p,'bar.jpg')]);
  const orders=[...both(plan('')),ways.ONCE,...names.flatMap(n=>{ const p=plan('way: '+n); return [...both(p),ways.stage(0,p),ways.stage(1,p),ways.push(p),...[0,1,2].map(i=>ways.round(i,p))] })];
  const loud=orders.flatMap(s=>[...s.matchAll(/[^.]*(?:flat ground|hard crop|edge to edge|by hand|own colour)[^.]*\./g)].map(m=>m[0].trim()));
  assert.deepEqual([...new Set(loud)],['All six cut the name out of a flat ground by hand, one way of many.']);
  for (const n of ['',...names]) {
    const p=plan('way: '+n), all=both(p);
    assert(all.every(s=>/restrained/.test(s)),'one quiet sketch among the loud: '+n); assert(!n || all.every(s=>s.includes(WAYS[n].first) || s.includes(WAYS[n].core)),n);
    assert.equal(all.join().includes('bar.jpg'),p.picture,'goods, texts and tools are not held against wall posters: '+n);
    assert.match(ways.stage(1,{...p,seen:'bien'}),/^NEXT, step 7\. They chose the sketch bien\./);
  }
  // The page that lost a blind contest was a clever word one had to work out. Whose is it, liked at once: asked wherever a first screen is chosen.
  for (const n of names) for (const deep of [false,true]) {
    const p=plan('way: '+n), asked=[ways.sketch(deep,p,'bar.jpg'),ways.begin(deep,p,'bar.jpg'),...p.picture ? [ways.stage(0,p),ways.stage(1,p),ways.round(0,p),ways.push(p)] : []];
    for (const s of deep ? asked.slice(2) : asked) assert.match(s,/two seconds|riddle/,n+': '+s);
  }
  assert.doesNotMatch(ways.stage(1,plan('way: film')),/small things may stand on it \(who/,'the brand is made a small mark in a corner');
  // A person who gives the scale is an idea. Only the empty view behind a title is the usual page.
  assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname,'..','scripts','stops.cjs'),'utf8'),/a small figure/,'a small figure that gives the scale is forbidden');
  // A cover has one shape, its own. A sketch cut to a screen shows something else.
  for (const n of names) for (const p of [plan('way: '+n),plan('way: '+n+'\nlocked: the blue one')]) for (const s of [...both(p),ways.stage(0,p),ways.stage(1,p)])
    if (/sizes:/.test(s)) assert.equal(/1440x900|420x900/.test(s),n!=='cover',n+': '+s);
  assert(ways.LOT.every(row=>row.length>=16 && new Set(row).size===row.length));
}
function look() {
  fresh('look');
  assert(node('look.cjs',['.','work','new']).stdout.includes(ways.MENU));
  put(JOB,{pushed:0,rounds:3,stage:2}); notes('way: shop',...Array(8).fill('5% | a counter'));
  const open=node('look.cjs',['.','new']).stdout;
  assert.match(open,/A PAGE IS OPEN[^]*NEXT, step 7\.[^]*The goods are the picture/); assert.doesNotMatch(open,/pinned scenes|the bar/);
  notes('way: app','locked: the board with its three columns');
  for (const [rounds,says] of [[1,/^Build first/m],[3,/NEXT: await looks\([^]*approved first screen alone/]]) {
    put(JOB,{pushed:0,rounds,stage:0});
    const kept=node('look.cjs',['.','new']).stdout;
    assert.match(kept,says); assert.doesNotMatch(kept,/Eight ideas|strangest/,'a locked concept is asked for new ideas');
  }
}
function film() {
  fresh('film');
  put('index.html','their page');
  const no=node('mega.cjs',['.'],'film("a b c d") // ố');
  assert.equal(no.status,2); assert.match(no.stderr,/index\.html is there already and stays[^]*phim\.html/);
  assert.match(call('return film("a b c d","xuong/phim.html")'),/await strip\(\{"page":"xuong\/phim\.html"\}\)/);
  assert(['phim.html','film.css','film.js'].every(f=>fs.existsSync('xuong/'+f)) && fs.readFileSync('index.html','utf8')==='their page');
}
// What strip() found and nobody repaired stays in the way, and after three tries in the closing message.
function closing() {
  fresh('end');
  const report={runs:[],outside:[],skipped:[],check:[],unsure:0,broken:[],look:[],tells:[]}, open=['420x900 only slides past on #2'];
  const at=more=>{ put(JOB,{pushed:3,rounds:3,ok:'ừ',posters:['1440x900','420x900'].map(size=>({name:'a',size,file:'p.png'})),...more}); return t.brief(report) };
  put('p.png','x'); notes('way: film','poster: a',...Array(8).fill('5% | a counter'));
  const held=at({open,strips:1});
  assert.equal(held.state,'review'); assert(!held.tell && held.need.length===1); assert.match(held.need[0],/^screens: .*only slides past on #2/);
  const told=at({open,strips:3});
  assert.equal(told.state,'complete'); assert(told.tell.includes(open[0]) && told.open);
  const clean=at({open:[],strips:1}); assert.equal(clean.state,'complete'); assert(!clean.open);
  notes('way: film','poster: a','locked: the blue cover');
  const kept=at({}); assert.deepEqual([kept.state,kept.plain],['complete',[]],'an approved concept is asked for eight ideas');
  const tells=[{kind:'split',sentence:'Beside'},{kind:'cream',sentence:'Cream'}], plain=(way,rounds)=>{ notes('way: '+way,...Array(8).fill('5% | a')); put(JOB,{pushed:0,rounds}); return t.brief({...report,tells}).plain };
  assert.deepEqual([plain('film',3),plain('film',1),plain('shop',3)],[['Beside','Cream'],['Cream'],['Cream']]);
}
const page=(css,body)=>'<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;font:12px/1.2 Cambria;background:#fff}section,article{height:100vh;overflow:hidden;padding:20px}'+css+'</style>'+body;
const many=n=>'chữ '.repeat(n), half='<div style="position:absolute;left:0;top:0;width:55vw;height:100vh;background:#024"></div>';
function sketches() {
  fresh('sketch');
  const small='<!doctype html><body style="margin:0"><button style="margin:9px;width:60px;height:20px;background:#024">Mua</button>', looks=(sizes='420x900')=>call('return looks({a:'+JSON.stringify(small)+'},{sizes:"'+sizes+'"})');
  put(JOB,{pushed:0,rounds:3,stage:0});
  assert.match(looks(),/way: shop\|read\|app/); assert.equal(job().stage,0,'no step before the way is chosen');
  notes('way: shop');
  const first=looks();
  assert.match(first,/NEXT, step 6\.[^]*the choosing/); assert.doesNotMatch(first,/the bar|small things|have none/); assert.equal(job().stage,1);
  notes('way: film','locked: the counter'); put(JOB,{pushed:0,rounds:3,stage:0});
  const kept=looks('1440x900'); assert.match(kept,/NEXT, step 7\. Locked: the counter\./); assert.equal(job().stage,2);
}
function screens() {
  fresh('strip');
  const strip=(...lines)=>{ notes(...lines); return call('return strip()') };
  // One passage they came to read, alone and quiet, may be long. The same words elsewhere are too many.
  const beside='<article style="position:relative;padding-left:60vw">'+half+many(100)+'</article>';
  put('index.html',page('','<section>Bến</section><article>'+many(100)+'</article><section>'+many(100)+'</section>'+beside+'<section>'+many(30)+'<article style="height:auto">'+many(100)+'</article></section><section>Hết</section>'));
  put('wall.png','x'); put(JOB,{pushed:0,rounds:3,stage:2,posters:[{name:'wall',size:'1440x900',file:'wall.png',share:1,edges:0},{name:'wal',size:'420x900',file:'wall.png',share:1,edges:0}]});
  fs.writeFileSync('wall.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64'));
  const long=strip('way: film','poster: wall');
  assert.equal(long.match(/Words 1 \(100\) 100 100 130 1\./g)?.length,2,long);
  assert.match(long,/over 60 words on #3 \(100\), #4 \(100\), #5 \(130\)/); assert.match(long,/only slides past on #3, #4, is frozen on #1, #2, #5/);
  assert.match(long,/420x900 has no measured poster named wall/); assert.doesNotMatch(long,/1440x900 has no/);
  assert.equal(job().open.length,3);
  // The missing size is measured later on, without going through the steps again.
  const later=call('return looks({wall:"<!doctype html><body>Bến",other:"<!doctype html><body><h1>Khác</h1>"},{sizes:"420x900"})');
  assert.doesNotMatch(later,/NEXT/); assert.deepEqual([job().stage,job().posters.length],[2,3]);
  // Time alone moves it: that is no answer to the scroll. Then a page that answers.
  const grid='<canvas width=8 height=5 style="position:fixed;inset:0;width:100vw;height:100vh;image-rendering:pixelated"></canvas><div style="height:400vh"></div>';
  put('index.html',page('',grid+'<script>const g=document.querySelector("canvas").getContext("2d");(function f(){for(let i=0;i<40;i++){g.fillStyle=Math.random()<.5?"#000":"#fff";g.fillRect(i%8,i>>3,1,1)}requestAnimationFrame(f)})()</script>'));
  const restless=strip('way: film','poster: wall');
  assert.match(restless,/changes the drawing on 0 of 3\./); assert.match(restless,/moves by itself on #1, #2, #3, whatever the scroll does/); assert.doesNotMatch(restless,/no measured poster/);
  put('index.html',page('',grid+'<script>const g=document.querySelector("canvas").getContext("2d");onscroll=()=>{g.clearRect(0,0,8,5);g.fillRect(0,0,scrollY/innerHeight*2.6,5)};onscroll()</script>'));
  const good=strip('way: film','poster: wall');
  assert.equal(good.match(/changes the drawing on 2 of 2, enough/g)?.length,2,good); assert.doesNotMatch(good,/NEXT: fix/); assert.deepEqual(job().open,[]);
  // On #1 the drawing goes in steps that a transition plays, on #3 it follows softly and arrives late: both are answers, #2 and #4 stand still.
  put('index.html',page('i{position:fixed;top:10vh;height:80vh;width:30vw;background:#024}.step{transition:left .6s}','<i></i><i class="step"></i><div style="height:500vh"></div><script>const [soft,step]=document.querySelectorAll("i"),want=()=>scrollY/innerHeight;let v=0;(function f(){v+=(want()-v)*.09;soft.style.left=Math.abs(want()-2.3)<.5?(v-1.3)*60+"vw":"200vw";requestAnimationFrame(f)})();onscroll=()=>step.style.left=want()<.9?Math.floor(want()/.3+.01)%3*30+"vw":"200vw";onscroll()</script>'));
  const late=strip('way: film','poster: wall');
  assert.equal(late.match(/changes the drawing on 2 of 4\./g)?.length,2,late);
  // A plain page is no film because a bar stays at its top, nor because its pictures fade away as they leave.
  put('index.html',page('header{position:fixed;inset:0 0 auto;height:72px;background:#111;z-index:2}b{position:absolute;inset:10vh 10vw;opacity:0;background:#024;transition:all .6s}section{position:relative}.in b{opacity:1}','<header></header>'+'<section><b></b></section>'.repeat(4)+'<script>const o=new IntersectionObserver(l=>l.forEach(e=>e.target.classList.toggle("in",e.intersectionRatio>.8)),{threshold:[0,.8]});document.querySelectorAll("section").forEach(s=>o.observe(s))</script>'));
  assert.match(strip('way: film','poster: wall'),/1440x900 only slides past on #1, #2, #3 \| 420x900 only slides past on #1, #2, #3/);
  // Asked for what they are: a screen that must not scroll, a text that may be long.
  put('index.html',page('','<section>'+many(300)+'</section><section>Hết</section>'));
  const one=strip('way: one','poster: wall');
  assert.match(one,/420x900 is 2\.0 screens tall/); assert.doesNotMatch(one,/[Ss]croll changes|slides past/);
  put('index.html',page('','<section>Bến</section>')); put(JOB,{...job(),strips:0}); // after three tries it no longer asks for another
  assert.match(strip('way: film','poster: wall'),/420x900 is 1\.0 screens tall[^]*way: one[^]*NEXT: fix/,'a film nobody can scroll');
  assert.doesNotMatch(strip('way: one','poster: wall'),/NEXT: fix/); assert.deepEqual(job().open,[]);
  put('index.html',page('','<section>'+many(300)+'</section><section>Hết</section>'));
  const text=strip('way: read','poster: wall');
  assert.match(text,/Words 300 1\./); assert.doesNotMatch(text,/over 60|slides past|NEXT: fix/);
}
(async()=>{
  try {
    words(); look(); film(); closing();
    if (!process.argv.includes('--quick')) { sketches(); screens() }
    console.log('ways ok in '+(Date.now()-start)/1000+'s');
  } finally { process.chdir(here); fs.rmSync(box,{recursive:true,force:true,maxRetries:5}) }
})().catch(e=>{console.error(e);process.exitCode=1});

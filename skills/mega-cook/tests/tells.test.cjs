'use strict';
// node tests/tells.test.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const edge=require('../scripts/edge.cjs'),t=require('../scripts/tryout.cjs'),tells=require('../scripts/tells.cjs');
const began=Date.now(),viewport={width:1440,height:900},here=process.cwd();
const real=t.source(path.resolve(__dirname,'plain/index.html'));
const expected=['eyebrow','dots','numbers','cards','fade-up','cream','glow','purple','gradient text','emoji','glass',
  'arrows','pair','rhythm','accent word','scroll hint','counter','backdrop','echo','tame','pills'];
const head=`<!doctype html><html lang=vi><meta charset=utf-8><style>
*{box-sizing:border-box}body{margin:0;font:16px Arial}h1{font:64px Georgia,serif}
button{font:16px Arial;padding:0 26px;height:48px}small{font:14px Arial;letter-spacing:.06em;text-transform:uppercase}
section{padding:30px 10%}h2{margin:10px 0}aside{display:flex;gap:12px}
article{width:240px;height:120px;border:1px solid #ac6733;border-radius:12px;padding:14px}
.fog{background:#ffffff80;backdrop-filter:blur(10px)}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:no-preference){.enter{animation:rise .08s}}
@media(prefers-reduced-motion:reduce){.enter{animation:none!important}}
</style>`;
const template=head+`<style>
body{background:#f7eedb;color:#482a12}header{height:100vh;display:grid;place-content:center;text-align:center;
 color:white;background:radial-gradient(ellipse at top,#fe952980,transparent 65%),#111018}
button{border:0;background:#b55532;color:white;border-radius:30px}main div>button{border-radius:0}
h1{background:linear-gradient(90deg,#8736eb,#1864ff);background-clip:text;color:transparent}
</style><header><h1>Mùa <em>gốm</em> mới</h1><p>Đất đỏ qua lửa thành hình.</p>
<div><button>Xem bộ sưu tập →</button> <button>Gặp nghệ nhân ↗</button></div></header>
<main>${['Đất','Lửa','Men','Nước'].map((v,i)=>`<section class=enter><small>${v} miền Trung</small>
<h2>Giữ nghề làm gốm</h2><p>Hội An ${i%2?'·':'/'} Tháng tư</p><div><b>0${i+1}</b><h3>${v} trong xưởng</h3></div></section>`).join('')}
${['Bình','Chén'].map(v=>`<aside>${['Lam','Trắng','Nâu'].map(c=>`<article class=fog>${v} ${c}</article>`).join('')}</aside>`).join('')}
<span>🏺</span><div>Cuộn xuống</div><button>Đặt lịch →</button>
<div><button>Trước</button><span>01 / 06</span><button>Tiếp</button></div></main>`;
const close=head+`<style>
body{background:#f8eedc;color:#282420}h1{font-family:Arial,sans-serif;background:linear-gradient(blue,green)}
button{border-radius:40px}.swatch{background:linear-gradient(90deg,#8034ea,blue);width:80px;height:40px}
@keyframes drift{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}
li{animation:drift 2s}article:nth-child(2){width:190px}article:last-child{border-radius:5px}
</style><main><small>Sổ xưởng</small><h1>Quản lý <span>đơn hàng</span></h1>
<p>Đã giao · Hôm nay</p><div>Tháng ba / Tháng tư</div><div>01 / 06</div>
<form><label>Tìm <input></label><button>Xuất tệp →</button><button>Thêm mới ↗</button></form>
<table><tr><th>Đơn</th><th>Trạng thái</th></tr><tr><td>02</td><td>Đã giao</td></tr></table>
<aside><article class="fog enter">Nâu</article><article class="fog enter">Lam</article><article class=enter>Đen</article></aside>
<ol>${['Đất','Men','Lửa','Tro'].map((v,i)=>`<li><b>0${i+1}</b><h3>Chương ${i+1}. ${v}</h3></li>`).join('')}</ol>
<section><h2>Kho</h2><p>Gốm 🏺</p></section><section><h2>Kho</h2><p>Cách cuộn xuống dòng</p></section>
<section><h2>Xưởng</h2><p>Hà Nội</p></section><section style="padding:60px"><h2>Chợ</h2><p>Huế</p></section>
<div class=swatch></div><div hidden>${'<button>Ẩn →</button><p class=enter>Thêm · Dòng</p>'.repeat(6)}<p>Cuộn xuống</p></div></main>`;
const bold=head+`<style>body{min-height:100vh;background:linear-gradient(#ffed00,#ff8a33)}canvas{position:absolute;inset:0;width:100%;height:100%;z-index:-1}h1{margin:0}</style>
<canvas width=1440 height=900></canvas><h1>Sông cắt ngang phố</h1><p>Chạm vào dòng nước để đổi hướng.</p>
<script>const ctx=document.querySelector('canvas').getContext('2d');ctx.fillStyle='#0bb3ba';ctx.rotate(-.4);ctx.fillRect(-500,390,2100,480)</script>`;
const warning='No ideas on file: steps 2 to 4 of look were skipped, write .mega/IDEAS.md and sketch before building further.';
function check(rows){
  for(const {kind,count,sentence} of rows){
    assert(Number.isInteger(count) && count>0 && sentence.includes(String(count)),kind);
    assert(sentence.length<=110 && /^[^"]*"[^"]+"[^"]*$/.test(sentence),sentence);
  }
  return rows.map(x=>x.kind).filter(k=>!t.poster.includes(k)); // only the deep way asks for drawn letters, tested on its own
}
async function pages(browser){
  const p=await browser.newPage({viewport,offline:true,reducedMotion:'no-preference'});
  const read=()=>p.evaluate(tells);
  for(const motion of ['no-preference','reduce']){
    await p.emulateMedia({reducedMotion:motion});
    await p.setContent(template);
    await p.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
    const found=await read();
    assert.deepEqual(check(found).sort(),[...expected].sort(),motion+' '+JSON.stringify(found));
    assert.deepEqual(check(found).slice(0,4),['rhythm','cards','eyebrow','fade-up']);
    assert.match(found.find(x=>x.kind==='numbers').sentence,/keep only if the order matters/);
    for(const [kind,count] of Object.entries({cards:6,eyebrow:4,'fade-up':4,rhythm:4,arrows:3,pills:3,dots:4,echo:4}))
      assert.equal(found.find(x=>x.kind===kind).count,count,kind);
    await p.setContent(close);assert.deepEqual(check(await read()),[],motion);
    await p.setContent(bold);assert.deepEqual(check(await read()),[]);
    const four='<div class="piece ready">Đất</div>'.repeat(4);
    await p.setContent(head+`<style>.piece{opacity:0;transform:translateY(16px);transition:opacity .4s,transform .4s}
      .ready{opacity:1;transform:none}@media(prefers-reduced-motion:reduce){.piece{transition:none}}</style>`+four);
    assert.deepEqual(check(await read()),['fade-up']);
    await p.setContent(head+`<style>body{background:#111;color:white}div{box-shadow:0 0 0 3px gold;animation:side 1s}
      @keyframes side{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateX(50px)}}
      @media(max-width:500px){.piece{animation:rise 1s}}</style>`+four);
    assert.deepEqual(check(await read()),[]);
    await p.setContent(head+`<style>@keyframes up{from{opacity:0;transform:translateY(100px)}}
      @media(prefers-reduced-motion:no-preference){.piece{animation:up .01s}}</style>`+four);
    await p.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished)));
    assert.deepEqual(check(await read()),['fade-up']);
  }
  await p.setContent(head+'<div>Nắng</div>'.repeat(4));
  await p.evaluate(()=>document.querySelectorAll('div').forEach(e=>e.animate([
    {opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],5000)));
  assert.deepEqual(check(await read()),['fade-up']);
  await p.emulateMedia({reducedMotion:'no-preference'});
  const stock=async html=>{await p.setContent(head+html);return (await read()).some(x=>x.kind==='stock')};
  assert(await stock('<h1>Bến Không Tên</h1>'),'letters every other page has');
  assert(!await stock('<h1 style="position:absolute;width:1px;height:1px;overflow:hidden">Bến Không Tên</h1><svg width=900 height=300><path d="M0 0h900v300z"/></svg>'),'a drawn name with its real words kept for screen readers');
  await p.route('**/*',r=>t.routeLocal(r,real,()=>{},()=>{},new Set()));
  await p.goto(real.url);
  const astra=await read(),kinds=check(astra);
  assert(kinds.length>=5,kinds.join(', '));
  assert.equal(astra.find(x=>x.kind==='pills')?.count,4);
  assert.equal(astra.find(x=>x.kind==='glow')?.count,1);
  console.log('Astra',kinds.join(', '));
  await p.context().close();
}
async function output(browser){
  fs.writeFileSync('index.html',template);
  const src=t.source('index.html'),sizes=['420x760','1440x900','800x600'];
  const r=await t.run(browser,src,'.',sizes,[],null,0,true);
  assert.deepEqual(check(r.tells).sort(),[...expected].sort(),'widest viewport, once');
  const flag='.mega/new.json',yes='"ok":"làm đi"',state=()=>fs.existsSync(flag)&&fs.readFileSync(flag,'utf8').trim();
  fs.mkdirSync('.mega');fs.writeFileSync(flag,'{"pushed":0,"rounds":1}');const quick=t.brief(r);
  assert(!quick.push && !quick.tell && state()==='{"pushed":0,"rounds":1}');
  assert.deepEqual(quick.plain,[warning,...r.tells.filter(x=>!t.poster.includes(x.kind)).slice(0,4).map(x=>x.sentence)]);
  const ideas=n=>fs.writeFileSync('.mega/IDEAS.md','Khác biệt 25%\n 5% thụt dòng\n'+Array.from({length:n},(_,i)=>i+'% | Bến sông').join('\r\n'));
  ideas(5);assert.equal(t.brief(r).plain[0],warning);
  const full={...r,quick:false,lost:[]},broken=t.brief({...full,broken:[{kind:'blank'}]});
  assert(!broken.tell && !broken.push && state()==='{"pushed":0,"rounds":1}');
  const old=await t.run(browser,src,'.',sizes,[],null,0,true,'.');
  const fix=t.brief({...old,quick:false,lost:[]});
  assert(fix.tell && !('plain' in fix) && !fix.push && state()==='{"pushed":0,"rounds":1}');
  const first=t.brief(full);
  assert(!first.tell && fs.existsSync(flag));
  assert.match(first.push,/finish the sentence.*redraw the first screen.*in full once more/);
  assert.equal(first.plain[0],warning);
  assert(JSON.stringify({plain:first.plain,push:first.push}).length<=900);
  ideas(6);
  assert(!t.brief(full).tell && state(),'chưa ai đồng ý thì chưa xong');
  fs.writeFileSync(flag,'{"pushed":1,"rounds":1,'+yes+'}');
  const next=t.brief(full);
  assert(next.tell && !next.push && !state(),'the job stays open after its closing message');
  // Extra-high effort: three rounds, one demand at a time, and a name in ready-made letters is a mark there only.
  assert(!next.plain.some(x=>x.includes('ready-made')) && r.tells.some(x=>x.kind==='stock'));
  fs.writeFileSync('p.png','x');fs.appendFileSync('.mega/IDEAS.md','\nposter: a');
  fs.writeFileSync(flag,'{"pushed":0,"rounds":3,'+yes+',"posters":[{"name":"a","size":"1440x900","file":"p.png"},{"name":"a","size":"420x900","file":"p.png"}]}');
  {const b=t.brief(full);assert(b.plain.some(x=>x.includes('ready-made typeface')) && /^Round 1 of 3/.test(b.push))}
  assert.match(t.brief(full).push,/^Round 1 once more/);
  for(const n of [2,3])assert.match(t.brief(full).push,RegExp('^Round '+n+' of 3'));
  // A picture for the desktop alone is half a poster.
  const three=JSON.parse(state());fs.writeFileSync(flag,JSON.stringify({...three,posters:three.posters.slice(0,1)}));
  assert(!t.brief(full).tell && state(),'no poster for the phone');fs.writeFileSync(flag,JSON.stringify(three));
  const end=t.brief(full);assert(end.tell && !end.push && !state());
  assert.deepEqual(next.plain,r.tells.filter(x=>!t.poster.includes(x.kind)).slice(0,5).map(x=>x.sentence));
}
(async()=>{
  const dir=fs.mkdtempSync(path.join(__dirname,'.tells-'));
  try{
    process.chdir(dir);
    await edge(t.playwright().chromium,async browser=>{await pages(browser);await output(browser)});
    console.log(expected.length+' marks, clean near misses and canvas, output OK in '+(Date.now()-began)/1000+'s');
  }finally{process.chdir(here);fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})}
})().catch(e=>{console.error(e);process.exitCode=1});

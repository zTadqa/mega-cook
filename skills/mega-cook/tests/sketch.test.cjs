// The tools keep to the two stops: nothing drawn before the yes to the words, one screen before the yes to the sketch. One Edge: node tests/sketch.test.cjs
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const S=path.join(__dirname,'../scripts'),top=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'mega-sketch-')));
const env={...process.env};for(const k of ['CODEX_THREAD_ID','CLAUDE_CODE_SESSION_ID','CLAUDE_CODE_HOST_SESSION_ID'])delete env[k]; // whose chat runs this must not matter
// // Edge does not start in a made-up home, so only look.cjs gets one, for the notebook of wishes
const node=(script,args,input)=>spawnSync(process.execPath,[path.join(S,script),...args],{encoding:'utf8',env:script==='look.cjs'?{...env,HOME:top,USERPROFILE:top}:env,input,timeout:80000,windowsHide:true});
const good=r=>{assert.equal(r.status,0,String(r.error||r.stderr||r.stdout));return r.stdout},bad=(r,re)=>{assert.equal(r.status,2,r.stdout);assert.match(r.stderr,re)};
const page=(x,more='')=>'<!doctype html><body style="margin:0;background:#024"><div style="position:absolute;left:0;top:0;width:'+x+'vw;height:100vh;background:#fa0"></div>'+more;
const draw=(...x)=>'return looks('+JSON.stringify(Object.fromEntries(x.map((w,i)=>['abc'[i],page(w)])))+',{sizes:"900x500,420x500"}) // ố';
const list=['tame: a','words: b','mark: c','use: d','way: one','end: e',...['cái lu nhìn từ miệng xuống','một tờ lịch xé dần','con đò sang sông','bàn cân hai đĩa','cuộn chỉ kéo ngang','ngăn kéo thuốc bắc','bóng đèn trước nhà','trang có ảnh và nút'].map((t,i)=>i+2+'% | '+t+' | x | y')];
function project(name,effort){
  const dir=path.join(top,name);fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'GHI-CHU.md'),'Nước mắm Bà Tư');env.MEGA_EFFORT=effort;
  const at=f=>path.join(dir,f);
  return {look:(...a)=>node('look.cjs',[dir,...a]),run:code=>node('mega.cjs',[dir],code),state:()=>JSON.parse(fs.readFileSync(at('.mega/new.json'),'utf8')),note:s=>fs.appendFileSync(at('.mega/IDEAS.md'),'\n'+s+'\n'),has:f=>fs.existsSync(at(f)),
    pages:()=>fs.readdirSync(dir,{recursive:true}).filter(f=>/\.html?$/.test(f)),drawn:()=>fs.readdirSync(at('.mega')).filter(f=>f.startsWith('looks-')).length};
}
try{
  const p=project('một','medium'),before=[/words/,/yes/];
  good(p.look('work','new'));
  for(const code of [draw(80),'write("index.html","<h1>Bà Tư</h1>") // ố','return film("a b c d") // ố'])bad(p.run(code),before[0]);
  assert.equal(p.pages().length+p.drawn(),0,'nothing is drawn before the first yes');
  good(p.look('--pitch',...list));bad(p.run(draw(80)),before[1]);assert.equal(p.drawn(),0);
  good(p.look('--ok','được đó'));
  bad(p.run('write("index.html","<h1>Bà Tư</h1>") // ố'),/sketch/);bad(p.run('return film("a b c d") // ố'),/sketch/);
  let out=good(p.run(draw(80,30)));
  assert.match(out,/NEXT, show them/);assert.match(out,/--ok/);assert.match(out,/--no/);assert.doesNotMatch(out,/NEXT, step|Step 8/);
  let seen=p.state().posters;assert.deepEqual(seen.map(s=>[s.name,s.size]),[['a','900x500'],['b','900x500'],['a','420x500'],['b','420x500']]);
  assert(seen.every(s=>p.has(s.file) && out.includes(s.file)),'the pictures to show are named');assert.equal(p.pages().length,0,'a sketch is a picture, no page');
  p.note('poster: a');good(p.look('--no','tối quá'));assert.equal(p.state().posters.length,0);
  out=good(p.run(draw(60)));assert.match(out,/NEXT, show them/);assert.equal(p.state().posters.length,2);
  good(p.look('--ok','được, làm đi'));
  good(p.run('write("index.html","<!doctype html><meta charset=utf-8><h1>Bà Tư</h1>");return "xong" // ố'));assert.deepEqual(p.pages(),['index.html']);
  // Extra-high effort: the same idea, made better twice, and only then shown.
  const d=project('hai','xhigh');
  good(d.look('work','new'));good(d.look('--pitch',...list));good(d.look('--ok','ừ'));
  out=good(d.run(draw(80,60)));assert.match(out,/NEXT, step 6\./);assert.match(out,/of the idea they chose/);assert.doesNotMatch(out,/show them/);
  out=good(d.run(draw(90,60)));assert.match(out,/NEXT, show them/);assert.doesNotMatch(out,/Step 8|Step 9/);
  d.note('poster: a');assert.match(good(d.look('--ok','đẹp, làm đi')),/Step 8\.[^]*Step 9\./);
  // Waived: every step comes as before, one after the other, without a question in between.
  const w=project('ba','xhigh');
  good(w.look('work','new'));good(w.look('--ok','làm luôn đi'));
  assert.match(good(w.run(draw(80,60))),/way: shop\|read\|app/,'nobody has said yet how it is built');w.note('way: film');
  assert.match(good(w.run(draw(80,60))),/NEXT, step 6\.[^]*other lines of IDEAS\.md/);assert.match(good(w.run(draw(90,60))),/NEXT, step 7\.[^]*Step 9\./);
  // A fix elsewhere in the project is not held up by a page that waits.
  const f=project('bốn','medium');fs.writeFileSync(path.join(top,'bốn/index.html'),'<h1>Cũ</h1>');good(f.look('work','new'));
  bad(f.run('edit("index.html","Cũ","Mới") // ố'),/words/);
  good(f.look('work'));good(f.run('edit("index.html","Cũ","Mới");write("them.html","<p>x");return "xong" // ố'));
  console.log('sketch ok');
}finally{fs.rmSync(top,{recursive:true,force:true,maxRetries:5})}

// node tests/cut.test.cjs [FOLDER]  •  kills mega.cjs after every single write, goes on, compares. No browser. FOLDER: also there (OneDrive)
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path'), {spawn}=require('node:child_process');
const script=require.resolve('../scripts/mega.cjs'), start=Date.now();
const env={...process.env,CLAUDE_CODE_SESSION_ID:'s-1',CLAUDE_CODE_HOST_SESSION_ID:'chat-1',CLAUDE_PID:''}, other={...env,CLAUDE_CODE_HOST_SESSION_ID:'chat-2'};
// Counts everything that changes the disk. At number CUT the process kills itself, right after it, or with HALF in the middle of writing a file.
const hook=`const fs=require('fs');let n=0,ops='';const cut=+process.env.CUT,half=process.env.HALF;
for(const k of ['writeFileSync','renameSync','rmSync','mkdirSync']){const real=fs[k];fs[k]=function(...a){
  if(k==='rmSync'&&a[0]==='retry.txt'&&!fs.readFileSync(a[0],'utf8').includes('user')){fs.writeFileSync(a[0],'user');throw Object.assign(Error(),{code:'EBUSY'})}
  const mine=!/broom/.test(String(a[0]))&&++n;if(mine)ops+=k[0];
  if(mine===cut&&half&&k==='writeFileSync'){real.call(fs,a[0],String(a[1]).slice(0,String(a[1]).length>>1));process.kill(process.pid,'SIGKILL')}
  const r=real.apply(fs,a);if(mine===cut)process.kill(process.pid,'SIGKILL');
  if(process.env.LATE&&k==='writeFileSync'&&String(a[0]).endsWith('.part')&&a[1]==='bê 1')real(process.env.LATE,'của user');
  return r}}
process.on('exit',()=>{if(process.env.COUNT)real(process.env.COUNT,ops)});const real=fs.writeFileSync;
const see=fs.readFileSync;let saved=!process.env.RACE;fs.readFileSync=function(f,...a){const r=see.call(fs,f,...a);if(!saved&&String(f).endsWith(process.env.RACE)){saved=1;fs.appendFileSync(f,' của user')}return r}`; // RACE: the user saves this file right after its first reading
const run=(root,code,args=[],more={})=>new Promise(done=>{
  const p=spawn(process.execPath,[...(more.CUT || more.COUNT || more.RACE || more.LATE ? ['-r',path.join(more.box,'hook.cjs')] : []),script,root,...args],{env:{...env,...more,box:undefined},windowsHide:true});
  let out='',err=''; p.stdout.on('data',d=>out+=d); p.stderr.on('data',d=>err+=d);
  p.on('close',(status,signal)=>done({status,signal,out,err})); p.stdin.on('error',()=>{}); p.stdin.end(code);
});
const step=id=>'step({id:"'+id+'",because:"thử",do:[],expect:["visible nav"]});';
const START={'gốc/a.txt':'một\r\nhai\r\n','b.txt':'bê cũ','c.txt':'xê cũ'};
const first='edit("b.txt","bê cũ","bê 1");'+step('s1');
const main='edit("gốc/a.txt","hai","HAI");edit("b.txt","bê","BÊ");write("mới/d.txt","đê");'+step('s2')+'return "xong"';
const END={'gốc/a.txt':'một\r\nHAI\r\n','b.txt':'BÊ 1','c.txt':'xê cũ','mới/d.txt':'đê'};
function lay(root) { for (const [f,s] of Object.entries(START)) { fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true}); fs.writeFileSync(path.join(root,f),s) } }
function state(root) {
  const out={};
  for (const f of fs.readdirSync(root,{recursive:true})) { const p=path.join(root,f); if (!/^\.mega/.test(f) && fs.statSync(p).isFile()) out[f.replaceAll('\\','/').normalize()]=fs.readFileSync(p,'utf8') }
  return out;
}
const json=(root,f)=>JSON.parse(fs.readFileSync(path.join(root,'.mega',f),'utf8'));
const clean=root=>assert.deepEqual(fs.readdirSync(path.join(root,'.mega')).filter(f=>/part$|journal|writing/.test(f)),[],'left lying about');

// One kill at write number n, then the same chat goes on.
async function cut(box,n,half,fresh) {
  const root=path.join(box,(fresh ? 'moi' : 'tiep')+n+(half ? 'h' : '')); fs.mkdirSync(root); lay(root);
  await run(root,first,['--new']);
  const args=fresh ? ['--new'] : [], where=root.split(/[\\/]/).at(-1);
  const dead=await run(root,main,args,{CUT:n,HALF:half ? '1' : '',box});
  if (dead.out) return void fs.rmSync(root,{recursive:true,force:true}); // only its goodbye was cut off
  // Whatever moment it was: every file is the old one or the new one, whole.
  for (const [f,s] of Object.entries(state(root))) assert([END[f],f==='b.txt' ? 'bê 1' : START[f]].includes(s),where+' '+f+' is torn: '+s);
  // The user saves one of the files in between, every third time.
  const user=n%3===0; if (user) fs.appendFileSync(path.join(root,'b.txt'),' của user');
  const again=await run(root,main,args);
  const told=where+' '+again.err;
  if (/had written nothing/.test(again.err) || !/cut off/.test(again.err)) {
    assert.equal(again.status,0,told); // nothing had happened, so the same program simply works
  } else { assert.equal(again.status,2,told); assert.match(again.err,/Do not|do not run it again/,told) }
  const now=state(root);
  if (user) assert(now['b.txt'].endsWith(' của user'),where+' overwrote the user: '+now['b.txt']);
  assert.deepEqual({...now,'b.txt':0},{...END,'b.txt':0},told); if (!user) assert.equal(now['b.txt'],END['b.txt'],told);
  assert.deepEqual(json(root,'tryout.json').map(s=>s.id),['s1','s2'],told);
  assert.deepEqual(json(root,'asked.json'),fresh ? ['s2'] : ['s1','s2'],told);
  clean(root);
  if (fresh) assert(fs.readdirSync(path.join(root,'.mega')).some(d=>d.startsWith('before-') && fs.readFileSync(path.join(root,'.mega',d,'b.txt'),'utf8')==='bê cũ'),where+' lost the originals of the job before');
  // And everything can still go back, but for what the user wrote.
  const undo=await run(root,'undo() // ố'), back=state(root), want={...START,'b.txt':fresh ? 'bê 1' : 'bê cũ'};
  if (user && back['b.txt']!==want['b.txt']) {
    assert(back['b.txt'].endsWith(' của user'),where); delete back['b.txt']; delete want['b.txt'];
    const copy=path.join(root,'.mega/before/b.txt'); // started over after their change: then the original holds it already
    if (fs.existsSync(copy) && !fs.readFileSync(copy,'utf8').endsWith(' của user')) { assert.equal(undo.status,1,where); assert.match(undo.err,/Not put back[^]*b\.txt/,where) }
  }
  assert.deepEqual(back,want,where+' undo '+undo.err);
  fs.rmSync(root,{recursive:true,force:true,maxRetries:10,retryDelay:200});
}
async function kills(box) {
  fs.writeFileSync(path.join(box,'hook.cjs'),hook);
  const late=path.join(box,'muộn'); lay(late);
  await run(late,'write("retry.txt","ours")',['--new']);
  await run(late,'undo()',[],{LATE:'b.txt',box});
  assert.equal(state(late)['retry.txt'],'user','undo deleted a new save on retry');
  const saved=await run(late,'write("a.txt","a");'+first+'write("d.txt","d")',['--new'],{LATE:'b.txt',box});
  assert.equal(state(late)['b.txt'],'của user','overwrote a save after writing the part');
  assert.match(saved.err,/b\.txt/); assert(!('b.txt' in json(late,'ours.json'))); clean(late);
  assert.match(saved.err,/Đã ghi a\.txt, d\.txt.*giữ nguyên b\.txt.*đọc lại/i,'partial save omits written files or next step');
  let points=0; const jobs=[];
  for (const fresh of [false,true]) {
    const root=path.join(box,'dem'+fresh); fs.mkdirSync(root); lay(root);
    await run(root,first,['--new']); const r=await run(root,main,fresh ? ['--new'] : [],{COUNT:path.join(box,'n'),box}); assert.equal(r.out.trim(),'xong',r.err);
    assert.deepEqual(state(root),END); clean(root);
    const ops=fs.readFileSync(path.join(box,'n'),'utf8'), n=ops.length; assert(n>20,'the hook counts nothing'); points+=n;
    for (let i=1;i<=n;i++) for (const half of ops[i-1]==='w' ? [false,true] : [false]) jobs.push(()=>cut(box,i,half,fresh));
  }
  await Promise.all(Array.from({length:6},async()=>{ while (jobs.length) await jobs.shift()() }));
  return points;
}
async function rest(box) {
  const root=path.join(box,'hai chat'), mega=path.join(root,'.mega'), at=f=>path.join(root,f); fs.mkdirSync(root); lay(root);
  // One writer: the second chat hears who and since when, reading stays free, 30 minutes of silence end it.
  assert.equal((await run(root,first,['--new'])).status,0);
  let r=await run(root,'edit("c.txt","xê","XÊ")',[],other);
  assert.equal(r.status,2); assert.match(r.err,/Claude chat chat-1, since \d\d:\d\d/); assert.equal(state(root)['c.txt'],'xê cũ');
  assert.equal((await run(root,'return read("c.txt") // ố',[],other)).out.trim(),'xê cũ');
  const lock=path.join(mega,'lock.json'), l=JSON.parse(fs.readFileSync(lock,'utf8')), old=min=>fs.writeFileSync(lock,JSON.stringify({...l,at:Date.now()-min*60000}));
  old(29); assert.equal((await run(root,'edit("c.txt","xê","XÊ")',[],other)).status,2,'taken over too early');
  old(31); r=await run(root,'edit("c.txt","xê","XÊ")',[],other); assert.equal(r.status,0,r.err); assert.match(r.err,/Taken over from Claude chat chat-1/);
  fs.rmSync(lock);
  // The number of a killed program may belong to somebody else by now: a run noted before this helper was born is dead all the same.
  await run(root,'edit("c.txt","XÊ","xê")');
  const helper=spawn(process.execPath,['-e','setTimeout(()=>{},20000)']), had=JSON.parse(fs.readFileSync(lock,'utf8'));
  fs.writeFileSync(lock,JSON.stringify({...had,at:Date.now()-60000,run:{pid:helper.pid,code:'x',wrote:['c.txt']}}));
  r=await run(root,'return read("c.txt") // ố'); helper.kill(); assert.match(r.err,/cut off\. Written and safe: c\.txt/);
  // A file another program holds open: the write waits whole and the next run finishes it.
  if (process.platform==='win32') {
    const hold=spawn('powershell',['-NoProfile','-Command',"$f=[IO.File]::Open($env:F,'Open','Read','Read'); 'da giu'; Start-Sleep 30"],{env:{...process.env,F:at('c.txt')},windowsHide:true});
    await new Promise(d=>hold.stdout.once('data',d));
    r=await run(root,'edit("b.txt","bê 1","bê 3");edit("c.txt","xê","XÊ")'); assert.equal(r.status,2); assert.match(r.err,/c\.txt is held open by another program/); assert.equal(state(root)['c.txt'],'xê cũ');
    await new Promise(d=>{ hold.on('exit',d); hold.kill() });
    r=await run(root,'return read("c.txt") // ố'); assert.equal(r.out.trim(),'XÊ cũ',r.err); assert.match(r.err,/Written and safe: b\.txt, c\.txt/); clean(root);
    await run(root,'edit("b.txt","bê 3","bê 1");edit("c.txt","XÊ","xê")');
  }
  // An undo leaves alone what somebody changed since, also when we wrote into it afterwards, and names it.
  await run(root,'write("e.txt","của mình");write("g.txt","của mình")',[]);
  fs.appendFileSync(at('b.txt'),' user'); await run(root,'edit("b.txt","bê 1","bê 2")'); fs.appendFileSync(at('e.txt'),' user');
  r=await run(root,'undo() // ố'); assert.equal(r.status,1); assert.match(r.err,/Not put back[^]*b\.txt[^]*e\.txt/); assert.doesNotMatch(r.err,/c\.txt|g\.txt/);
  assert.deepEqual(state(root),{...START,'b.txt':'bê 2 user','e.txt':'của mình user'});
  // A file of theirs where ours once was has originals of its own.
  fs.writeFileSync(at('g.txt'),'của user'); await run(root,'edit("g.txt","của user","khác")'); await run(root,'undo() // ố'); assert.equal(state(root)['g.txt'],'của user');
  // Changed between reading and writing: nothing at all is written.
  r=await run(root,'edit("c.txt","xê","X");write("h.txt","h");process?.x;const f=new Date;while(new Date-f<1500);',['--new']); // slow enough for the save below
  assert.equal(r.status,0,r.err);
  // The user saves in the very moment between two readings of one file.
  await run(root,'write("k.txt","của mình")');
  for (const [f,code] of [['c.txt','edit("c.txt","X","Z")'],['k.txt','undo()']]) {
    const had=state(root)[f]; r=await run(root,code+' // ố',[],{RACE:f,box});
    assert.equal(state(root)[f],had+' của user',code+' wrote over what the user saved'); assert.equal(r.status,2,r.err); assert.match(r.err,/changed meanwhile/);
  }
  fs.writeFileSync(at('c.txt'),'X cũ');
  // Cut off right after a write that would find its place a second time, then the user saves: the same program must not write again.
  for (let n=1,hit=0;;n++) {
    const two=path.join(box,'hai lần '+n), a=path.join(two,'a.txt'), again='edit("a.txt","x","xy") // ố'; fs.mkdirSync(two); fs.writeFileSync(a,'x');
    const dead=await run(two,again,['--new'],{CUT:n,HALF:'',box});
    if (!dead.signal && dead.status===0) { assert(hit,'no cut hit the moment'); fs.rmSync(two,{recursive:true,force:true}); break }
    if (fs.readFileSync(a,'utf8')==='xy' && !dead.out) { // once its answer is out it is done, and the same words are a new wish
      hit++; fs.appendFileSync(a,' user'); r=await run(two,again,['--new']);
      assert.equal(fs.readFileSync(a,'utf8'),'xy user',n+' written twice: '+r.err); assert.equal(fs.readFileSync(path.join(two,'.mega/before/a.txt'),'utf8'),'x',n+' the original is gone');
      assert.equal(r.status,2,n+r.err); assert.match(r.err,/do not run it again/);
    }
    fs.rmSync(two,{recursive:true,force:true,maxRetries:10,retryDelay:200});
  }
  const slow=run(root,'edit("c.txt","X","Y");write("i.txt","i");const f=new Date;while(new Date-f<2500);'); await new Promise(d=>setTimeout(d,1500)); fs.writeFileSync(at('c.txt'),'X của user');
  r=await slow; assert.equal(r.status,2); assert.match(r.err,/changed meanwhile: c\.txt/); assert.equal(state(root)['c.txt'],'X của user'); assert(!fs.existsSync(at('i.txt')));
}
(async()=>{
  const boxes=[os.tmpdir(),...process.argv.slice(2)].map(d=>fs.realpathSync.native(fs.mkdtempSync(path.join(fs.realpathSync.native(d),'cắt-'))));
  try {
    for (const box of boxes) { const points=await kills(box); await rest(box); console.log(points+' moments, file writes also torn, in '+(box===boxes[0] ? 'the temporary folder' : box)) }
    console.log('cut ok in '+(Date.now()-start)/1000+'s');
  } finally { for (const box of boxes) fs.rmSync(box,{recursive:true,force:true,maxRetries:10,retryDelay:300}) }
})().catch(e=>{console.error(e);process.exitCode=1});

// node mega.cjs FOLDER [--new] [PROGRAM.js]  •  trusted async function body, UTF-8
'use strict';
const fs = require('node:fs'), path = require('node:path'), {spawnSync} = require('node:child_process'), {createHash} = require('node:crypto');
const t = require('./tryout.cjs'), edge = require('./edge.cjs'), ink = require('./audit.cjs').lib, keep = require('./keep.cjs'), ways = require('./ways.cjs');
const {existsSync:exists} = fs, stat = f => fs.lstatSync(f, {throwIfNoEntry:false});
const utf = file => new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(file));
const norm = s => s.replace(/\r\n?/g,'\n').normalize(), json = JSON.stringify;
const fail = msg => { throw Error(msg) };
const before = '.mega/before', memory = '.mega/tryout.json', own = '.mega/asked.json';
// ours: file -> what we last left there (null = removed), without a copy in before the file is our own. journal: a write on its way.
const mine = '.mega/ours.json', journal = '.mega/journal.json', desk = '.mega/writing';
const skill = fs.realpathSync.native(path.join(__dirname,'..')), staged = new Map(), base = new Map(), steps = [];
let fresh, ours, asked, code, undone, ended, free, serial = 0, last; // asked: ids of this job's own steps, last: newest result of a browser call
const failed = new Map(); // page -> its newest check asks for a repair
const seen = []; // [path, what it is], printed if the program does not return it
const told = []; // full checks of this program that ended with the closing message
const sha = data => createHash('sha256').update(data).digest('hex').slice(0,32), disk = f => exists(f) ? sha(keep.patient(()=>fs.readFileSync(f))) : null;
const made = f => f in ours && !exists(before+'/'+f); // a file of our own, there was nothing before it
const kept = before+'-'+Date.now(); // a job never throws away the originals of the one before it

// Check every component, including a dangling junction or a redirected evidence directory.
function safe(file, internal=false) {
  const parts = file.replaceAll('\\','/').replace(/^(?:\.\/)+/,'').split('/');
  let p = process.cwd();
  for (const part of parts) {
    p = path.join(p,part);
    if (!part || /[:\0]|[. ]$/.test(part) || (!internal && /^(\.mega|node_modules|\.agents|\.claude|\.codex)$/i.test(part))
        || t.within(skill,p)) fail('Protected path: '+file);
    const s = stat(p);
    if (s && (s.isSymbolicLink() || s.isFile() && s.nlink>1 || path.relative(p,fs.realpathSync.native(p)))) fail('Linked path: '+file);
  }
  return parts.join('/');
}
function read(file, from, to) {
  const f = safe(file,true), text = staged.has(f) ? staged.get(f) : utf(f);
  if (text===null) fail('Removed: '+f);
  return from==null && to==null ? text : text.split(/\r\n?|\n/).slice((from??1)-1,to).join('\n');
}
function find(re) {
  if (re instanceof RegExp) re=new RegExp(re.source.normalize(),re.flags);
  const look=require('./look.cjs');
  return look('.').flatMap(file => look.filtered(read(file),{note:/\.(md|txt)$/i.test(file)}).split(/\r\n?|\n/).flatMap((text,i) =>
    text.normalize().search(re)<0 ? [] : [{file,line:i+1,text}]));
}
function write(file,text) {
  const f = safe(file);
  if (staged.has(f) || exists(f) || typeof text!=='string') fail('Expected a new text file: '+f);
  stage(f,text,null);
}
// was: what lay there before we looked at it. Read any later, a save of the user in between would pass for what we saw.
function stage(f,text,was) {
  stops.guard(job());
  if (!base.has(f)) base.set(f,was);
  staged.set(f,text); stale();
}
// A page that changes after its check has not been checked.
function stale() {
  ended=false;
  for (const r of told.splice(0)) { delete r.tell; r.state='review'; r.next='Changed after this check, so it proves nothing any more. Run in full once more, after the last change.' }
}
function film(names,page='index.html') {
  const ids=typeof names==='string' ? names.trim().split(/\s+/) : [];
  if (ids.length<4 || ids.length>12 || new Set(ids).size!==ids.length || ids.some(id=>!/^[a-z][a-z0-9-]*$/.test(id)))
    fail('film needs 4 to 12 unique ids, each [a-z][a-z0-9-]*');
  const template=f=>utf(path.join(__dirname,'film',f));
  if (exists(safe(page))) fail(page+' is there already and stays. The film goes beside it under a name of its own: film("…","phim.html")');
  write(page,template('index.html').replace(/<section[^]*?<\/section>/,s=>ids.map(id=>s.replace('id="ten"','id="'+id+'"')).join('\n')));
  for (const f of ['film.css','film.js']) write(page.replace(/[^\\/]*$/,f),template(f));
  return 'After film.js call film({"'+ids[0].slice(0,40)+'"(p,{g,w,h,t,el}){ /* draw */ }}), one method per scene id. p and --p run 0 to 1 while pinned. --long counts screens including the way out. g draws in CSS pixels, w and h are the stage size, t seconds, el the section. Return true for another frame. Without canvas use --p in SVG or CSS. Set real text in .words and add a button with data-motion. Motion off gives three stills at 0, .5 and 1 with t=0. Then await strip('+(page==='index.html' ? '' : json({page}))+').';
}
function closest(text,needle) {
  const pairs = s => s.length<2 ? [s] : Array.from({length:s.length-1},(_,i)=>s.slice(i,i+2));
  const key = needle.split('\n').sort((a,b)=>b.length-a.length)[0], grams = new Set(pairs(key));
  let best = -1, clue;
  text.split('\n').forEach((line,i)=>{
    const hit = new Set(pairs(line).filter(g=>grams.has(g))), score = line.includes(key) ? 2 : hit.size/(grams.size+Math.min(line.length,grams.size));
    if (score>best) { best=score; clue='line '+(i+1)+': '+line }
  });
  return clue;
}
function edit(file,old,now) {
  const f = safe(file), there = staged.has(f) ? null : disk(f), raw = read(f), bom = raw.startsWith('\uFEFF') ? '\uFEFF' : '', body = raw.slice(bom.length);
  const text = norm(body), key = norm(bom ? old.replace(/^\uFEFF/,'') : old), id = ++serial;
  let n=0, at=-1;
  if (key) for (let i=text.indexOf(key); i>=0; i=text.indexOf(key,i+1)) { n++; at=i }
  if (n!==1) fail('edit #'+id+' '+f+' '+json(old.slice(0,160))+': '+n+' matches, closest '+closest(text,key));
  // Count decomposed units only at the two cuts. Leave even mixed endings and accents elsewhere byte-for-byte.
  function offset(i) {
    if (body===text) return i;
    let left=text.slice(0,i).normalize('NFD').length;
    for (const m of body.matchAll(/\r\n|./gsu)) {
      if (!left) return m.index;
      left-=m[0]==='\r\n'?1:m[0].normalize('NFD').length;
    }
    return body.length;
  }
  const a=offset(at), b=offset(at+key.length), was=body.slice(a,b);
  const form = was!==was.normalize() || body!==body.normalize() && body===body.normalize('NFD') ? 'NFD':'NFC';
  const eol = (was.match(/\r\n?|\n/) || body.match(/\r\n?|\n/) || ['\n'])[0];
  const replacement=norm(bom && !a ? now.replace(/^\uFEFF/,'') : now).normalize(form).replaceAll('\n',eol);
  stage(f,bom+body.slice(0,a)+replacement+body.slice(b),there);
}
const load = file => exists(file) ? JSON.parse(utf(file).replace(/^\uFEFF/,'')) : [];
function step(value) {
  const s = JSON.parse(json(value));
  if (typeof s?.id!=='string' || !s.id || !s.because || !Array.isArray(s.do) || !Array.isArray(s.expect) || s.size!=null && !sizeOK(s.size)) fail('Invalid step');
  if ([...load(memory),...steps].some(x=>x.id===s.id)) fail('Step already saved: '+s.id);
  steps.push(s); stale();
}
// Only what still stands as we left it goes back. Whatever somebody changed since is theirs.
function undo() {
  staged.clear(); base.clear();
  if (fresh || !exists(before)) return;
  const left=[];
  function back(f,text) {
    const now=disk(f);
    if (now===(text===null ? null : sha(text))) return;
    if (f in ours && ours[f]===now) stage(f,text,now); else left.push(f);
  }
  function restore(dir) {
    for (const name of fs.readdirSync(dir)) {
      const src = safe(dir+'/'+name,true), f = safe(src.slice(before.length+1));
      if (stat(src).isDirectory()) restore(src); else back(f,utf(src));
    }
  }
  const own=Object.keys(ours).filter(made);
  restore(before);
  for (const f of own) back(safe(f),null);
  undone=!left.length;
  if (left.length) { process.exitCode=1; console.error('Not put back, changed since by somebody else: '+left.join(', ')+'. The originals lie in '+before+'. Tell the user, do not force it.') }
}
// One hand at the files at a time, for the few milliseconds a write takes.
function alone(fn) {
  fs.mkdirSync('.mega',{recursive:true});
  for (const end=Date.now()+15000; !keep.grab(desk); keep.nap(50)) if (Date.now()>end) fail('Another program is writing here: '+desk);
  try {
    for (const f of fs.readdirSync('.mega')) if (/\.\d+\.part$/.test(f) && !keep.alive(+f.split('.').at(-2))) fs.rmSync('.mega/'+f,{force:true}); // half a file of a killed one
    return fn();
  } finally { keep.drop(desk) }
}
function flush() {
  if (!fresh && !staged.size && !steps.length) return;
  const old = steps.length && load(memory);
  if (steps.length && (!Array.isArray(old) || old.some(x=>steps.some(s=>s.id===x.id)))) fail('Step conflict');
  for (const f of staged.keys()) {
    safe(f); safe(before+'/'+f,true);
    for (let p=path.posix.dirname(f);p!=='.';p=path.posix.dirname(p)) if (staged.has(p)) fail('File used as folder: '+p);
  }
  alone(()=>{
    const l=keep.lock(), other=keep.held(), now=Date.now();
    if (other) fail('Nothing was written, another chat works here: '+keep.naming(other)+'. Wait or tell the user, never remove '+keep.LOCK+'.');
    if (exists(journal)) settle(); // we hold the desk, so whoever wrote it is dead
    const moved=[...staged.keys()].filter(f=>disk(f)!==base.get(f));
    if (moved.length) fail('Nothing was written, somebody changed meanwhile: '+moved.join(', '));
    if (l && l.id!==keep.me().id) console.error('Taken over from '+l.who+' chat '+l.id+', not seen since '+keep.clock(l.at));
    const run=l?.run?.pid===process.pid ? l.run : {pid:process.pid,code,wrote:[]};
    keep.save(keep.LOCK,json({...keep.me(),since:l?.id===keep.me().id ? l.since : now,at:now,run}));
    const files=[...staged].map(([f,text])=>{
      const was=base.get(f), known=!fresh && f in ours, copy=was!==null && (fresh || !exists(before+'/'+f)) && !(known && ours[f]!==null);
      // Somebody else's change is in there now: we never call it ours again, so undo leaves it alone.
      return {f,text,was,now:text===null ? null : sha(text),copy,ours:!known || copy || ours[f]===was};
    });
    const list=fresh || asked && steps.length ? [...(fresh ? [] : asked),...steps.map(s=>s.id)] : null;
    keep.save(journal,json({code,fresh,kept:fresh && exists(before) ? kept : null,files,asked:list,steps}));
    const {left,wrote}=settle();
    if (left.length) fail((wrote.length ? 'Đã ghi '+wrote.join(', ')+'. ' : '')+'Đã có người sửa, giữ nguyên '+left.join(', ')+'. Đọc lại các tệp giữ nguyên trước khi tiếp tục.');
    if (list) asked=list;
  });
  fresh=false; staged.clear(); base.clear(); steps.length=0;
}
// Carries out the journal. May be cut off anywhere and started again: each part looks first what is there.
function settle() {
  const j=load(journal), left=[], stays=j.fresh ? {} : exists(mine) ? load(mine) : {};
  if (j.kept && !exists(j.kept) && exists(before)) keep.patient(()=>fs.renameSync(before,safe(j.kept,true)));
  if (j.fresh || j.files.length) fs.mkdirSync(before,{recursive:true});
  for (const {f,text,was,now,copy,ours} of j.files) {
    safe(f); safe(before+'/'+f,true);
    const there=disk(f);
    if (there!==was && there!==now) { left.push(f); continue }
    if (there===was && was!==now) {
      if (copy && !exists(before+'/'+f)) keep.save(before+'/'+f,fs.readFileSync(f),'.mega');
      try {
        const unchanged=()=>disk(f)===was;
        if (!(text===null ? keep.drop(f,unchanged) : keep.save(f,text,'.mega',unchanged))) { left.push(f); continue }
      }
      catch (e) { fail(f+' is held open by another program ('+e.code+'). This write is kept and finished by the next run, whatever it does: close what holds the file, then run return read('+json(f)+')') }
    } else if (copy && was===now && !exists(before+'/'+f)) keep.save(before+'/'+f,fs.readFileSync(f),'.mega');
    if (ours) stays[f]=now;
  }
  if (j.fresh || j.files.length) keep.save(mine,json(stays));
  if (j.asked) keep.save(own,json(j.asked));
  if (j.steps.length) {
    const old=load(memory), more=j.steps.filter(s=>!old.some(x=>x.id===s.id));
    if (more.length) keep.save(memory,json([...old,...more])+'\n');
  }
  const l=keep.lock(), wrote=[...j.files.map(x=>x.f).filter(f=>!left.includes(f)),...j.steps.map(s=>'step '+s.id)];
  if (l?.run) keep.save(keep.LOCK,json({...l,run:{...l.run,wrote:[...new Set([...l.run.wrote,...wrote])]}}));
  keep.drop(journal);
  ours=stays;
  return {left,wrote,code:j.code};
}
// What a killed program of this chat left behind. Of another chat only when its lock has run out.
function recover() {
  const l=keep.lock();
  if (!exists(journal) && !l?.run) return;
  const other=keep.held();
  if (other) return console.error('Another chat works here: '+keep.naming(other));
  if (l?.run && l.run.pid!==process.pid && keep.alive(l.run.pid,l.at) && Date.now()-l.at<18e5) return; // still at it
  const done=alone(()=>exists(journal) ? settle() : {left:[],wrote:[]}), {run}=keep.lock()||{}, {left}=done;
  const wrote=[...new Set([...run?.wrote||[],...done.wrote])];
  if (run) keep.save(keep.LOCK,json({...keep.lock(),run:null}));
  const say='The last program was cut off. '+(wrote.length ? 'Written and safe: '+wrote.join(', ')+'.' : left.length ? '' : 'It had written nothing.')
    +(left.length ? ' Changed by somebody else in the meantime and left as it is: '+left.join(', ')+', look whether your change is in there or still needed.' : '');
  if ((wrote.length || left.length) && (run?.code??done.code)===code) fail(say+' This is the same program: do not run it again. Go on without --new with what comes after these writes, most often: return await tryout()');
  console.error(say);
}
// Done or undone frees the project for other chats, otherwise it stays held until 30 minutes without a write.
function leave(free) {
  const l=keep.lock();
  if (!l || l.id!==keep.me().id || l.run && l.run.pid!==process.pid) return;
  if (free) keep.drop(keep.LOCK); else if (l.run) keep.save(keep.LOCK,json({...l,at:Date.now(),run:null}));
}
function child(args,input) {
  const r = spawnSync(process.execPath,args,{input,encoding:'utf8',windowsHide:true,maxBuffer:16*1024*1024});
  if (r.error || ![0,1].includes(r.status) || !r.stdout) fail(r.error?.message || r.stderr || 'Browser failed, exit '+(r.signal||r.status));
  return JSON.parse(r.stdout);
}
// Nothing to look with: said before anything is written, whatever name the program calls it by.
function eyes() { try { t.ready() } catch (e) { fail(e.message+(staged.size || steps.length ? ' Nothing was written.' : '')) } }
function tryout({page='index.html',same,quick,sizes,probe=[],before:twin}={}) {
  eyes(); flush();
  const served=t.source(safePage(page)).root===undefined;
  const dir=fs.mkdtempSync(megaDir()+'/run-'), args=[require.resolve('./tryout.cjs'),served ? page : path.resolve(page),dir];
  if (probe.length) {
    const all=[...load(memory),...probe], file=path.join(dir,'steps.json');
    if (new Set(all.map(s=>s.id)).size!==all.length) fail('Duplicate step id');
    fs.writeFileSync(file,json(all)); args.push('--steps',file);
  }
  if (twin) args.push('--before',twin);
  else if (served) console.error('Nothing old to compare with. return old() names a folder with the old version: start its server there on another port, then tryout({page,before:"http://127.0.0.1:PORT"})');
  else if (exists(before) && !made(safe(page.split(/[?#]/)[0]))) args.push('--before',before);
  if (asked) args.push('--asked',json([...asked,...probe.map(s=>s.id)]));
  if (same) args.push('--same',String(same));
  if (quick) args.push('--quick');
  if (sizes) args.push('--sizes',String(sizes));
  const r=child(args), full=load(path.join(dir,'tryout.json'));
  failed.set(page,r.state==='fix' || r.state==='blocked'); ended=r.state==='complete';
  seen.push([r.file,'tryout '+r.state]);
  if (r.tell) told.push(r);
  return last=Object.defineProperty(r,'full',{value:full});
}
// The project as it was before this job, whole, in a folder the packages of the project are still found from.
function old() {
  flush();
  const to='.mega/old', skip=/^(\.mega|\.git|node_modules|dist|build|coverage|\.next|\.nuxt|\.svelte-kit)$/;
  try { fs.rmSync(to,{recursive:true,force:true}) } catch { fail('A server still runs in '+to+'. Stop the one you started there, then again.') }
  fs.mkdirSync(to,{recursive:true});
  for (const name of fs.readdirSync('.')) if (!skip.test(name))
    fs.cpSync(name,to+'/'+name,{recursive:true,filter:f=>!skip.test(path.basename(f)) && !stat(f).isSymbolicLink()});
  if (exists(before)) fs.cpSync(before,to,{recursive:true});
  for (const f of Object.keys(ours).filter(made)) fs.rmSync(to+'/'+f,{force:true});
  return path.resolve(to).replaceAll('\\','/');
}
const sizeOK = s => /^[1-9]\d{0,3}x[1-9]\d{0,3}$/.test(s);
const safePage = page => { if (!/^https?:/i.test(page) || !t.local(page)) safe(page.split(/[?#]/)[0]); return page };
const megaDir = () => { fs.mkdirSync(safe('.mega',true),{recursive:true}); return path.resolve('.mega') };
const passes = new Map(), browser = fn => edge(t.playwright().chromium,fn);
async function view(b,{page='index.html',do:actions=[],motion=null},size,variant,inspect) {
  if (!sizeOK(size)) fail('Bad size: '+size);
  const [width,height]=size.split('x').map(Number), html=variant.trimStart().startsWith('<');
  const src=html ? {root:process.cwd(),url:new URL(safePage(page),'http://127.0.0.1/').href} : t.serve(t.source(safePage(page)));
  const door=!html && load(memory).find(s=>s.login);
  if (door && !passes.has(src.url)) passes.set(src.url,await t.signIn(b,src,door));
  const c=await t.enter(b,{viewport:{width,height},acceptDownloads:false,reducedMotion:motion,serviceWorkers:'block'},door && passes.get(src.url));
  try {
    if (!src.root) await c.grantPermissions(['local-network-access'],{origin:new URL(src.url).origin});
    await c.route('**/*',r=>html && r.request().url()===src.url.split('#')[0] ? r.fulfill({contentType:'text/html; charset=utf-8',body:variant})
      : t.routeLocal(r,src,()=>{},()=>{},new Set()));
    await c.routeWebSocket('**/*',s=>s.close());
    const p=await c.newPage();
    p.setDefaultTimeout(5000);
    await p.goto(src.url);
    if (!html && variant) await p.addStyleTag({content:variant});
    await t.perform(p,actions);
    await p.evaluate(async()=>{await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
    return await inspect(p);
  } finally { await c.close() }
}
function measure(selector,o={}) {
  eyes(); flush();
  return browser(b=>view(b,o,o.size||'420x900','',p=>p.$$eval(selector,(els,props)=>els.map(e=>{
    const {x,y,width:w,height:h}=e.getBoundingClientRect(), s=getComputedStyle(e);
    return {x,y,w,h,...Object.fromEntries(props.map(k=>[k,s.getPropertyValue(k)||s[k]]))};
  }),o.props||[])));
}
// Sketches of one template in other colours look like a choice and are none. Compare what stands where, not the colours.
const shape = () => {
  const out=[], W=innerWidth, H=innerHeight;
  for (const e of document.body.querySelectorAll('*')) {
    const {left:x,top:y,width:w,height:h}=e.getBoundingClientRect(), s=getComputedStyle(e);
    if (w<2 || h<2 || y>H || s.visibility==='hidden' || /^(SCRIPT|STYLE|BR)$/.test(e.tagName)) continue;
    const text=[...e.childNodes].some(n=>n.nodeType===3 && n.data.trim()), at=Math.round(x/W*4)+'|'+Math.round(w/W*4);
    if (text) out.push('t'+Math.round(Math.log2(parseFloat(s.fontSize)/W*100)*2)+'|'+at);
    else if (/^(IMG|CANVAS|VIDEO|svg)$/.test(e.tagName) || w*h>W*H/100 && (s.backgroundImage!=='none' || !/, 0\)$|transparent/.test(s.backgroundColor))) out.push('m'+Math.round(h/H*4)+'|'+at);
  }
  return out;
};
function alike(shapes) {
  const same=(a,b)=>{ const rest=[...b]; let n=0; for (const x of a) { const i=rest.indexOf(x); if (i>=0) { n++; rest.splice(i,1) } } return Math.min(a.length,b.length)>1 && 2*n/(a.length+b.length)>=.6 };
  for (const [i,[name,s]] of shapes.entries()) {
    const twins=shapes.slice(i+1).filter(x=>same(s,x[1])).map(x=>x[0]);
    if (twins.length) return console.error([name,...twins].join(', ')+' are one layout in other colours, so there is no choice between them. Sketch again, each with its own structure.');
  }
}
function looks(variants,o={}) {
  eyes(); flush();
  // Judged without names: letters in an order drawn by lot, two of them once more the other way round, the key in a file of its own.
  const key=o.blind && Object.keys(variants).map(name=>[Math.random(),name]).sort((a,b)=>a[0]-b[0]).map(([,name],i)=>['ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i],name]);
  if (key) variants=Object.fromEntries(key.map(([letter,name])=>[letter,variants[name]]));
  const pages=Object.values(variants).filter(v=>v.trimStart().startsWith('<')).length;
  const now=job(), stage=now.stage||0, sketch=pages && now.stop==='sketch';
  if (pages) stops.guard(now,true);
  return browser(async b=>{
    const cells=[], shapes=[], parts=[], file=path.join(fs.mkdtempSync(megaDir()+'/looks-'),'sheet.png');
    const whole=now.rounds>1 && pages===Object.keys(variants).length, posters=whole && (sketch || stage<2);
    const saved=[];
    for (const size of String(o.sizes||'420x900').split(',')) for (const [name,css] of Object.entries(variants)) {
      let mask;
      const png=await view(b,o,size,css,async p=>{
        if (css.trimStart().startsWith('<') && size===String(o.sizes||'420x900').split(',')[0]) {
          shapes.push([name,await p.evaluate(shape)]);
          if (await p.locator('a,button,nav,input,form').count()) parts.push(name);
        }
        if (typeof o.at==='number') await p.waitForTimeout(o.at);
        if (typeof o.at!=='string') {
          const shot=await p.screenshot();
          if (whole && (await p.evaluate(reading)).masked) mask=(await p.screenshot()).toString('base64');
          return shot;
        }
        const el=p.locator(o.at).first();
        await el.scrollIntoViewIfNeeded();
        const {x,y,width,height}=await el.boundingBox();
        return p.screenshot({clip:{x:Math.max(0,x-24),y:Math.max(0,y-24),width:width+48,height:height+48}});
      });
      if (whole || sketch && css.trimStart().startsWith('<')) {
        const pic=path.join(path.dirname(file),cells.length+'.png');
        fs.writeFileSync(pic,png);
        saved.push({name,size,file:path.relative('.',pic).replaceAll('\\','/')});
      }
      cells.push([name+' · '+size,png.toString('base64'),null,mask]);
    }
    if (!cells.length) fail('No variants');
    alike(shapes);
    if (key?.length===2) for (let i=0,n=cells.length;i<n;i+=2) cells.push(cells[i+1],cells[i]);
    await board(b,cells,file,posters);
    if (key) {
      const to=file.replace('sheet.png','key.json');
      fs.writeFileSync(to,json(Object.fromEntries(key)));
      next='Blind. Say which one is stronger, and in one line why, from the picture alone. Then read which is which: '+to.replaceAll('\\','/');
    } else if (whole || sketch) {
      // Once the steps are through, only the chosen poster is still taken in, for instance at a size nobody measured.
      const way=plan(), at=way.locked ? 1 : stage, steps=posters || sketch, lost=posters && !way.way;
      const mine=saved.map((s,i)=>whole ? {...s,share:measured[i][1],edges:measured[i][2]} : s).filter(s=>steps || s.name===way.poster);
      const small=posters && way.picture && !at && !now.redo && measured.every(([,drawn,edges])=>drawn<40 || !edges);
      if (steps) next=lost ? 'NEXT: '+ways.ASK+' Then looks() again.' : (posters && way.picture ? bold()+(parts.length ? '\n'+parts.join(', ')+': a menu, button, link or field makes it a page, posters have none.' : '')+'\n' : '')
        +(small ? ways.SMALL : stops.after(now,saved,ways.stage(at,{...way,chosen:!!sketch})));
      if (steps || mine.length) keep.save(safe(JOB,true),json({...now,posters:[...now.posters||[],...mine],...(!steps || lost ? {} : small ? {redo:true} : {stage:at+1})}));
    }
    if (!key && pages>2 && !posters && !sketch) next='Now the strongest of these against the one least like it, without names: looks({a,b},{blind:true}). Say what would let the loser win.';
    return file;
  });
}
async function board(b,cells,file,bar) {
  const p=await b.newPage({offline:true,viewport:{width:1500,height:100}});
  await p.setContent('<style>body{display:flex;flex-wrap:wrap;gap:16px;margin:16px;background:#eee;font:600 18px/36px Segoe UI}figure{margin:0;max-width:726px;overflow-wrap:anywhere}img{display:block;max-width:100%}</style>');
  // How much of a screen is drawn, and how many of its edges cut the drawing: timid pages are small things on an empty ground.
  measured=await p.evaluate(items=>Promise.all(items.map(async([label,data,width,mask,start])=>{
    if (start) document.body.appendChild(document.createElement('div')).style.flexBasis='100%';
    const cell=document.createElement('figure'), img=new Image();
    if (width) img.width=width;
    const url=s=>'data:image/'+(s.startsWith('/9j/')?'jpeg':'png')+';base64,'+s;
    img.src=url(data); cell.append(label,img); document.body.append(cell); await img.decode();
    const x=new OffscreenCanvas(160,100).getContext('2d'), count={};
    const grid=async src=>{
      const pic=src ? new Image() : img;
      if (src) { pic.src=url(src); await pic.decode() }
      x.drawImage(pic,0,0,160,100);
      return x.getImageData(0,0,160,100).data;
    };
    const d=await grid(mask), key=i=>[0,1,2].map(j=>d[i*4+j]>>4).join();
    for (let i=0;i<16000;i++) count[key(i)]=(count[key(i)]||0)+1;
    const ground=Object.entries(count).sort((a,b)=>b[1]-a[1])[0][0].split(',').map(v=>v*16+8);
    const share=(from,step,n)=>{ let s=0; for (let i=0;i<n;i++) s+=ground.some((g,j)=>Math.abs(d[(from+i*step)*4+j]-g)>40); return s/n };
    const drawn=Math.round(share(0,1,16000)*100), edges=[share(0,1,160),share(15840,1,160),share(0,160,100),share(159,160,100)].filter(v=>v>.12).length;
    if (mask!=null && width) cell.firstChild.appendData(' · '+drawn+'% '+edges);
    return [label,drawn,edges];
  })),cells);
  if (bar && plan().picture) await p.evaluate(src=>{
    const cell=document.createElement('figure'), img=new Image();
    cell.style.cssText='max-width:none;border-top:6px solid #111;margin-top:12px'; img.src=src; cell.append('THE BAR: its courage, never its look',img); document.body.append(cell); return img.decode();
  },'data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'../references/bar.jpg')).toString('base64'));
  await p.screenshot({path:file,fullPage:true});
  return file;
}
const stops=require('./stops.cjs');
const JOB='.mega/new.json', NOTES='.mega/IDEAS.md', job=()=>stat(JOB)?.isFile() ? load(JOB) : {}, plan=()=>ways.plan(stat(NOTES)?.isFile() ? read(NOTES) : '');
const SIZES=[['1440x900',354],['420x900',170]]; // the sizes looks() is told to sketch at, or a poster and its screen cannot be compared
let measured=[], next='';
const bold=()=>'Drawn share of each screen and how many edges cut the drawing: '+measured.map(([l,d,e])=>l+' '+d+'% '+e).join(' | ')+'. The loud ones in the bar have 45% and up, 2 to 4 edges. A quiet one has to earn it.';
// Only the ink disappears. Hiding the element would take its ground, borders and pictures with it.
function reading(count=true) {
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT), word=new Range(), ranges=[], articles=[...document.querySelectorAll('article')], inside={};
  let words=0, n;
  while (n=walk.nextNode()) {
    const e=n.parentElement;
    if (!n.data.trim() || e.closest('script,style,svg,canvas,noscript') || !e.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
    const line=new Range();
    line.selectNodeContents(n);
    let l=0,t=0,r=innerWidth,b=innerHeight;
    const seen=a=>a.right>l && a.left<r && a.bottom>t && a.top<b && a.width && a.height;
    const rects=[...line.getClientRects()];
    if (!rects.some(seen)) continue;
    for (let a=e;a && a!==document.body;a=a.parentElement) {
      const s=getComputedStyle(a);
      if (s.overflowX==='visible' && s.overflowY==='visible') continue;
      const box=a.getBoundingClientRect();
      if (s.overflowX!=='visible') { l=Math.max(l,box.left); r=Math.min(r,box.right) }
      if (s.overflowY!=='visible') { t=Math.max(t,box.top); b=Math.min(b,box.bottom) }
    }
    if (l>=r || t>=b || !rects.some(seen)) continue;
    if ((parseFloat(getComputedStyle(e).lineHeight)||rects[0].height)<innerHeight*.08) ranges.push(line);
    if (!count || e.closest('form,nav,footer,button,select')) continue;
    const passage=articles.indexOf(e.closest('article'));
    for (const m of n.data.matchAll(/\S+/gu)) if (/[\p{L}\p{N}]/u.test(m[0])) {
      word.setStart(n,m.index); word.setEnd(n,m.index+m[0].length);
      if ([...word.getClientRects()].some(seen)) { words++; inside[passage]=(inside[passage]||0)+1 }
    }
  }
  if (ranges.length) {
    if (!document.querySelector('style[data-mega-strip]')) {
      const style=document.createElement('style');
      style.dataset.megaStrip='';
      style.textContent='::highlight(mega-strip){color:transparent;-webkit-text-fill-color:transparent;text-shadow:none}';
      document.head.append(style);
    }
    CSS.highlights.set('mega-strip',new Highlight(...ranges));
  } else CSS.highlights.delete('mega-strip');
  return {words,inside,masked:!!ranges.length};
}
// Three looks without the text, equally far apart in time: a place, the same place again, 30% of a screen further down. Runs in a page of its own.
async function turns([shots,entered]) {
  const x=new OffscreenCanvas(160,100).getContext('2d',{willReadFrequently:true}), grids=[], blank=[], read=()=>x.getImageData(0,0,160,100).data;
  for (const [n,s] of shots.entries()) {
    const pic=new Image();
    pic.src='data:image/jpeg;base64,'+s; await pic.decode();
    x.drawImage(pic,0,0,160,100); grids.push(read());
    // On a page that slides, an entrance played by time is not the scroll's doing either: covered, where it stood and where it went.
    for (const [l,t,r,b] of entered) x.fillRect(l,t+(n<2 ? 30 : 0),r-l,b-t);
    blank.push(read());
  }
  const [first,still,below]=grids, differs=(a,b,rows)=>{
    const shift=rows*160*4, from=12*160*4, to=(88-rows)*160*4; // without a bar that stays at the top or the bottom while a plain page slides under it
    let n=0;
    for (let i=from;i<to;i+=4)
      if (Math.abs(a[i+shift]-b[i])>40 || Math.abs(a[i+shift+1]-b[i+1])>40 || Math.abs(a[i+shift+2]-b[i+2])>40) n++;
    return n*4/(to-from);
  };
  // What moves without any scrolling is taken off first, a clock is no answer to the scroll.
  const alone=differs(first,still,0), moved=differs(still,below,0), beside=differs(blank[1],blank[2],30), more=v=>v-alone*1.5>.04;
  return {scroll:!more(moved) ? alone>.04 ? 'itself' : 'frozen' : more(beside) ? 'changes' : 'slides',
    sure:alone<.002 && Math.min(moved,beside)<.002}; // nothing at all is still on its way
}
const ARRIVE=450; // ms a drawing gets that follows the scroll softly instead of at once
async function reel(b,page,cells,now) {
  const way=plan(), approved=now.yes?.at(-1), name=approved?.seen||way.poster, film=!way.way || way.way==='film', rows=[], judge=film && await b.newPage({offline:true});
  way.poster=name;
  for (const [size,wide] of SIZES) await view(b,{page,motion:'no-preference'},size,'',async p=>{
    const poster=(approved?.posters||now.posters||[]).findLast(s=>s.name===name && s.size===size);
    const start=cells.length>0;
    if (poster) cells.push([name+' · '+poster.size,fs.readFileSync(safe(poster.file,true)).toString('base64'),wide,null,start]);
    const h=+size.split('x')[1], shot=async()=>(await p.screenshot({type:'jpeg',quality:90,timeout:30000})).toString('base64');
    const go=(y,rest)=>p.evaluate(([top,rest])=>{
      CSS.highlights.delete('mega-strip');
      scrollTo({top,behavior:'instant'});
      return new Promise(done=>{
        const box=e=>{ const r=e.getBoundingClientRect(), x=160/innerWidth, y=100/innerHeight; return [Math.floor(r.left*x),Math.floor(r.top*y),Math.ceil(r.right*x),Math.ceil(r.bottom*y)] };
        let n=0, end;
        const entered=[];
        requestAnimationFrame(function frame(now) {
          end??=now+rest;
          // A step or an entrance that the scroll starts and time plays is looked at when it is over. What never ends goes on.
          for (const a of document.getAnimations()) {
            if (a.playState!=='running' || !a.playbackRate || a.timeline!==document.timeline || !(a.effect.getComputedTiming().endTime<Infinity)) continue;
            const it=a.effect.target, was=box(it);
            let e=it;
            a.finish();
            while (e && !/fixed|sticky/.test(getComputedStyle(e).position)) e=e.parentElement;
            if (!e) entered.push(was,box(it));
          }
          if (++n>2 && now>=end) done({y:scrollY,entered}); else requestAnimationFrame(frame);
        });
      });
    },[y,rest]);
    const look=async(rest,shots,...tops)=>{
      let at;
      for (const top of tops) {
        at=await go(top,rest);
        if (Math.abs(at.y-top)>=2) return {}; // the page goes somewhere else
        await p.evaluate(reading,false);
        shots.push(await shot());
      }
      return judge.evaluate(turns,[shots,at.entered]);
    };
    await p.waitForTimeout(1000);
    const height=await p.evaluate(()=>document.documentElement.scrollHeight), last=height-h, n=Math.ceil(last/h), screens=[];
    const places=Array.from({length:n+1},(_,i)=>n ? last*i/n : 0), asks=y=>film && last-y>=h*.3-1, most=places.filter(asks).length;
    let alive=0;
    for (const [i,to] of places.entries()) {
      const {y}=await go(to,0), picture=await shot(), {words,inside,masked}=await p.evaluate(reading), mask=masked ? await shot() : '';
      const said=asks(y) && alive*2<most ? await look(0,[mask||picture],y,y+h*.3) : {}; // once half of them answer the scroll, the rest need not be asked
      alive+=said.scroll==='changes';
      screens.push({words,inside,y,index:cells.length,...said});
      cells.push([size+' #'+(i+1),picture,wide,mask,start && !poster && !i]);
    }
    // Too few answered at once. Where something was on its way it gets the time to arrive, from the bottom up, until half have answered or over half never will.
    const no=screens.filter(s=>s.scroll && s.scroll!=='changes'), late=no.filter(s=>!s.sure).reverse();
    let dead=no.length-late.length;
    for (const s of late) if (alive*2<most && dead*2<=most) {
      Object.assign(s,await look(ARRIVE,[],s.y,s.y,s.y+h*.3));
      if (s.scroll==='changes') alive++; else dead++;
    }
    rows.push({size,tall:height/h,poster,screens,most});
  });
  return {way,rows};
}
// One passage they came to read may be longer than the sentence of a scene: one <article>, nearly nothing beside it, on a quiet ground.
// On more than a third of the screens it is no passage any more but a document.
function passage(screens) {
  const long=screens.flatMap((s,i)=>s.words>60 ? [i] : []), held=k=>long.filter(i=>{
    const {words,inside,index}=screens[i];
    return words-(inside[k]||0)<=20 && measured[index][1]<=25;
  });
  const keys=[...new Set(long.flatMap(i=>Object.keys(screens[i].inside)))].filter(k=>k!=='-1');
  const best=keys.map(held).sort((a,b)=>b.length-a.length)[0]||[];
  return best.length>screens.length/3 ? [] : best;
}
function review(now,{way,rows}) {
  const lines=[], faults=new Map(), name=way.poster, film=!way.way || way.way==='film';
  function problem(kind,score,where,fix) {
    const f=faults.get(kind)||{score:0,where:[],fix};
    f.score=Math.max(f.score,score); f.where.push(where); faults.set(kind,f);
  }
  for (const {size,tall,poster,screens,most} of rows) {
    const words=screens.map(s=>s.words), moves=screens.map(s=>s.scroll), read=way.picture ? passage(screens) : [];
    const n=moves.filter(Boolean).length, alive=moves.filter(x=>x==='changes').length;
    lines.push(size+'. Screens tall '+tall.toFixed(1)+'. Words '+words.map((v,i)=>read.includes(i) ? '('+v+')' : v).join(' ')+'.'+(!film ? '' : most && !n ? ' Scroll not judged, the page snaps to places of its own.' : ' Scroll changes the drawing on '+alive+' of '+n+(n<most && alive*2>=most ? ', enough' : '')+'.')+(read.length ? ' In brackets: the passage they came to read.' : ''));
    const many=words.flatMap((v,i)=>v>60 && !read.includes(i) ? ['#'+(i+1)+' ('+v+')'] : []);
    if (way.picture && many.length) problem('words',Math.max(...words)/60-1,size+' over 60 words on '+many.join(', '),
      'One sentence per scene. Make more scenes and let the drawing say the rest. Only one passage they came to read may be longer: an <article>, alone on a quiet ground.');
    if (way.way==='one' && tall>1.02) problem('tall',tall-1,size+' is '+tall.toFixed(1)+' screens tall','One screen never scrolls. What does not fit is another state of it, or not needed.');
    if (film && tall>1.5 && alive*2<n) {
      const at=kind=>moves.flatMap((v,i)=>v===kind ? ['#'+(i+1)] : []).join(', ');
      const slide=at('slides'), still=at('frozen'), itself=at('itself');
      problem('scroll',1-2*alive/n,size+' '+[slide && 'only slides past on '+slide,still && 'is frozen on '+still,itself && 'moves by itself on '+itself+', whatever the scroll does'].filter(Boolean).join(', '),
        'Pin the scene and let the scroll do something to the thing itself.');
    }
    if (way.way==='film' && tall<=1.5) problem('short',1,size+' is '+tall.toFixed(1)+' screens tall, nothing there to scroll through','Pin the scenes with film("…"), or write `way: one` into '+NOTES+' if one screen says it all.');
    const [,share,edges]=measured[screens[0].index];
    if (!poster && way.way!=='cover') problem('poster',0,size+(name ? ' has no measured poster named '+name : ' has no poster'),
      'Write `poster: NAME` on its own line in '+NOTES+' using a name from looks(), measured at '+SIZES.map(s=>s[0]).join(' and ')+'.');
    else if (poster && (poster.share-share>=12 || poster.edges>edges))
      problem('poster',Math.max((poster.share-share)/100,(poster.edges-edges)/4),size+' first screen shrank to '+share+'% and '+edges+' edges from poster '+name+' at '+poster.share+'% and '+poster.edges+' edges',
        'Put the poster back at its full size and crop.');
  }
  if (!way.way) problem('way',0,'IDEAS.md does not say how this page is built, so it was judged as a film',ways.ASK);
  const found=[...faults.values()].sort((a,b)=>b.score-a.score);
  for (const f of found) lines.push(f.where.join(' | ')+'. '+f.fix);
  if (found.length) now.strips=(now.strips||0)+1;
  now.open=found.map(f=>f.where.join(' | ')); // stays with the job until a strip() finds nothing, tryout names it
  keep.save(safe(JOB,true),json(now));
  lines.push(found.length && now.strips<3 ? 'NEXT: fix these and await strip() again.'
    : 'NEXT: your screens above'+(way.picture ? ', the bar in the last part' : '')+'. What on them would nobody miss? Write into IDEAS.md the three weakest spots and what each could do for the idea and does not do yet, change those first, then a full run with the steps in .mega/tryout.json.');
  return lines.join('\n');
}
// Every screen on one picture, the way a visitor with animations on meets them.
function strip({page}={}) {
  eyes(); flush();
  const file=path.join(fs.mkdtempSync(megaDir()+'/strip-'),'sheet.png'), cells=[];
  return browser(async b=>{
    const now=job();
    if (now.rounds>1) {
      const data=await reel(b,page,cells,now);
      await board(b,cells,file,true);
      next=review(now,data);
      return file;
    }
    for (const [size,wide] of SIZES) await view(b,{page,motion:'no-preference'},size,'',async p=>{
      const [w,h]=size.split('x').map(Number), shot=async label=>cells.push([label,(await p.screenshot({timeout:30000})).toString('base64'),wide]);
      await p.waitForTimeout(500); await shot('0.5 s'); await p.waitForTimeout(3300); await shot('4 s');
      const tall=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight), n=tall>40 ? Math.min(6,Math.ceil(tall/h)) : 0;
      await p.mouse.move(w/2,h/2);
      for (let i=1;i<=n;i++) {
        const left=tall*i/n-await p.evaluate(()=>scrollY);
        for (let k=0;k<10;k++) { await p.mouse.wheel(0,left/10); await p.waitForTimeout(50) }
        await p.waitForTimeout(700); await shot(Math.round(100*i/n)+'%');
      }
    });
    await board(b,cells,file,false);
    return file;
  });
}
const colours=new Map();
function contrast(fg,bg) {
  const pair=[fg,bg], unknown=pair.filter(c=>!ink.parse(c) && !colours.has(c));
  if (unknown.length) {
    eyes(); flush();
    child([__filename,'--css'],json(unknown)).forEach((rgb,i)=>colours.set(unknown[i],rgb));
  }
  const [front,back]=pair.map(c=>ink.parse(c)||colours.get(c)), base=ink.composite(back,ink.parse('white'));
  return ink.contrast(ink.composite(front,base),base);
}
async function cssColours(b) {
  const p=await b.newPage({offline:true});
  return p.evaluate(list=>list.map(css=>{
    if (!CSS.supports('color',css) || /var\(/i.test(css)) throw Error('Invalid colour: '+css);
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.fillStyle=css; ctx.fillRect(0,0,1,1);
    const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
    return [r,g,b,a/255];
  }),JSON.parse(utf(0)));
}
// A call nobody waited for or returned still has to finish and say where its picture lies.
const shown = fn => (...a) => last=fn(...a).then(file=>{ seen.push([file,fn.name]); return file });
function answer(value) {
  const raw=typeof value==='string', s=raw?value:json(value??null);
  if (s.length<=5800) return s;
  if (raw) return s.slice(0,5700)+'… ['+(s.length-5700)+' characters cut]';
  const {plain,push,need,...rest}=value,preview=plain ? json(rest) : s;
  let n=5500, out;
  do { out=json({cut:preview.length-n+' JSON characters',state:value.state,sheet:value.sheet,file:value.file,plain,push,need,hidden:value.hidden,preview:preview.slice(0,n)}); n-=250 } while (out.length>5800 && n>=0);
  return out.length<=5800?out:json({cut:s.length+' JSON characters'});
}
async function main([folder,...args]) {
  if (folder==='--css') return json(await browser(cssColours));
  fresh=args[0]==='--new'; if (fresh) args.shift();
  if (!folder || args.length>1 || args[0]?.startsWith('--')) fail('node mega.cjs FOLDER [--new] [PROGRAM.js]');
  code=utf(args[0]||0);
  // A lost letter leaves a ? inside a word or alone between spaces, and only in quoted text: a ? b : c and page.html?x=1 are code.
  const lost = s => !/[=/]/.test(s) && /\?[a-z]|(^|\s)\?(\s|$)/i.test(s.slice(1,-1));
  if (/[\0\uFFFD]/.test(code) || !args.length && !/[^\x00-\x7F]/.test(code) && (code.match(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g)||[]).some(lost))
    fail('Possible encoding loss (?). Use a UTF-8 program file or set $OutputEncoding to UTF-8 and include // ố');
  folder=keep.place(folder)||fail('No such folder: '+folder); process.chdir(folder);
  if (/(^|[\\/])(\.mega|node_modules)([\\/]|$)/i.test(process.cwd())) fail('Protected folder');
  for (const file of [before,memory,own,mine,journal,desk,keep.LOCK]) safe(file,true);
  const program=code; code=sha(code);
  recover();
  if (exists(before)) {
    const age=Math.max(0,Math.floor((Date.now()-stat(before).birthtimeMs)/60000))+' min old';
    console.error(fresh ? 'New job, the last originals ('+age+') are kept in '+kept : 'Continuing with the originals in '+before+', '+age);
  }
  ours=fresh || !exists(mine) ? {} : load(mine);
  asked=fresh ? [] : exists(own) ? load(own) : null;
  const api={find,read,edit,write,film,step,tryout,old,looks:shown(looks),strip:shown(strip),measure:(...a)=>last=measure(...a),contrast,undo,process:undefined,console:{log(){},error(){},warn(){}}};
  const AsyncFunction=(async()=>{}).constructor;
  const value=await new AsyncFunction(...Object.keys(api),'"use strict";\n'+program)(...Object.values(api));
  const result=await Promise.resolve(last).catch(e=>{ if (value===undefined) throw e });
  const out=answer(value===undefined ? result : value);
  flush();
  const open=[...failed.values()].includes(true);
  if (open) process.exitCode=1;
  free=undone || !open && ended;
  return out;
}
// A picture or report the program did not return, or could not because it stopped halfway, is named all the same.
// The project is handed back only after the answer is out: a kill before that is told at the next start.
const paths = out => { for (const [file,what] of seen) if (!out.includes(file)) console.error(what+': '+file) };
main(process.argv.slice(2)).then(out=>{paths(out);process.stdout.write(out+'\n'+(next ? next+'\n' : ''),()=>leave(free))}).catch(e=>{try { leave() } catch {} console.error(answer(String(e.message||e)));paths('');process.exitCode=2});

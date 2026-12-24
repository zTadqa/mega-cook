// node tests/mega.test.cjs  •  real shells, temporary projects and one Edge at a time
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const {spawnSync}=require('node:child_process'), edge=require('../scripts/edge.cjs'), t=require('../scripts/tryout.cjs');
const start=Date.now(), box=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'mega-code-')));
const script=require.resolve('../scripts/mega.cjs'), win=process.platform==='win32';
let root=path.join(box,'tiệm bánh');
const file=f=>path.join(root,f), get=f=>fs.readFileSync(file(f),'utf8'), has=f=>fs.existsSync(file(f));
function put(f,s) { fs.mkdirSync(path.dirname(file(f)),{recursive:true}); fs.writeFileSync(file(f),s) }
const opts={encoding:'utf8',windowsHide:true,timeout:80000};
const run=(input,...args)=>spawnSync(process.execPath,[script,root,...args],{...opts,input});
function ok(r) {
  assert.equal(r.status,0,String(r.error||r.stderr));
  return r.stdout.trimEnd();
}
function bad(r,re) {
  assert.equal(r.status,2,String(r.error||r.stdout));
  assert.match(r.stderr,re);
}
const call=(code,...args)=>ok(run(code,...args));
const saved=()=>JSON.parse(get('.mega/tryout.json'));
const gmail={id:'gmail',because:'ô gmail bấm vào hiện khung đen, nhìn phèn quá',do:['click #gmail'],expect:['clean #gmail']};
const add='step('+JSON.stringify(gmail)+')';
function files() {
  for (const v of [9,10]) {
    put('v'+v+'/main.css','pin\npin '+v);
    put('v'+v+'/SPEC.md','Giữ pin');
  }
  put('node_modules/x/x.md','pin'); put('.agents/skills/x/SKILL.md','pin');
  const hits=JSON.parse(call('return find(/pin/g)'));
  assert.deepEqual(hits.map(x=>[x.file,x.line]),[['v10/SPEC.md',1],['v9/SPEC.md',1],['v10/main.css',1],['v10/main.css',2]]);
  assert.equal(hits.at(-1).text,'pin 10');
  for(const ext of ['md','txt'])put('DS.'+ext,'Lan 0901234567\nBa 0901234567\nVi 0901234567\nLan khác');
  assert.deepEqual(JSON.parse(call('return find(/Lan|Ba |Vi /)')).map(h=>h.line),[4,4],'find prints contact lists');
  assert.equal(call('return read("v9/main.css",2,2)'),'pin 9');

  const orig='\uFEFFđầu\r\nTiệm bánh\r\nMây\r\nchốt\n'.normalize('NFD'), f='gốc/a.txt';
  put(f,orig);
  const change='edit("gốc/a.txt","Tiệm bánh\\nMây","Bến mới\\n$&")';
  bad(run(change+';write("fresh","x");'+add+';edit("gốc/a.txt","Bến mớii","x")','--new'),/edit #2.*gốc.*0 matches.*line 2.*Bến mới/);
  assert.equal(get(f),orig); assert(!has('.mega')&&!has('fresh'));
  bad(run('edit("v10/main.css","pin","x")'),/#1.*2 matches.*line 1.*pin/);
  bad(run('write("v9/main.css","replace")'),/new/);
  bad(run('write("x","a");write("x","b")'),/new/);
  bad(run('write("x","a");write("x/b","b")','--new'),/folder/);
  bad(run('write("x","a");throw Error("stop")','--new'),/stop/);
  assert(!has('x')&&!has('.mega'));
  const result=JSON.parse(call(change+';write("new/page","v1");edit("new/page","v1","v2");'+add+';return [read("gốc/a.txt"),read("new/page")]','--new'));
  const changed=orig.replace('Tiệm bánh\r\nMây'.normalize('NFD'),()=> 'Bến mới\r\n$&'.normalize('NFD'));
  assert.deepEqual(result,[changed,'v2']); assert.equal(get(f),changed); assert.equal(get('new/page'),'v2');
  assert.equal(get('.mega/before/'+f),orig); assert.deepEqual(saved(),[gmail]);
  const follow=run('edit("gốc/a.txt","Bến mới","đã đổi");edit("new/page","v2","v3");return "OK"');
  assert.equal(ok(follow),'OK'); assert.match(follow.stderr,/before, \d+ min old/);
  assert.equal(get('.mega/before/'+f),orig);
  bad(run(change,'--new'),/0 matches/); assert.equal(get('.mega/before/'+f),orig);
  bad(run('step('+JSON.stringify({...gmail,because:'overwrite'})+')','--new'),/already saved/);
  bad(run('step({id:"invalid"})'),/Invalid step/);
  bad(run('undo();throw Error("cancel")'),/cancel/); assert.equal(get('new/page'),'v3');
  call('undo()'); assert.equal(get(f),orig); assert(!has('new/page')); assert.deepEqual(saved(),[gmail]);
  call(change); call('edit("gốc/a.txt","Bến mới","Mận");step({id:"more",because:"kiểm",do:[],expect:["visible nav"]})','--new');
  assert.equal(get('.mega/before/'+f),changed); assert.deepEqual(saved().map(x=>x.id),['gmail','more']);
  assert(fs.readdirSync(file('.mega')).some(d=>d.startsWith('before-') && has('.mega/'+d+'/'+f) && get('.mega/'+d+'/'+f)===orig),'the last originals are gone');
  call('undo()'); assert.equal(get(f),changed); assert.equal(saved().length,2);
  put('text.txt','Dòng\nổn\n');
  call('edit("text.txt","ổn","mới")'.normalize('NFD'),'--new');
  assert.equal(get('text.txt'),'Dòng\nmới\n'); assert(!has('.mega/before/'+f));
  put('bom','\uFEFFBản cũ\r\n');
  call('edit("bom",read("bom"),read("bom").replace("cũ","mới"))');
  assert.equal(get('bom'),'\uFEFFBản mới\r\n');

  const outside=path.join(box,'outside'); fs.mkdirSync(outside);
  fs.symlinkSync(outside,file('linked'),win?'junction':'dir');
  fs.writeFileSync(path.join(outside,'target'),'safe'); fs.linkSync(path.join(outside,'target'),file('hard'));
  for (const f of ['../escape','..\\escape',path.join(outside,'bad'),'.mega/other','nested/.MEGA/x','node_modules/x/a','x/NODE_MODULES/a','.agents/skills/x/new','linked/bad','text.txt:ads'])
    bad(run('write('+JSON.stringify(f)+',"oops")'),/Protected|Linked/);
  for (const [f,token] of [['hard','safe'],['.mega/tryout.json','gmail'],['node_modules/x/x.md','pin'],['.agents/skills/x/SKILL.md','pin']])
    bad(run('edit('+JSON.stringify(f)+','+JSON.stringify(token)+',"oops")'),/Protected|Linked/);
  bad(spawnSync(process.execPath,[script,path.resolve(__dirname,'..')],{...opts,input:'write("should-not-exist","x")'}),/Protected/);
  assert.equal(get('hard'),'safe'); assert(!fs.existsSync(path.join(box,'escape'))&&!has('linked/bad')); assert.equal(saved().length,2);
  fs.symlinkSync(outside,file('.mega/before/trap'),win?'junction':'dir');
  bad(run('write("trap/a","no")'),/Linked/); bad(run('undo()'),/Linked/);
  fs.unlinkSync(file('.mega/before/trap'));
  assert(!has('trap/a')&&!has('linked/a'));
  const nested=path.join(box,'nested'); fs.mkdirSync(nested);
  fs.symlinkSync(outside,path.join(nested,'.mega'),win?'junction':'dir');
  bad(spawnSync(process.execPath,[script,nested,'--new'],{...opts,input:'write("a","no")'}),/Linked/);
  assert.deepEqual(fs.readdirSync(outside),['target']);
  const long=call('console.log("noise");return "ờ".repeat(7000)');
  assert(long.length<6000 && /cut/.test(long) && !long.includes('noise'));
  const obj=call('return {text:"\\"".repeat(10000)}');
  assert(obj.length<6000 && JSON.parse(obj).cut);
}
function shells() {
  const s='Bến đỗ, Tiệm Bánh Mây', prog='write("letter","'+s+'");return read("letter")';
  put('../body.js','\uFEFF'+prog);
  assert.equal(call(null,path.join(box,'body.js')),s); assert.equal(get('letter'),s);
  bad(run(Buffer.from([0xc3,0x28])),/utf-?8/i);
  bad(run('write("lost","Ti?m")'),/encoding/i); assert(!has('lost'));
  const pipe='write("bash.txt","'+s+'")';
  const bash=spawnSync('bash',['-c','node "$MEGA" "$FOLDER" <<\'END\'\n'+pipe+'\nEND'],{...opts,env:{...process.env,MEGA:script,FOLDER:root}});
  if (!bash.error || bash.error.code!=='ENOENT') { ok(bash); assert.equal(get('bash.txt'),s) }
  if (win) for (const shell of ['powershell','pwsh']) {
    const test=(f,setup='')=>{
      const body=setup+'\n\'write("'+f+'","'+s+'")\' | & $env:MEGA_NODE $env:MEGA $env:FOLDER\nexit $LASTEXITCODE';
      return spawnSync(shell,['-NoProfile','-EncodedCommand',Buffer.from(body,'utf16le').toString('base64')],
        {...opts,env:{...process.env,MEGA_NODE:process.execPath,MEGA:script,FOLDER:root}});
    };
    const normal=test(shell);
    if (normal.error?.code==='ENOENT') { console.error('Not installed: '+shell); continue }
    if (normal.status===0) assert.equal(get(shell),s);
    else { bad(normal,/encoding/i); assert(!has(shell)) }
    ok(test(shell+'-utf','$OutputEncoding=[System.Text.UTF8Encoding]::new($false)'));
    assert.equal(get(shell+'-utf'),s);
  }
}
async function web() {
  root=path.join(box,'gmail');
  const old='0 0 0 3px #0b0b0b', now='0 0 0 2px #a63d2f';
  const html='<!doctype html><meta charset=utf-8><style>input{box-sizing:border-box;width:200px;height:48px;border:0;outline:none}input:focus{box-shadow:'+old+'}</style><nav>Đặt bánh</nav><input id=gmail>';
  put('index.html',html);
  const ratios=JSON.parse(call('return [contrast("black","#fff"),contrast("rgb(0 0 0 / 50%)","white"),contrast("hsl(0 100% 50%)","aliceblue"),contrast("transparent","#789")]'));
  assert.equal(ratios[0],21); assert(Math.abs(ratios[1]-3.977)<.01); assert(Math.abs(ratios[2]-3.72)<.05); assert.equal(ratios[3],1);
  // A single invocation must reproduce the old fault, fix it and leave the evidence addressable.
  const fix='edit("index.html","'+old+'","'+now+'");'+add+';const r=await tryout({quick:true,sizes:["420x500"],same:"nav"});';
  const r=JSON.parse(call(fix+'if(r.full.runs[0].steps[0].failed.length)throw Error("step");return r','--new'));
  assert.deepEqual(r.fixed,['gmail']); assert.deepEqual(r.same,['nav']); assert.deepEqual(r.broken,[]);
  assert(!r.full && path.isAbsolute(r.sheet) && !r.sheet.includes('\\') && fs.existsSync(r.sheet));
  assert.equal(JSON.parse(fs.readFileSync(r.file)).runs[0].size,'420x500');
  assert.deepEqual(saved(),[gmail]); assert.equal(get('.mega/before/index.html'),html);
  const good=get('index.html');
  const measured=JSON.parse(call('edit("index.html","200px","210px");const m=await measure("input",{do:["click #gmail"],size:"500x400",props:["box-shadow","width"]});edit("index.html","210px","200px");return m'));
  assert.equal(measured[0].w,210); assert.equal(measured[0].h,48); assert.equal(measured[0].width,'210px');
  assert.match(measured[0]['box-shadow'],/166, 61, 47/); assert.equal(get('index.html'),good);
  const sheet=call('return await looks({Đỏ:"input:focus{background:red}",Lục:"input:focus{background:lime}",Lam:\'<input id=gmail style="width:200px;height:48px;background:blue">\'},{at:"#gmail",do:["click #gmail"],sizes:["420x500","700x500"]})');
  assert(path.isAbsolute(sheet)); assert.equal(get('index.html'),good); assert.deepEqual(saved(),[gmail]);
  const sketch=(colour,more)=>'<!doctype html><meta charset=utf-8><style>body{margin:8%;background:'+colour+';font:4vmin Cambria}h1{font:14vmin/.96 Cambria}aside{float:right;width:39vw;height:39vw;background:red}hr{height:22vh;background:brown}</style>Lam Thủy'+more+'<h1>Bến<br>Không Tên</h1>Đọc thử<section>Trong góc bến<p>Đặt trước</section>';
  // Without names: the picture says A and B, twice in turned order, and only a file beside it says which is which.
  const blind=run('return await looks('+JSON.stringify({đậm:sketch('#a33',''),nhạt:sketch('#eee','<hr>')})+',{blind:true})'),said=blind.stdout.trim().split('\n');
  const key=JSON.parse(fs.readFileSync(said.at(-1).match(/: (\S*key\.json)$/)[1]));
  assert.deepEqual([Object.keys(key),Object.values(key).sort()],[['A','B'],['nhạt','đậm']]); assert(!/đậm|nhạt/.test(blind.stdout+blind.stderr));
  const wall='<!doctype html><meta charset=utf-8><style>body{margin:0;display:grid;grid-template-columns:repeat(6,1fr);font:9px Cambria}</style>'+'<i>tờ giấy</i>'.repeat(60);
  const lazy=run('return await looks('+JSON.stringify({den:sketch('navy','<aside></aside>'),van:sketch('tan','<hr>'),sach:sketch('white','')})+')');
  ok(lazy); assert.match(lazy.stderr,/den, van, sach are one layout/);
  const free=run('return await looks('+JSON.stringify({den:sketch('navy','<aside></aside>'),tuong:wall,chu:'<!doctype html><meta charset=utf-8><body style="margin:0"><h1 style="font:60vw/1 Cambria;margin:0">Bến</h1>'})+')');
  ok(free); assert.doesNotMatch(free.stderr,/one layout/);
  const png=fs.readFileSync(sheet);
  assert.equal(png.readUInt32BE(16),1500); assert(png.readUInt32BE(20)<450);
  await edge(t.playwright().chromium,async b=>{
    const c=await b.newContext({offline:true});
    try {
      const page=await c.newPage();
      const counts=await page.evaluate(async data=>{
        const img=new Image(); img.src='data:image/png;base64,'+data; await img.decode();
        const canvas=document.createElement('canvas'); canvas.width=img.width; canvas.height=img.height;
        const ctx=canvas.getContext('2d'); ctx.drawImage(img,0,0);
        const pixels=ctx.getImageData(0,0,img.width,img.height).data, hits=[0,0,0,0];
        for(let i=0;i<pixels.length;i+=4) {
          const [r,g,b]=pixels.subarray(i,i+3);
          if(r===255 && !g && !b)hits[0]++;
          if(g===255 && !r && !b)hits[1]++;
          if(b===255 && !r && !g)hits[2]++;
          if(i<4*img.width*50 && r+g+b<250)hits[3]++;
        }
        return hits;
      },png.toString('base64'));
      assert(counts.slice(0,3).every(n=>n>15000) && counts[3]>200,'two of each colour and dark labels '+counts);
    } finally { await c.close() }
  });
  // Extra-high effort: posters first, measured, one step at a time as the last thing printed, screens above the bar.
  put('.mega/new.json','{"pushed":0,"rounds":3,"stage":0}'); put('.mega/IDEAS.md','way: film');
  const strip8=w=>'<!doctype html><body style="margin:0;background:#024"><div style="position:absolute;left:0;top:0;width:'+w+'vw;height:100vh;background:#fa0"></div>';
  const lay=w=>call('return looks({a:'+JSON.stringify(strip8(w))+',b:'+JSON.stringify(strip8(w)+'<a href=#>x</a>')+'}) // ố');
  assert.match(lay(8),/ 8% 1 [^]*\nb: a menu[^]*NEXT: all of these are small/);
  assert.match(lay(60),/NEXT, step 6\./); assert.match(lay(60),/NEXT, step 7\.[^]*Step 9\./); assert(!/NEXT/.test(lay(60)),'the steps come once');
  const missing=call('return strip() // ố');
  assert.match(missing,/poster: NAME[^]*NEXT: fix these and await strip\(\) again/); assert.doesNotMatch(missing,/Weakest:/);
  for (const f of ['.mega/new.json','.mega/IDEAS.md']) fs.rmSync(file(f));
  const extra={id:'temporary',because:'thử thêm',do:[],expect:['visible #missing']};
  const failing=run('edit("index.html","Đặt bánh","Mua");const r=await tryout({quick:true,same:["nav"],sizes:"420x500",probe:['+JSON.stringify(extra)+']});return {k:r.broken.map(x=>x.kind),crop:r.sheet.replace(/[^/]+$/,r.broken[0].crop),ids:r.full.runs[0].steps.map(s=>s.id)}');
  assert.equal(failing.status,1,'the program passes the failure on'); assert.match(failing.stderr,/tryout fix: .*tryout\.json/);
  const broken=JSON.parse(failing.stdout);
  assert.deepEqual(broken.k,['step','same']); assert.deepEqual(broken.ids,['gmail','temporary']);
  assert(path.isAbsolute(broken.crop) && fs.existsSync(broken.crop)); assert.deepEqual(saved(),[gmail]);
  put('good.html','<!doctype html><nav>x</nav>'); put('bad.html','<!doctype html><nav>x</nav><img src=gone.png width=9 height=9>');
  const two=run('await tryout({page:"bad.html",quick:true,sizes:"420x500"});throw Error("stop") // ố');
  assert.equal(two.status,2); assert.match(two.stderr,/tryout fix: .*tryout\.json/,'a program that stops still says where its report is');
  const pair=run('await tryout({page:"bad.html",quick:true,sizes:"420x500"});await tryout({page:"good.html",quick:true,sizes:"420x500"}) // ố');
  assert.equal(pair.status,1,'a good page hides the bad one before it');
  const silent=run('await tryout({quick:true,sizes:"420x500"}) // ố');
  assert.equal(JSON.parse(silent.stdout).state,'quick','an awaited call without return still answers');
  assert(fs.existsSync(call('looks({A:"nav{color:red}"},{sizes:"420x500"}) // ố')),'a call nobody waited for still says where its picture is');
  call('undo()'); assert.equal(get('index.html'),html); assert.deepEqual(saved(),[gmail]);
}
// A page that changes after its full check has not been checked: no closing message, and the project stays held.
function finished() {
  root=path.join(box,'xong'); put('index.html','<!doctype html><html lang=vi><meta charset=utf-8><title>Bến</title><h1>Bến phà</h1><p>Mở cửa từ sáng</p>');
  const last=run('const r=await tryout({sizes:"420x500"});edit("index.html","Bến phà","<script>khongCo()</script>");return r'), said=JSON.parse(ok(last));
  assert.equal(said.state,'review',last.stdout); assert(!said.tell && /after the last change/.test(said.next)); assert(has('.mega/lock.json'));
  const again=JSON.parse(run('return await tryout({sizes:"420x500"}) // ố').stdout); assert.equal(again.state,'fix');
}
async function films() {
  root=path.join(box,'phim');
  fs.mkdirSync(root);
  const make='return film("ten vach-2 ruot xong")', files=['index.html','film.css','film.js'];
  for (const ids of ['a b c','a b c a','a b c 2d','a b c A','a b c x_y','a b c d e f g h i j k l m'])
    bad(run('film("'+ids+'")'),/unique ids/);
  put('film.js','keep'); bad(run(make),/new text file/);
  assert(!has('index.html') && !has('film.css')); assert.equal(get('film.js'),'keep'); fs.unlinkSync(file('film.js'));
  const note=call(make,'--new');
  assert(note.length<=700 && note.includes('--p') && files.every(has));
  bad(run(make),/index.html is there already and stays/);
  assert.deepEqual([...get('index.html').matchAll(/<section class="scene" id="([^"]+)" style="--long:2">/g)].map(m=>m[1]),['ten','vach-2','ruot','xong']);
  call('undo()'); assert(!files.some(has)); call(make,'--new');
  const html=get('index.html'), words='<div class="words">';
  const live=html.replace('<link rel="stylesheet" href="film.css">',()=>'<style>'+get('film.css')+'</style>')
    .replace('<script src="film.js"></script>',()=>'<script>'+get('film.js')+'</script>')
    .replace(words,words+'<button data-motion>Chạy</button>').replace(/(id="xong"[^]*?class="words">)/,'$1<button id=end>Xong</button>');
  await edge(t.playwright().chromium,async b=>{
    const c=await b.newContext({offline:true,reducedMotion:'reduce',viewport:{width:400,height:500},deviceScaleFactor:3});
    try {
      const p=await c.newPage();
      await p.setContent(live);
      const result=await p.evaluate(async()=>{
        const frames=[], key=document.querySelector('[data-motion]'), pressed=()=>key.getAttribute('aria-pressed');
        const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const move=async y=>{ scrollTo(0,y); await wait() };
        await document.fonts.ready; await wait();
        film({ten(p,{g,w,h,t,el}){frames.push([p,t,el.style.getPropertyValue('--p'),w,h,g.canvas.width]);return true}});
        await wait();
        for (const y of [100,200,300,400,500]) await move(y);
        const stills=frames.slice(), before=pressed();
        key.click(); await move(125);
        const on=pressed(), moving=frames.at(-1), count=frames.length;
        await wait();
        const again=frames.length>count;
        key.click(); await wait();
        const off=pressed();
        document.querySelector('#end').focus({preventScroll:true}); await wait();
        return {stills,before,on,moving,again,off,top:document.querySelector('#xong .stage').getBoundingClientRect().top};
      });
      assert.deepEqual(result.stills.map(a=>a.slice(0,3)),[[0,0,'0'],[.5,0,'0.5'],[1,0,'1']]);
      assert.deepEqual(result.stills[0].slice(3),[400,500,800]);
      assert.deepEqual([result.before,result.on,result.off],['false','true','false']);
      assert(result.again && result.moving[0]===.25 && result.moving[1]>0); assert.equal(result.top,0);
    } finally { await c.close() }
  });
  const job='.mega/new.json', sketch='<!doctype html><body style="margin:0"><div style="background:black;width:42vw;height:100vh"></div>';
  put(job,'{"rounds":3,"stage":0,"pushed":0}'); put('.mega/IDEAS.md','Why\nway: film\nposter: wall\n');
  call('return looks({wall:'+JSON.stringify(sketch)+'},{sizes:"1440x900,420x900"})');
  const posters=JSON.parse(get(job)).posters;
  assert.equal(posters.length,2);
  assert(posters.every(x=>x.name==='wall' && has(x.file) && x.share>=40 && x.edges===3));
  put(job,JSON.stringify({...JSON.parse(get(job)),yes:[{seen:'wall',posters}],posters:[...posters,...posters.map(p=>({...p,file:'.mega/later.png'}))]}));
  const draw='function paint(p,{g,w,h}){g.clearRect(0,0,w,h);g.fillRect(0,0,w*(.42-.34*p),h)}film({ten:paint,"vach-2":paint,ruot:paint,xong:paint})';
  put('index.html',html.replaceAll(words,words+'Một câu thôi').replace('</body>','<script>'+draw+'</script></body>'));
  const reel=call('return strip()');
  assert.equal(reel.match(/Screens tall 8.0. Words 3 3 3 3 3 3 3 3. Scroll changes the drawing on 4 of 7\./g)?.length,2,reel);
  assert.match(reel,/NEXT: your screens above/); assert.doesNotMatch(reel,/shrank|frozen|slides past|over 60|Weakest/);
  const ignore=['form','nav','footer','button','select'].map(k=>'<'+k+'>ignore me</'+k+'>').join('');
  put('index.html','<!doctype html><style>body{margin:0;font:16px/1.1 serif}article{height:100vh;background:linear-gradient(90deg,#aaa 20%,white 20%)}article+article{background:#444}</style><article>'+'word '.repeat(100)+ignore+'<span style="opacity:0">hidden</span></article><article>End</article>');
  const doc=call('return strip()');
  assert.match(doc,/1440x900. Screens tall 2.0. Words 100 1. Scroll changes the drawing on 0 of 1/);
  assert.match(doc,/only slides past/); assert.match(doc,/over 60 words on #1 \(100\)/);
  assert.match(doc,/first screen shrank to 20% and 3 edges from poster wall at 4\d% and 3 edges/);
  assert.match(doc,/NEXT: fix these/); assert.equal(JSON.parse(get(job)).strips,1);
  put(job,JSON.stringify({...JSON.parse(get(job)),strips:2})); put('index.html','<!doctype html><body style="height:200vh;margin:0">');
  assert.match(call('return strip()'),/is frozen[^]*NEXT: your screens above/);
}
(async()=>{
  try {
    files(); shells(); await web(); finished(); await films();
    console.log('mega ok in '+(Date.now()-start)/1000+'s');
  } finally { fs.rmSync(box,{recursive:true,force:true,maxRetries:5}) }
})().catch(e=>{console.error(e);process.exitCode=1});

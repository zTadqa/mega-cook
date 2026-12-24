'use strict';
// Only a finished, fully checked page may hand out the closing message. node tests/outcome.test.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const edge=require('../scripts/edge.cjs'),t=require('../scripts/tryout.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mega-outcome-')),here=process.cwd(),flag='.mega/new.json';
const page=(name,more='')=>{fs.writeFileSync(path.join(dir,name+'.html'),'<!doctype html><html lang=vi><meta charset=utf-8><title>Thử</title><style>body{font:18px/1.6 "Segoe UI",sans-serif;margin:24px}</style><h1>Tiệm bánh</h1><p>Mở cửa từ bảy giờ sáng.</p><button>Đặt</button>'+more);return t.source(path.join(dir,name+'.html'))};
const step={id:'dat',because:'bấm Đặt phải hiện lời cảm ơn',do:['click button'],expect:['visible #thanks']};
const pages={clean:['','complete'],font:['<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Inter">','complete'],
  script:['<script>khongCo()</script>','fix'],picture:['<img src=khong-co.png width=90 height=60 alt=Bánh>','fix'],step:['','fix',[step]],
  outside:['<img src="https://example.com/a.png" width=90 height=60 alt=Bánh>','blocked'],
  hollow:['<img src=hong.png width=90 height=60 alt=Bánh>','fix'], // the file is there and is no picture
  excuse:['<link rel=stylesheet href="https://fonts.googleapis.com/css2?family=Inter"><script>setTimeout(()=>{throw Error("Failed to fetch")},200)</script>','fix']}; // a font that stayed away is no excuse for a broken script
fs.writeFileSync(path.join(dir,'hong.png'),'khong phai anh');
async function outcomes(browser){
  const got={};
  const one=async([name,[more,,steps=[]]])=>{const out=path.join(dir,'out-'+name);fs.mkdirSync(out);got[name]=await t.run(browser,page(name,more),out,['420x900'],steps,null,6)};
  const list=Object.entries(pages);
  for(let i=0;i<list.length;i+=3)await Promise.all(list.slice(i,i+3).map(one));
  // A busy machine is still reading a picture file when the layout is looked at. Here it takes 2.5 seconds.
  const slow=require('node:http').createServer((q,r)=>q.url==='/cham.png'?setTimeout(()=>r.writeHead(200,{'content-type':'image/png'}).end('khong phai anh'),2500):r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(fs.readFileSync(path.join(dir,'clean.html'),'utf8')+'<img src=cham.png width=90 height=60 alt=Bánh>')),late=path.join(dir,'out-late');
  fs.mkdirSync(late);await new Promise(d=>slow.listen(0,'127.0.0.1',d));
  const last=t.brief(await t.run(browser,t.source('http://127.0.0.1:'+slow.address().port+'/'),late,['420x900'],[],null,6));slow.close();
  assert.equal(last.state,'fix','a picture that arrives late and is none goes unseen '+JSON.stringify([last.broken,last.unchecked]));
  for(const [name,[,want]] of list){
    const b=t.brief(got[name]);
    assert.equal(b.state,want,name+' '+JSON.stringify([b.broken,b.unchecked]));
    assert.equal(!!b.tell,want==='complete',name+': lời nhắn cuối');
    assert(b.tell||b.next,name+': phải nói làm gì tiếp');
  }
  assert.match(t.brief(got.outside).unchecked[0],/example\.com/);
  // A step that never failed before proves nothing, and the message must not claim it.
  const kept=t.brief({...got.clean,fixed:['a'],unproven:['b']});assert.match(kept.tell,/“b”.*chưa/);assert.deepEqual(kept.unproven,['b']);
  assert(got.clean.layout.length && got.clean.layout.every(x=>Array.isArray(x.findings)),'bản đầy đủ giữ từng chỗ');
  // Opened by a double click, module scripts, fetch and the pixels of a picture are refused. A letter file asked for early, or a program from the web that stays away, spoils nothing.
  fs.writeFileSync('a.js','document.title="x"');fs.writeFileSync('that.png',Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64'));
  const hand=async more=>(await t.byHand(browser,page('tay',more).file,'420x900')).length>0;
  for(const more of ['<script type=module src=a.js></script>','<script>fetch("a.js").catch(()=>{})</script>','<canvas></canvas><script>const i=new Image;i.onload=()=>{const c=document.querySelector("canvas").getContext("2d");c.drawImage(i,0,0);c.getImageData(0,0,1,1)};i.src="that.png"</script>'])
    assert(await hand(more),'works only behind an address, and nobody says so: '+more);
  for(const more of ['<script src=a.js></script><img src=that.png alt=x>','<link rel=preload href=a.ttf as=font crossorigin>','<script src="https://example.com/x.js"></script><script>gsap.to("x")</script>'])
    assert(!await hand(more),'blamed for nothing: '+more);
  // A quick look is a hint: clean or not, it never ends the job, and it says what it left out.
  const quick=await t.run(browser,page('clean'),dir,['420x900','1440x900'],[],null,0,true),q=t.brief(quick);
  assert.equal(q.state,'quick');assert(!q.tell && q.unseen.includes('1440x900') && q.unseen.length>2);
  // A new page also owes the idea, the yes and, the deep way, a measured poster.
  assert.equal(t.brief({...got.clean,tells:Array.from({length:10},(_,i)=>({kind:'k'+i,sentence:'Một dấu hiệu quen thuộc số '+i}))}).hidden.plain,6);
  const done={...got.clean,tells:[]},say=job=>{fs.writeFileSync(flag,JSON.stringify({pushed:3,rounds:3,...job}));return t.brief(done)};
  fs.mkdirSync('.mega');fs.writeFileSync('poster.png','x');
  const notes=n=>fs.writeFileSync('.mega/IDEAS.md','poster: a\n'+'5% | Bến\n'.repeat(n)),posters=['1440x900','420x900'].map(size=>({name:'a',size,file:'poster.png'}));
  notes(2);assert.deepEqual(say({posters}).need.map(x=>x.split(':')[0]),['ideas','approval']);
  notes(8);
  const no=say({posters});assert.equal(no.state,'review');assert(!no.tell && fs.existsSync(flag));assert.match(no.need.join(),/^approval: .*--ok/);
  const bare=say({ok:'được, làm đi'});assert.equal(bare.state,'review');assert(!bare.tell && /^poster/.test(bare.need.join()));
  assert(!t.brief({...done,lost:['x']}).tell && fs.existsSync(flag),'thiếu bằng chứng thì chưa xong');
  const half=say({ok:'được, làm đi',posters:posters.slice(0,1)});assert.equal(half.state,'review');assert.match(half.need.join(),/^poster: .*420x900/,'điện thoại chưa có hình nào được đo');
  // The sketch they chose is never thrown away again, not even where the page looks like others there.
  const chosen=pushed=>{fs.writeFileSync(flag,JSON.stringify({rounds:3,pushed,posters,ok:'ưng',yes:[{stop:'sketch',seen:'a'}]}));return t.brief({...done,tells:[{kind:'split',sentence:'Chữ bên trái, hình bên phải'}]}).push};
  for(const pushed of [0,1])assert(/sketch a/.test(chosen(pushed)) && !/[Tt]hrow|draw it again/.test(chosen(pushed)),chosen(pushed));
  say({posters});
  const ok=spawnSync(process.execPath,[path.join(__dirname,'../scripts/look.cjs'),'.','--ok','được, làm đi'],{encoding:'utf8'});
  assert.equal(ok.status,0,ok.stderr);
  const end=t.brief(done);assert.equal(end.state,'complete');assert(end.tell && !fs.existsSync(flag));
  assert.equal(spawnSync(process.execPath,[path.join(__dirname,'../scripts/look.cjs'),'.','--ok','ừ']).status,2,'không có việc nào đang mở');
}
function crowded(){
  const fault=(kind,i)=>({kind,size:'420x900',sizes:['420x900'],place:'Một chỗ có tên khá dài số '+i,places:['a'],more:0,sentence:'Câu nói rõ chuyện gì hỏng ở chỗ này, dài như câu thật. '.repeat(2),crop:'01.png'});
  const report={runs:[],outside:[],skipped:Array.from({length:12},(_,i)=>'bỏ qua '+i),check:Array(11).fill('c'),unsure:4,broken:Array.from({length:35},(_,i)=>fault('step',i)),look:[fault('cut',1)]},b=t.brief(report);
  assert(JSON.stringify(b).length<5600);
  assert.equal(b.broken.length+b.hidden.broken,35);assert.equal(b.look.length+b.hidden.look,1);
  const long=t.brief({...report,broken:report.broken.map(x=>({...x,sentence:'dài '.repeat(900)}))});
  assert(JSON.stringify(long).length<5800 && long.hidden.broken>0,'câu quá dài không được đẩy mất con số');
  assert.deepEqual([b.hidden.skipped,b.hidden.check,b.hidden.unmeasured],[4,3,4]);
}
(async()=>{
  try{
    process.chdir(dir);
    crowded();
    await edge(t.playwright().chromium,outcomes);
    // Asked of a page being made new. One that was there before may have its server elsewhere.
    page('tay','<script type=module src=a.js></script>');fs.mkdirSync('.mega',{recursive:true});fs.writeFileSync(flag,'{}');
    const whole=out=>spawnSync(process.execPath,[path.join(__dirname,'../scripts/tryout.cjs'),'tay.html',out,'--sizes','420x900'],{encoding:'utf8'}).stdout;
    assert.match(whole('out-tay'),/"kind":"double"/);fs.rmSync(flag);assert(!/"kind":"double"/.test(whole('out-cu')),'an older page is blamed');
    console.log('outcome ok');
  }finally{process.chdir(here);fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})}
})().catch(e=>{console.error(e);process.exitCode=1});

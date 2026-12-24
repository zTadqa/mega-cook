'use strict';
// One short command must prove the old version had the fault and the new one has not, say what else changed,
// draw both side by side and remind the agent how to speak to the user.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mega-before-')),put=(f,t)=>{fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});fs.writeFileSync(path.join(dir,f),t)};
const css=(ring,more='')=>`body{font:18px "Segoe UI";margin:40px}input{border:1px solid silver;outline:none;font:inherit}#mail:focus{${ring}}p{color:#333}${more}`;
put('index.html','<!doctype html><meta charset=utf-8><link rel=stylesheet href=css/a.css><style>@keyframes a{from{opacity:0}}h1{animation:a 1.1s both}</style><h1>An</h1><input id=mail><input id=other><button>Go</button><p class=note>Dòng một</p><p>Dòng hai</p>');
put('css/a.css',css('border-color:#a63d2f','.note{color:#0a5;position:relative;left:9px}'));
put('.mega/before/css/a.css',css('box-shadow:0 0 0 3px #0b0b0b'));
const step=(id,sel,size)=>({id,because:'bấm vào '+id,...(size&&{size}),do:['click '+sel],expect:['clean '+sel]});
const run=(...a)=>{
  const r=spawnSync(process.execPath,[path.join(__dirname,'../scripts/tryout.cjs'),'index.html',...a],{cwd:dir,encoding:'utf8'});
  assert(r.stdout.trim(),r.stderr);return {code:r.status,...JSON.parse(r.stdout)};
};
const quick=['--before','.mega/before','--quick'];
try{
  const saved=fs.readFileSync(path.join(dir,'index.html'));
  const drawer=(price,extra)=>'<!doctype html><b class="gia dem">20k</b><div hidden><b class=gia>'+price+'</b><b id=cu>10k</b>'+extra+'</div>';
  put('.mega/before/index.html',drawer('20k',''));put('index.html',drawer('90k','<b class=dem></b>'));
  const hidden=run('drawer',...quick,'--sizes','420x900','--same','.gia, .dem, #cu');
  assert.deepEqual(hidden.same,['#cu'],'closed drawer price or count went unchecked');
  assert.deepEqual(hidden.broken.map(x=>x.place),['.gia','.dem']);
  const attrs=['value','src','srcset','href','alt','placeholder'],fields=v=>drawer('20k','<i class="'+v+'" id="'+v+'" style="color:'+v+'"></i>'+attrs.map(k=>'<span class="'+k+'"><input '+k+'="'+v+'"></span>').join(''));
  put('.mega/before/index.html',fields('red'));put('index.html',fields('blue'));
  const values=run('values',...quick,'--sizes','420x900','--same','i,'+attrs.map(k=>'.'+k).join(','));
  assert.deepEqual(values.same,['i'],'hidden attributes went unchecked');
  put('index.html',saved);fs.rmSync(path.join(dir,'.mega/before/index.html'));
  put('.mega/tryout.json',JSON.stringify([step('gmail','#mail'),step('khác','#other')]));
  const good=run(...quick);
  assert.equal(good.code,0,JSON.stringify(good.broken));
  assert.deepEqual(good.fixed,['gmail'],'bản cũ hỏng, bản mới hết thì phải được kể ra');
  assert.deepEqual(good.changed,['chỗ đứng: Dòng một','màu chữ: Dòng một'],'kể đúng những gì đã đổi lúc trang đứng yên');
  const png=fs.readFileSync(good.sheet);
  assert(path.isAbsolute(good.sheet)&&good.sheet.includes('/.mega/run-1/'),'tự đặt chỗ lưu');
  assert(png.readUInt32BE(16)<=1560&&png.readUInt32BE(20)>500&&png.length<900000,'một tờ ảnh vừa mắt '+png.readUInt32BE(16)+'x'+png.readUInt32BE(20));
  if(process.env.KEEP)fs.copyFileSync(good.sheet,process.env.KEEP);
  put('.mega/tryout.json',JSON.stringify([step('khác','#other')]));
  const vague=run(...quick);
  assert.equal(vague.code,1);assert.equal(vague.broken[0].kind,'unproven','bước chưa từng hỏng thì không chứng minh được gì');
  assert(vague.sheet.includes('run-2'));
  // A wish has no fault to prove. What must stay is compared pixel by pixel.
  const wish=run(...quick,'--same','button, #other');
  assert.equal(wish.code,0,JSON.stringify(wish.broken));assert.deepEqual(wish.same,['button','#other']);
  const slip=run(...quick,'--same','button, .note, #gone');
  assert.deepEqual([slip.code,slip.same,slip.broken.map(x=>x.kind+' '+x.place)],[1,['button'],['same .note','same #gone']],'đổi hoặc không thấy thì phải kêu');
  // A full look at one size, a remembered step at another size still runs.
  put('.mega/tryout.json',JSON.stringify([step('gmail','#mail','800x600')]));
  const full=run('OUT','--sizes','420x900','--before','.mega/before');
  assert.equal(full.code,0,JSON.stringify(full.broken));assert.deepEqual(full.fixed,['gmail']);assert.equal(full.state,'complete');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'OUT/tryout.json'))).runs.map(x=>[x.size,!!x.opening]),[['420x900',true],['800x600',false]]);
  assert(full.tell.includes('index.html)')&&/lời thường/.test(full.tell),full.tell);
  // The menu is the same at both sizes, so a full run without any step has to say so. Steps of earlier jobs do not have to prove a new wish.
  put('.mega/tryout.json',JSON.stringify([step('khác','#other','420x900')]));
  const same=run('--before','.mega/before','--same','button');
  assert.deepEqual([same.code,same.same,same.reused],[0,['button'],undefined],JSON.stringify(same.broken));
  const wished=run(...quick,'--asked','[]');assert.equal(wished.code,0,JSON.stringify(wished.broken));
  // Old evidence comes back only while the old page is made of the very same files.
  const report=r=>JSON.parse(fs.readFileSync(r.file));
  assert(report(run(...quick,'--asked','[]')).reused,'trang cũ y nguyên thì khỏi mở lại');
  put('index.html',fs.readFileSync(path.join(dir,'index.html'),'utf8').replace('Go','Đi'));
  assert(!report(run(...quick,'--asked','[]')).reused,'tệp dùng chung đã đổi thì phải mở lại');
  // A file this job made was not there before: the old page must not borrow it. Theirs, which merely has no copy, it still finds.
  const look=fs.readFileSync(path.join(dir,'index.html'),'utf8'),with2=look.replace('<h1>','<link rel=stylesheet href=moi.css><link rel=stylesheet href=cua-ho.css><h1>');
  put('index.html',with2);put('.mega/before/index.html',with2);put('moi.css','button{background:#063;color:#fff}');put('cua-ho.css','button{padding:20px}');put('.mega/ours.json',JSON.stringify({'moi.css':'x','css/a.css':'y'}));
  const borrowed=run(...quick,'--same','button, h1');
  assert.deepEqual(borrowed.same,['h1'],'bản cũ mượn tệp vừa tạo');assert(borrowed.changed.includes('nền: Đi') && !borrowed.changed.some(x=>/kích thước/.test(x)),JSON.stringify(borrowed.changed));
  fs.rmSync(path.join(dir,'.mega/ours.json'));
  // The same place, however often it is on the page. Too many to look at is said, never taken for the same.
  const list=(n,last)=>'<!doctype html><meta charset=utf-8><style>b{display:block;width:90px;height:22px}</style>'+Array.from({length:n},(_,i)=>'<b class=gia>'+(i===n-1?last:'20.000')+'</b>').join('');
  put('.mega/before/index.html',list(21,'20.000'));put('index.html',list(21,'90.000'));
  assert.deepEqual(run(...quick,'--same','.gia').same,[],'giá thứ 21 đổi mà không ai thấy');
  put('.mega/before/index.html',list(70,'20.000'));put('index.html',list(70,'90.000'));
  const many=run(...quick,'--same','.gia');assert(!many.same.length && report(many).lost.some(x=>/70/.test(x) && /\.gia/.test(x)),JSON.stringify(many));
  // Another ground around a place is no change of the place: not in the row below a menu 57.2 px high, not at round corners. Seen through it, it is one. So is its shadow.
  const ground=(c,shadow)=>`<!doctype html><meta charset=utf-8><style>*{transition:all .2s}body{margin:0;background:${c};font:17px/1.6 "Segoe UI"}nav{padding:14px;height:28.2px;background:#f7f0e3;border-bottom:1px solid #dccbb0}.the,.bong{margin:20px;padding:20px;border-radius:14px;background:#fffaf0}.bong{box-shadow:0 2px 6px ${shadow}}.trong{padding:9px}</style><nav>Trà</nav><div class=the>Lài</div><div class=the>Sen</div><div class=bong>Giá</div><div class=trong>&nbsp;</div><div class=cuoi style="background:#fff;margin-top:${shadow==='#0003'?0:7}px">Hết</div>`;
  put('.mega/before/index.html',ground('#f7f0e3','#0003'));put('index.html',ground('#12332a','#0009'));
  const around=run(...quick,'--asked','[]','--same','nav, .the, .bong, .trong, .cuoi');
  assert.deepEqual([around.same,around.broken.filter(x=>x.kind==='same').map(x=>x.place)],[['nav','.the'],['.bong','.trong','.cuoi']],JSON.stringify(around));
  assert.deepEqual(around.broken.filter(x=>/chỗ đứng/.test(x.sentence)).map(x=>x.place),['.cuoi'],'chỉ bị đẩy đi thì nói là bị đẩy đi');
  put('index.html',look);
  // An old page that could not be seen whole proves nothing about the new one.
  put('.mega/before/index.html',fs.readFileSync(path.join(dir,'index.html'),'utf8')+'<script src="https://cdn.example.com/x.js"></script>');
  const blind=run(...quick,'--asked','[]');
  assert(report(blind).lost.some(x=>/^Bản cũ.*cdn\.example/.test(x)),'thiếu bằng chứng của bản cũ phải được nói ra');
  const help=spawnSync(process.execPath,[path.join(__dirname,'../scripts/tryout.cjs')],{cwd:dir,encoding:'utf8'});
  assert.equal(help.status,2);assert(/--before/.test(help.stderr)&&/sheet/.test(help.stderr),'gõ không tham số thì hiện cách dùng');
  console.log('before ok');
}catch(e){console.error(e.message);process.exitCode=1}
finally{fs.rmSync(dir,{recursive:true,force:true})}

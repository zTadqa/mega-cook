'use strict';
// Pages as real projects serve them: a nested route behind a server, a sign-in, a phone keyboard, the back button, a 3D scene cut off.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const S=path.join(__dirname,'../scripts'),box=fs.mkdtempSync(path.join(os.tmpdir(),'mega-real-')),servers=[];
const head='<!doctype html><html lang=vi><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Quán</title><style>body{font:18px/1.6 "Segoe UI";margin:0 20px}nav a{margin-right:20px}input,button{font:inherit;padding:10px;display:block;margin:10px 0}</style>';
// One page for every address, as Vite, Next and the like do it, with live reload and a drawing of the route in the browser.
const app=v=>head+`<nav><a href="/">Trang đầu</a><a href="/thuc-don/pho">Phở bò</a></nav><main id=o></main><script type=module>
new EventSource('/live');
const o=document.querySelector('#o'),show=()=>{const m=location.pathname.match(/^\\/thuc-don\\/(.+)/);o.innerHTML=m?'<h1>Món '+m[1]+'</h1><p>${v>1?'Nấu mười hai tiếng':'Nấu tám tiếng'}</p><button id=dat>Đặt món</button><p id=xong hidden>Đã đặt</p>':'<h1>Quán Mây</h1>';
document.querySelector('#dat')?.addEventListener('click',()=>{${v>1?"document.querySelector('#xong').hidden=false":''}})};
document.querySelector('nav').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();history.pushState(0,'',a.href);show()}};onpopstate=show;show();</script>`;
const wall=head+'<h1>Đăng nhập</h1><form method=post action=/vao><input id=ten name=ten aria-label=Tên><input id=mk name=mk type=password aria-label="Mật khẩu"><button id=vao>Vào</button></form>';
const serve=v=>new Promise(done=>{
  const s=http.createServer((q,r)=>{
    const {pathname}=new URL(q.url,'http://x'),html=t=>r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(t);
    if(pathname==='/live')return void r.writeHead(200,{'content-type':'text/event-stream'}).write(':\n\n');
    if(pathname==='/vao'){let b='';q.on('data',d=>b+=d).on('end',()=>r.writeHead(303,b==='ten=khach-thu&mk=bia-ra-123'?{'set-cookie':'phien=1; HttpOnly; Path=/',location:'/don-hang'}:{location:'/dang-nhap'}).end());return}
    if(pathname==='/don-hang'&&!/phien=1/.test(q.headers.cookie||''))return void r.writeHead(302,{location:'/dang-nhap'}).end();
    if(pathname==='/don-hang')return html(head+'<h1 id=don>Đơn của khách thử</h1><p>Một tô phở</p>');
    html(['/dang-nhap','/signin','/login','/tai-khoan'].includes(pathname)?wall:app(v));
  }).listen(0,'127.0.0.1',()=>{servers.push(s);done('http://127.0.0.1:'+s.address().port)});
});
const run=(name,args,input)=>new Promise(done=>{
  const p=spawn(process.execPath,[path.join(S,name),...args],{cwd:box});let out='',err='';
  p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.stdin.end(input);
  p.on('close',code=>{let r={};try{r=JSON.parse(out)}catch{}done({code,err,...r})});
});
const steps=list=>{fs.mkdirSync(path.join(box,'.mega'),{recursive:true});fs.writeFileSync(path.join(box,'.mega/tryout.json'),JSON.stringify(list))};
const only=['--sizes','420x900'],kinds=r=>[...r.broken,...r.look].map(x=>x.kind);
const page=(good,name)=>fs.writeFileSync(path.join(box,name),head+`<h1>Xưởng gốm</h1><canvas id=binh width=380 height=${good?200:200} style="width:380px;height:200px"></canvas><div style="height:1500px"></div>
<p><a id=xem href="${name==='good.html'?'good':'bad'}-hai.html">Xem chuyện lò nung</a></p><div style="height:900px"></div>
${good?'<form onsubmit="return false"><input id=ten aria-label=Tên><button>Gửi</button></form>':'<div style="position:fixed;inset:auto 0 0;height:560px;overflow:hidden;background:#fff;padding:20px"><form onsubmit="return false"><input id=ten aria-label=Tên><div style="height:400px">Lời dặn</div><button>Gửi</button></form></div>'}
<script>${good?'':"history.scrollRestoration='manual';"}
const c=document.querySelector('#binh');function draw(){const g=c.getContext('webgl'),n=8;g.enable(g.SCISSOR_TEST);for(let i=0;i<n;i++){g.scissor(i*c.width/n,0,c.width/n,c.height);g.clearColor(i/n,1-i/n,.5,1);g.clear(g.COLOR_BUFFER_BIT)}}
draw();${good?"c.addEventListener('webglcontextlost',e=>e.preventDefault());c.addEventListener('webglcontextrestored',draw);":''}</script>`);
(async()=>{
  if(!process.env.ONLY){
  const [old,now]=await Promise.all([serve(1),serve(2)]),dish='/thuc-don/pho';
  const sent=[],reads=['graphql','search','query','filter','find','list'];
  const shop=http.createServer(async(q,r)=>{
    if(q.url==='/gio')await new Promise(d=>setTimeout(d,400)); // a slow answer: the old page is still there and sends something after the click
    if(q.method==='POST'){sent.push(q.url);return void r.end('{}')}
    r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(head+'<a href="/gio" onclick="setTimeout(()=>navigator.sendBeacon(`/tu-dang`),100)">Giỏ hàng</a><button id=luu onclick="save()">Lưu</button><script>const post=(url,body)=>fetch(url,{method:"POST",body});post("/load"+location.pathname);function save(){post("/api?f",JSON.stringify({query:"fragment a on Mon { gia } query { mon { ...a } }"}));post("/save");post("/partial",JSON.stringify({action:"publish"}).slice(0,-1));post("/api/search/save");post("/api/list",JSON.stringify({action:"publish"}));post("/api/find",JSON.stringify({data:{cmd:"delete"}}));post("/api/list?ok",JSON.stringify({op:"fetch"}));post("/api/graphql",JSON.stringify({query:"mutation { pay }"}));post("/api",JSON.stringify({query:"query { price }"}));for(const name of '+JSON.stringify(reads)+')post("/api/"+name+"/?p=1")}</script>');
  });
  await new Promise(d=>shop.listen(0,'127.0.0.1',d));servers.push(shop);
  const store='http://127.0.0.1:'+shop.address().port+'/';
  const walk=await run('tryout.cjs',[store,...only]);
  const wallAtHome=await run('tryout.cjs',[now+'/tai-khoan','--quick',...only]);
  assert(sent.includes('/load/'),'page load blocked');
  assert(sent.includes('/load/gio'),'what a page sends while it opens is blocked on the way in and back');
  assert.deepEqual([sent.filter(n=>!n.startsWith('/load/')).sort(),/Trang đòi đăng nhập/.test(wallAtHome.unchecked)],[['/api','/api?f','/api/list?ok',...reads.map(n=>'/api/'+n+'/?p=1')].sort(),true],'automatic POST or missed sign-in at the requested address');
  assert.equal(walk.state,'complete',JSON.stringify(walk.broken));
  sent.length=0;steps([{id:'lưu',because:'lưu được',do:['click #luu'],expect:['visible #luu']}]);
  await run('tryout.cjs',[store,'--quick',...only]);assert(sent.includes('/save'),'explicit POST blocked');
  steps([]);
  for(const name of ['dang-nhap','signin','login'])assert(!/Trang đòi đăng nhập/.test((await run('tryout.cjs',[now+'/'+name,'--quick',...only])).unchecked),name);
  steps([{id:'tên',because:'gõ được tên',do:[['type','#ten','An']],expect:['visible #mk']}]);
  assert(!/Trang đòi đăng nhập/.test((await run('tryout.cjs',[now+'/tai-khoan','--quick',...only])).unchecked),'a step touches that form');
  const order={id:'đặt món',because:'bấm Đặt món không thấy gì',do:['click #dat'],expect:['visible #xong']};
  steps([order]);
  const r=await run('tryout.cjs',[now+dish,'--before',old,'--same','nav',...only]);
  assert.equal(r.code,0,r.err+JSON.stringify([r.broken,r.unchecked]));
  assert.deepEqual([r.state,r.fixed,r.same],['complete',['đặt món'],['nav']]);
  assert(r.changed.some(x=>/lời chữ: Nấu mười hai/.test(x)),'kể đúng chỗ khác '+r.changed);
  assert(r.tell.includes(now+dish)&&r.byhand.length===1&&/máy chủ/.test(r.byhand));
  const png=fs.readFileSync(r.sheet);
  if(process.env.KEEP)fs.copyFileSync(r.sheet,process.env.KEEP);
  assert(png.readUInt32BE(20)<1100,'cũ và mới cùng một góc, không phải cả màn hình '+png.readUInt32BE(20));
  const m=await run('mega.cjs',['.'],`return await tryout({page:'${now+dish}',before:'${old}',quick:true,sizes:'420x900'})`);
  assert.deepEqual([m.code,m.fixed],[0,['đặt món']],m.err);
  // The new server still serves the old files, both are the same address, nobody answers.
  steps([]);
  const stale=await run('tryout.cjs',[old+dish,'--before',await serve(1),'--quick',...only]);
  assert(/y hệt nhau/.test(stale.unchecked),JSON.stringify(stale));
  assert(/cùng một địa chỉ/.test((await run('tryout.cjs',[now+dish,'--before',now,'--quick'])).err));
  const dead=await run('tryout.cjs',['http://127.0.0.1:9/a','--quick']);
  assert.deepEqual([dead.code,/Không có máy chủ/.test(dead.err)],[2,true],dead.err);
  // Behind a sign-in: said when it was not seen, seen with a made-up account, said when that does not get in.
  const shut=await run('tryout.cjs',[now+'/don-hang','--quick',...only]);
  assert(/login:true/.test(shut.unchecked),JSON.stringify(shut));
  const door=mk=>({id:'vào',login:true,because:'trang cần đăng nhập',do:[['type','#ten','khach-thu'],['type','#mk',mk],'click #vao'],expect:['visible #don']});
  steps([door('bia-ra-123'),{id:'đơn',because:'phải thấy đơn',do:[],expect:['visible #don']}]);
  const inside=await run('tryout.cjs',[now+'/don-hang','--quick',...only]);
  assert.deepEqual([inside.code,inside.state],[0,'quick'],JSON.stringify(inside));
  assert(/Trang đòi đăng nhập/.test((await run('tryout.cjs',[now+'/tai-khoan','--quick',...only])).unchecked),'sign-in form still visible after login');
  const seen=await run('mega.cjs',['.'],`return await measure('h1',{page:'${now}/don-hang'})`);
  assert.equal(seen.code,0,seen.err);
  steps([door('sai')]);
  const wrong=await run('tryout.cjs',[now+'/don-hang','--quick',...only]);
  assert(wrong.code===1&&wrong.broken.some(x=>/Đăng nhập thử/.test(x.sentence)),JSON.stringify(wrong));
  }
  if(!process.env.ONLY){
  // Clicking about by itself must not cancel, order or change anything on a server with real things in it. A step of the agent may.
  const sent=[],calls=[];
  const shop=http.createServer((q,r)=>{
    if(q.method!=='GET'){sent.push(q.method+' '+q.url);return void r.writeHead(200).end('{}')}
    r.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(head+`<h1>Đơn 12</h1><button onclick="go('POST','/huy')">Hủy đơn</button><button onclick="go('POST','/huy')">${'Hủy lịch'.normalize('NFD')}</button><button onclick="go('POST','/dat')">Đặt lại</button><button onclick="go('DELETE','/ghim')">Ghim</button><button id=xem onclick="this.textContent='Đã mở'">Chi tiết</button><p id=o></p><script>const go=(method,url)=>fetch(url,{method}).then(()=>o.textContent='xong')</script>`);
  });
  await new Promise(d=>shop.listen(0,'127.0.0.1',d));servers.push(shop);const at='http://127.0.0.1:'+shop.address().port+'/';
  steps([]);const walked=await run('tryout.cjs',[at,...only]);
  assert.deepEqual(sent,[],'tự bấm quanh mà gửi đi thật');assert.equal(walked.state,'complete',JSON.stringify([walked.broken,walked.unchecked]));
  const [tour]=JSON.parse(fs.readFileSync(walked.file)).runs;assert(tour.actions.some(a=>/#xem/.test(a)) && tour.actions.some(a=>/Ghim/.test(a)),'vẫn phải bấm quanh: '+tour.actions);
  assert(JSON.parse(fs.readFileSync(walked.file)).skipped.some(x=>/DELETE/.test(x)),'việc bị chặn phải được kể');
  steps([{id:'ghim',because:'bấm Ghim phải xong',do:['click button:nth-of-type(4)'],expect:['visible #o']}]);
  await run('tryout.cjs',[at,'--quick',...only]);assert.deepEqual(sent,['DELETE /ghim'],'bước do người viết ra thì được gửi');
  steps([]);sent.length=0;
  shop.removeAllListeners('request').on('request',(q,r)=>{
    if(q.method!=='GET')sent.push(q.url);
    r.writeHead(200,{'content-type':'text/html'}).end(head+'<a href="/more" onclick="event.preventDefault();fetch(\'/publish\',{method:\'POST\'})">More</a><canvas id=c onpointerdown="fetch(\'/drag\',{method:\'PATCH\'})"></canvas><script>c.getContext("webgl")</script>');
  });
  const auto=await run('tryout.cjs',[at,...only]);
  assert.deepEqual(sent,[],'automatic return or 3D drag wrote to the server');
  assert(JSON.parse(fs.readFileSync(auto.file)).runs[0].scene,'3D not interrupted');
  // No line out of this machine, not while signing in either and not from a plain picture of a page.
  const far=require('node:net').createServer(c=>{calls.push(1);c.destroy()});await new Promise(d=>far.listen(0,'127.0.0.2',d));servers.push(Object.assign(far,{closeAllConnections(){}}));
  const phone=`<script>try{new WebSocket('ws://127.0.0.2:${far.address().port}/')}catch{}</script>`;
  fs.writeFileSync(path.join(box,'vao.html'),head+phone+'<input id=mk type=password><button id=vao onclick="mk.remove();o.hidden=false">Vào</button><p id=o hidden>Trong</p>');
  steps([{id:'vào',login:true,because:'cần đăng nhập',do:['click #vao'],expect:['visible #o']}]);
  await run('mega.cjs',['.'],"return await measure('#vao',{page:'vao.html'}) // ố");assert.deepEqual(calls,[],'lúc đăng nhập thử vẫn gọi ra ngoài');
  const shot=await run('capture.cjs',['vao.html','chup','--widths','420','--wait','1000']);assert(fs.existsSync(path.join(box,'chup')),shot.err);assert.deepEqual(calls,[],'lúc chụp ảnh vẫn gọi ra ngoài');
  }
  if(process.env.ONLY){
  // V8.1 asked for these by hand. Only a page that has fields, links or a 3D scene pays for them.
  steps([]);
  for(const [good,name] of [[true,'good.html'],[false,'bad.html']]){
    page(good,name);fs.writeFileSync(path.join(box,name.replace('.','-hai.')),head+'<h1>Lò nung</h1>');
    const r=await run('tryout.cjs',[name,...only]),got=kinds(r).filter(k=>['keyboard','back','scene','stretched'].includes(k)).sort();
    assert.deepEqual(got,good?[]:['back','keyboard','scene'],name+r.err+JSON.stringify([r.broken,r.look,r.skipped]));
    assert.deepEqual(r.byhand.map(x=>x.split(':')[0]),['3D','Biểu mẫu'],'chỉ nhắc thử tay những gì trang này có');
    const [row]=JSON.parse(fs.readFileSync(r.file)).runs;
    assert(row.scene?.was>5&&row.actions.some(a=>/^into /.test(a)),name+' phải thật sự ngắt cảnh và bấm vào mục '+JSON.stringify(row.scene));
  }
  }
  console.log((process.env.ONLY||'real')+' ok');
})().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>{servers.forEach(s=>{s.closeAllConnections();s.close()});fs.rmSync(box,{recursive:true,force:true})});

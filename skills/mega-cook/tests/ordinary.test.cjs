'use strict';
// Ordinary pages stay quiet, certain faults get named. node tests/ordinary.test.cjs
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const edge=require('../scripts/edge.cjs'),tryout=require('../scripts/tryout.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mega-ordinary-')),size='420x900',fails=[];
const write=(name,text)=>{const f=path.join(dir,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,text);return f};
const ok=(yes,why,got)=>{console.log((yes?'đạt   ':'TRƯỢT ')+why+(yes?'':'  → '+got));if(!yes)fails.push(why)};
const kinds=list=>list.map(x=>x.kind).join(',')||'trống';
const head='<!doctype html><html lang="vi"><meta charset="utf-8"><title>Thử</title>';

// A shop page in a subfolder: shared style one level up, web font from outside, fields that clean what you type, no animation.
write('shared/site.css',`.banner{position:static!important;height:auto!important}body{font:18px/1.6 'Segoe UI',sans-serif;margin:24px}label{display:block;margin:16px 0}`);
const plain=write('shop/index.html',head+`<link rel="stylesheet" href="../shared/site.css"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">
<style>.banner{position:fixed;inset:0 0 auto;height:90px;background:#fff}</style><body><div class="banner">Thanh đầu trang</div>
<main><h1>Cửa hàng bánh</h1><p>Mở cửa từ bảy giờ sáng.</p><label>Email <input id="mail" type="email"></label><label>Điện thoại <input id="phone" type="tel" inputmode="numeric"></label></main>
<script>mail.oninput=()=>{mail.value=mail.value.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'')};phone.oninput=()=>{phone.value=phone.value.replace(/\\D/g,'')}</script>`);

// Two separate cut lines, a picture missing on disk, a dark focus frame drawn with box-shadow, a calm branch on a button's motion.
const faults=write('faults.html',head+`<style>body{font:18px/1.6 'Segoe UI',sans-serif;margin:24px}.card{height:16px;line-height:30px;overflow:hidden;width:260px;margin:40px 0}
input{border:1px solid #999}input:focus{outline:none;box-shadow:0 0 0 2px #050505}.tray{width:80px;height:80px;background:#c96;transition:transform .5s}.open .tray{transform:translateX(150px)}
@media(prefers-reduced-motion:reduce){.tray{transition:none}}</style><body><div class="card" id="mot">Dòng thứ nhất bị cắt</div><div class="card" id="hai">Dòng thứ hai bị cắt</div>
<img src="khong-co.png" width="120" height="80" alt="Bánh mì"><p><input id="ten" aria-label="Tên"></p><button onclick="document.body.classList.toggle('open')">Mở khay</button><div class="tray"></div>`);

// A dev server with live reload, no favicon, and a library from a CDN we do not fetch.
const live=head+`<style>body{font:18px/1.6 'Segoe UI',sans-serif;margin:24px}</style><body><h1>Bản đang làm</h1><p>Chữ bình thường.</p>
<script>const s=new WebSocket(location.href.replace('http','ws'));s.onclose=s.onerror=()=>console.error('[vite] failed to connect to websocket')</script>
<script src="https://cdn.jsdelivr.net/npm/three@0.170/build/three.min.js"></script><script>new THREE.Scene()</script>`;
const sockets=new Set(),server=http.createServer((q,r)=>q.url==='/'?r.end(live,'utf8'):(r.statusCode=404,r.end()));
server.on('upgrade',(q,s)=>{sockets.add(s);s.on('error',()=>{});
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+
    crypto.createHash('sha1').update(q.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n')});

(async()=>{
  const listening=await new Promise(done=>server.once('error',()=>done(false)).listen(0,'127.0.0.1',()=>done(true)));
  const here=process.cwd();process.chdir(dir);
  await edge(tryout.playwright().chromium,async browser=>{
    const go=(src,name)=>{const out=path.join(dir,'out-'+name);fs.mkdirSync(out);return tryout.run(browser,src,out,[size],[],null,6)};
    let r=await go(tryout.source(plain),'plain');
    ok(!r.broken.length,'trang bình thường không có gì hỏng',kinds(r.broken));
    ok(!r.look.some(x=>x.kind!=='value'),'trang bình thường không bắt người ta xem gì thêm',kinds(r.look));
    ok(!r.skipped.some(s=>s.includes('site.css')),'đọc được tệp ở thư mục cha',r.skipped.join(' | '));
    ok(r.outside?.includes('fonts.googleapis.com'),'nói rõ thứ bên ngoài không tải',JSON.stringify(r.outside));
    const b=tryout.brief?.(r);
    ok(b&&['reduce','no-preference'].includes(b.motion)&&Array.isArray(b.skipped)&&b.skipped.length<=8,'bản in ra có cài đặt chuyển động của máy và lý do bỏ qua',JSON.stringify(b)?.slice(0,160));

    ok(b?.tell&&!b.tell.includes('không sửa'),'trang bình thường chỉ nhắc cách viết lời nhắn, không kể lỗi còn sót',b?.tell);

    r=await go(tryout.source(faults),'faults');
    ok(!tryout.brief(r).tell&&tryout.brief(r).state==='fix','còn ảnh thiếu thì chưa có lời nhắn cuối',tryout.brief(r).tell);
    const kept=tryout.brief({...r,broken:[]}).tell;
    ok(kept?.includes('#mot'),'nhắc phải nói ra chỗ còn sót',kept);
    const cut=r.look.concat(r.broken).find(x=>x.kind==='cut');
    ok(cut?.places?.length===2,'báo đủ hai chỗ bị cắt',JSON.stringify(cut?.places||cut?.place));
    ok(r.broken.some(x=>x.kind==='missing'&&JSON.stringify(x).includes('khong-co.png')),'ảnh thiếu tệp là hỏng',kinds(r.broken));
    ok(r.look.some(x=>x.kind==='focus'),'thấy khung đen vẽ bằng box-shadow',kinds(r.look));
    if(r.runs[0].motion==='reduce')ok(r.look.some(x=>x.kind==='reduced'),'thấy nút bấm mất chuyển động vì cài đặt của máy',kinds(r.look));

    if(!listening)return console.log('BỎ QUA máy chủ thử: môi trường này không cho mở cổng');
    r=await go(tryout.source('http://127.0.0.1:'+server.address().port+'/'),'live');
    ok(!r.broken.length,'trang đang chạy thử không bị coi là hỏng',kinds(r.broken)+' '+JSON.stringify(r.broken[0]?.detail)?.slice(0,200));
    ok(r.outside?.includes('cdn.jsdelivr.net'),'nói rõ thư viện bên ngoài không tải',JSON.stringify(r.outside));
  });
  process.chdir(here);sockets.forEach(s=>s.destroy());server.close();fs.rmSync(dir,{recursive:true,force:true});
  console.log(fails.length?fails.length+' chỗ trượt':'đạt hết');process.exitCode=fails.length?1:0;
})().catch(e=>{console.error(e);process.exit(2)});

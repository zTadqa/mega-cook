'use strict';
// The right folder, the right files, and nothing written when nobody could look at it afterwards. No browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const S=path.join(__dirname,'../scripts'),box=fs.mkdtempSync(path.join(os.tmpdir(),'mega-place-'));
const run=(name,args,o={})=>{const r=spawnSync(process.execPath,[path.join(S,name),...args],{encoding:'utf8',cwd:box,...o,env:{...process.env,...o.env}});return {code:r.status,out:r.stdout,err:r.stderr}};
const put=(dir,f,t)=>{fs.mkdirSync(path.dirname(path.join(dir,f)),{recursive:true});fs.writeFileSync(path.join(dir,f),t)};
try{
  const notes=path.join(box,'notes');
  const decisions=['Đã duyệt bản C. Giữ menu và giá y nguyên','khong doi gia','duyet','giữ','giu','y nguyên','y nguyen','khóa','khoá','đồng ý','dong y','ưng','không đổi','Đã duyệt'.normalize('NFD')];
  put(notes,'nhatky.md',[...decisions,'bong bóng giun cung ứng khoan bỏng, mở bằng trình duyệt, trinh duyet Chrome, bo góc 8px, ung dung, khoa học, bỏ vào giỏ'].join('\n'));
  const said=run('look.cjs',[notes,'--find','xyz']).out;
  for(const [i,line] of decisions.entries())assert(said.includes((i+1)+': '+line+'\n'),'missed decision: '+line);
  assert(!said.includes('bong bóng'),'part of a word counted as a decision');
  // Three lines with a number or an address are a list of people. What stands around them, prices, dates and the shop's own number are facts.
  put(notes,'khach.md','# Việc\nChị Lan 0901 222 333 nợ 2 triệu\nAnh Ba (091) 233 3444\nCô Tư (+84) 93 444 5555\nGiữ giá y nguyên');
  put(notes,'mail.txt','a@abc.vn\nb@abc.vn\nc@abc.vn');
  put(notes,'tiem.md','Mở cửa 8h, gọi 0901 222 333 hoặc mai@tiem.vn\nVàng 84.000-120.000\nBạc 90.000-120.000\nĐồng 95.000 135.000\n07.12.2026 09:30 sửa\n08.12.2026 10:30 sửa\n2026-12-09 11:30 sửa');
  const brief=run('look.cjs',[notes,'work']).out;
  assert(!/Chị Lan|233 3444|@abc/.test(brief),'customer list printed in work');
  assert.equal(brief.match(/3 dòng có số điện thoại/g)?.length,2,'nobody says that lines are hidden');
  for(const fact of ['# Việc','Giữ giá y nguyên','Mở cửa 8h, gọi 0901 222 333','Vàng 84.000-120.000','Đồng 95.000 135.000','07.12.2026 09:30','2026-12-09 11:30'])assert(brief.includes(fact),'a fact is hidden: '+fact);
  const found=run('look.cjs',[notes,'--find','Mở cửa|abc|Lan']).out;
  assert(!/Chị Lan|@abc/.test(found) && found.includes('1: Mở cửa 8h') && found.includes('5: Giữ giá y nguyên'),'customer list printed in search, or its lines counted wrongly');

  // As on this PC: the real name mixes both ways of writing an accent, and a second folder looks the same.
  const real='Ta\u0300i li\u00ea\u0323u',typed=['T\u00e0i li\u1ec7u'.normalize('NFC'),'Tài liệu'.normalize('NFD'),real,'t\u00c0i li\u1ec7u'],home=path.join(box,real,'du an');
  put(home,'index.html','<h1>Tiệm</h1>');put(path.join(box,typed[0]),'web/a.txt','khác');
  const ways=typed.map(t=>path.join(box,t,'du an'));
  if(process.platform==='win32'){
    const short=spawnSync('powershell',['-NoProfile','-Command',`(New-Object -ComObject Scripting.FileSystemObject).GetFolder([IO.Path]::Combine('${box}',"Ta$([char]0x300)i li$([char]0xEA)$([char]0x323)u",'du an')).ShortPath`],{encoding:'utf8',windowsHide:true}).stdout.trim();
    assert(short,'có tên ngắn');ways.push(short);
  }
  ways.forEach((way,i)=>{
    const seen=run('look.cjs',[way]);
    assert(seen.out.includes('<h1>Tiệm</h1>'),i+' '+seen.err);
    const made=run('mega.cjs',[way,...i?[]:['--new']],{input:`write('ghi-${i}.txt','ồ');return 'xong'`});
    assert.equal(made.code,0,i+' '+made.err);
    assert(fs.existsSync(path.join(home,`ghi-${i}.txt`)),i+' ghi nhầm chỗ');
  });
  assert.deepEqual(fs.readdirSync(box).filter(n=>fs.existsSync(path.join(box,n,'.mega'))||fs.existsSync(path.join(box,n,'du an/.mega'))),[real],'chỉ một thư mục .mega');
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(path.join(home,'.mega/ours.json')))).length,ways.length,'cùng một sổ');
  assert(run('chat.cjs',[ways[0],'chào']).out.includes(encodeURIComponent(real)));
  assert(run('parts.cjs',[ways[1],'add','một','việc']).code===0 && fs.existsSync(path.join(home,'.mega/parts.jsonl')));
  assert(fs.readFileSync(path.join(box,typed[0],'web/a.txt'),'utf8')==='khác' && run('look.cjs',[path.join(box,typed[0])]).out.includes('khác'),'gõ đúng tên thư mục kia thì vào thư mục kia');
  assert.equal(run('look.cjs',[path.join(box,'không có')]).code,2);
  const src=require(path.join(S,'tryout.cjs')).source(path.join(ways[0],'index.html')+'?a=1#b');
  assert.equal(src.root,fs.realpathSync.native(home),'trang cũng tìm theo tên đúng');
  assert.equal(src.file,path.join(fs.realpathSync.native(home),'index.html'),'và link mở trang cũng vậy');
  // A folder that is still to be made stands in the parent that is there, whatever way its name was typed.
  const {room}=require(path.join(S,'keep.cjs'));
  assert.equal(room(path.join(ways[0],'mới','sâu')),path.join(fs.realpathSync.native(home),'mới','sâu'));
  assert.equal(room(ways[1]),fs.realpathSync.native(home));

  // Nothing to look at the page with: said before a single file changes.
  const lone=path.join(box,'lone'),bare={MEGA_COOK_PLAYWRIGHT:'',APPDATA:box,TEMP:box,TMP:box,PATH:path.dirname(process.execPath),Path:path.dirname(process.execPath),npm_config_prefix:box};
  put(lone,'index.html','cũ');
  const none=run('mega.cjs',[lone,'--new'],{env:bare,input:"edit('index.html','cũ','mới');return await tryout()"});
  assert.deepEqual([none.code,fs.readFileSync(path.join(lone,'index.html'),'utf8')],[2,'cũ'],none.err);
  assert(/playwright-core/.test(none.err)&&/Nothing was written/.test(none.err),none.err);
  const hid=run('mega.cjs',[lone,'--new'],{env:bare,input:"const xem=tryout;edit('index.html','cũ','mới');return await xem()"});
  assert.deepEqual([hid.code,fs.readFileSync(path.join(lone,'index.html'),'utf8')],[2,'cũ'],'gọi bằng tên khác thì vẫn phải hỏi trước: '+hid.err);
  assert.equal(run('mega.cjs',[lone,'--new'],{env:bare,input:"edit('index.html','cũ','mới')"}).code,0,'chỉ sửa chữ thì không cần trình duyệt');

  // Ordinary code is not a lost letter, a lost letter is.
  const ask=code=>run('mega.cjs',[lone],{input:code});
  assert.equal(ask("const n=1; return n>0 ? 'yes' : 'no'").out.trim(),'yes');
  assert.equal(ask("const n=1; return n?'index.html?x=1':'Sure?'").out.trim(),'index.html?x=1');
  for(const lost of ["return 's?a l?i'","return '? gmail'"])assert.equal(ask(lost).code,2,lost);

  // The old version whole, for a server of its own.
  put(lone,'src/app.js','moi');put(lone,'node_modules/x/index.js','x');put(lone,'.env','BI_MAT=1');
  const old=run('mega.cjs',[lone,'--new'],{input:"edit('src/app.js','moi','rất mới');write('src/them.js','a');return old()"}),dir=old.out.trim();
  assert.equal(dir,path.join(fs.realpathSync.native(lone),'.mega/old').replaceAll('\\','/'),old.err);
  assert.deepEqual([fs.readFileSync(dir+'/src/app.js','utf8'),fs.existsSync(dir+'/src/them.js'),fs.existsSync(dir+'/node_modules')],['moi',false,false]);
  assert(!run('look.cjs',[lone]).out.includes('.mega/old'));

  // src/ is newest, the word sits in server/. Of two versions only the newer one is searched.
  const many=path.join(box,'many');
  put(many,'server/route.js','function tinhTien(){}');put(many,'demo-v9/a.js','tinhTien cũ');put(many,'demo-v10/a.js','tinhTien');put(many,'src/App.jsx','<App/>');
  fs.utimesSync(path.join(many,'server/route.js'),1e9,1e9);fs.utimesSync(path.join(many,'demo-v9/a.js'),1e9,1e9);
  const hits=run('look.cjs',[many,'--find','tinhTien']).out;
  assert(hits.includes('server/route.js')&&hits.includes('demo-v10/a.js')&&!hits.includes('=== demo-v9/a.js'),hits);
  assert(/not searched: demo-v9\//.test(hits),hits);

  // A project that fills the output: the guide still comes, the long file is named.
  const full=path.join(box,'full');
  put(full,'a.css','a{}\n'.repeat(6200));put(full,'b.html','<p>ngắn</p>');
  const seen=run('look.cjs',[full,'work']).out;
  assert(seen.includes('# Build or fix')&&seen.includes('<p>ngắn</p>')&&/read them now: a\.css/.test(seen)&&seen.length<30000,String(seen.length));
  console.log('place ok');
}catch(e){console.error(e.stack);process.exitCode=1}
finally{fs.rmSync(box,{recursive:true,force:true})}

'use strict';
// A killed run must not block every later one, a live one must be waited for. No real browser is opened.
const assert=require('node:assert'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawn,spawnSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'edge-test-'));os.tmpdir=()=>dir;
const edge=require('../scripts/edge.cjs'),lock=path.join(dir,'mega-cook-edge.lock'),fake={launch:async()=>({close:async()=>{}})};
(async()=>{
  try{
    fs.writeFileSync(lock,String(spawnSync(process.execPath,['-e','0']).pid));
    assert.equal(await edge(fake,async()=>'chạy'),'chạy','khóa của tiến trình đã chết phải được bỏ qua');
    assert(!fs.existsSync(lock),'xong thì phải trả khóa');
    // Measured by the clock: this process can hear of the other one's end a moment after it has gone.
    const live=spawn(process.execPath,['-e','setTimeout(()=>{},1500)']),began=Date.now();fs.writeFileSync(lock,String(live.pid));
    await edge(fake,async()=>{});
    assert(Date.now()-began>1400,'phải chờ trình duyệt đang chạy');
    fs.writeFileSync(lock,'không phải số');
    await assert.rejects(edge(fake,async()=>{},300),/đang chạy/,'khóa lạ thì không được phá');
    assert(fs.existsSync(lock));
    // Eight at once over a dead owner's lock: whoever sweeps must not sweep away the next one's lock.
    const log=path.join(dir,'log'),code=`const fs=require('fs');require('os').tmpdir=()=>${JSON.stringify(dir)};const say=s=>fs.appendFileSync(${JSON.stringify(log)},s);
      require(${JSON.stringify(require.resolve('../scripts/edge.cjs'))})({launch:async()=>({close:async()=>{}})},async()=>{say('(');await new Promise(r=>setTimeout(r,60));say(')')}).catch(e=>{say(e.message);process.exit(1)})`;
    fs.writeFileSync(lock,String(spawnSync(process.execPath,['-e','0']).pid));
    await Promise.all(Array.from({length:8},()=>new Promise(done=>spawn(process.execPath,['-e',code]).on('exit',done))));
    assert.equal(fs.readFileSync(log,'utf8'),'()'.repeat(8),'mỗi lúc một trình duyệt');
    // Claude and Codex may not share a temporary folder, the browser is still one.
    fs.writeFileSync(log,'');
    await Promise.all([1,2,3].map(n=>new Promise(done=>{const own=path.join(dir,'t'+n);fs.mkdirSync(own);
      spawn(process.execPath,['-e',code.replace(JSON.stringify(dir),JSON.stringify(own))]).on('exit',done)})));
    assert.equal(fs.readFileSync(log,'utf8'),'()()()','mỗi lúc một trình duyệt, dù khác thư mục tạm');
    // A program that starts the next browser in the same breath blocks itself, so everything must be handed back before edge() returns.
    fs.rmSync(lock,{force:true});
    for(let i=0;i<6;i++){
      await edge(fake,async()=>{});
      assert.equal(spawnSync(process.execPath,['-e',code],{timeout:6000}).status,0,'lần sau phải mở được ngay');
    }
    console.log('edge ok');
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e.message);process.exitCode=1});

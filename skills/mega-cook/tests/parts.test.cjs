// node tests/parts.test.cjs  •  a job over three made-up chats survives a crash of the app: only the part that was cut off is named, and going on repeats nothing
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), os=require('node:os'), path=require('node:path'), {spawn,spawnSync}=require('node:child_process');
const script=require.resolve('../scripts/parts.cjs'), box=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'phần-'))), root=path.join(box,'dự án '+process.pid), book=path.join(root,'.mega/parts.jsonl');
const chat=(n,pid)=>({...process.env,CODEX_HOME:path.join(box,'codex'),USERPROFILE:box,HOME:box,CLAUDE_CODE_SESSION_ID:'s-'+n,CLAUDE_CODE_HOST_SESSION_ID:'local_'+n,CLAUDE_PID:String(pid)});
const call=(env,...args)=>{ const r=spawnSync(process.execPath,[script,root,...args],{encoding:'utf8',env,windowsHide:true}); assert.equal(r.status,0,r.stderr); return r.stdout };
const look=()=>{ const was=fs.readFileSync(book), out=call(chat('boss',process.pid)); assert.deepEqual(fs.readFileSync(book),was,'the look writes'); assert.deepEqual(fs.readdirSync(path.join(root,'.mega')),['parts.jsonl']); return out };
const boss=chat('boss',process.pid), work=path.join(root,'work.txt'), out=path.join(root,'astra ra.txt');
// A part of four steps. Goes on after the last one on file, like the message to it says. Dies in the middle of step HALT.
const worker=`const fs=require('fs'),{spawnSync}=require('child_process'),work=${JSON.stringify(work)},done=+process.argv[1];
const has=()=>fs.existsSync(work)?fs.readFileSync(work,'utf8'):'';
for(let i=done+1;i<5;i++){
  if(!has().includes('step '+i+'\\n'))fs.appendFileSync(work,'step '+i+'\\n');
  if(i===+process.env.HALT){process.send?.('mid');for(;;);}
  spawnSync(process.execPath,[${JSON.stringify(script)},${JSON.stringify(root)},i<4?'step':'done','ba','step '+i,'--next','step '+(i+1),'--job',${JSON.stringify(out)}],{env:{...process.env,CLAUDE_PID:String(process.pid)}});
}`;
(async()=>{
  try {
    fs.mkdirSync(root);
    const {whole}=require(script);
    fs.writeFileSync(out+'.job','x'); fs.writeFileSync(out,'half an ans'); fs.writeFileSync(out+'.end','1\n');
    assert(!whole(out),'failed exit counted as finished');
    const log=text=>JSON.stringify({type:'item.completed',item:{type:'agent_message',text}})+'\n{"type":"turn.completed"}\n';
    fs.writeFileSync(out+'.log',log('old')+'{"type":"turn.started"}\n{"type":"turn.failed"}\n');
    assert(!whole(out),'a previous turn counted as the last one');
    fs.writeFileSync(out,''); fs.writeFileSync(out+'.log',log('old')+'{"type":"turn.started"}\n'+log('xong rồi'));
    assert(whole(out),'paid answer lost from the log'); assert.equal(fs.readFileSync(out,'utf8').trim(),'xong rồi');
    fs.writeFileSync(out,'xong');assert(whole(out));assert.equal(fs.readFileSync(out,'utf8').trim(),'xong rồi','half an answer passes for the whole one in the log');
    const reader=out+'.json';
    fs.writeFileSync(reader+'.end','0');fs.writeFileSync(reader,'{"answers":');fs.writeFileSync(reader+'.log',log('{"answers":[]}'));
    assert(whole(reader));assert.equal(fs.readFileSync(reader,'utf8'),'{"answers":[]}','partial JSON ignored the completed log');
    for(const end of ['.job','.end','.log',''])fs.rmSync(out+end);
    for (const n of ['một','hai','ba']) call(boss,'add',n,'card '+n+'.md','--chat','local_'+n);
    call(chat('một',process.pid),'step','một','all of it'); call(chat('một',process.pid),'done','một','nine suites green');
    const p=spawn(process.execPath,['-e',worker,'0'],{env:{...chat('ba',0),HALT:'3'},stdio:['ignore','ignore','inherit','ipc']});
    await new Promise(d=>p.on('message',d));
    let r=look();
    assert.match(r,/^done +một: nine suites green$/m); assert.match(r,/^waiting +hai: not begun/m); assert.match(r,/^working +ba: .*finished: step 2, next: step 3$/m); assert.match(r,/Wake nobody/);
    await new Promise(d=>{ p.on('exit',d); p.kill('SIGKILL') }); // the crash
    fs.appendFileSync(book,'{"at":1,"part":"hai","state":"do'); // and half a line of another chat
    r=look();
    assert.deepEqual([...r.matchAll(/^CUT OFF +(\S+):/gm)].map(m=>m[1]),['ba']); assert.match(r,/NOW wake only ba, /); assert.match(r,/^local_ba: GO ON ba\..*Last finished step: step 2\. Next: step 3\./m);
    assert.doesNotMatch(r,/GO ON (một|hai)/); assert.match(r,/never started/);
    // The manager starts over and adds its parts once more: nothing on file is forgotten by that.
    call(boss,'add','ba','card ba.md','--chat','local_ba'); call(boss,'add','một','card một.md'); r=look();
    assert.deepEqual([...r.matchAll(/^CUT OFF +(\S+):/gm)].map(m=>m[1]),['ba'],r); assert.match(r,/^done +một: nine suites green$/m); assert.match(r,/Last finished step: step 2\. Next: step 3\./);
    // Its Codex job: cut off → go on with it, at work → wait, finished → read it. Never a second one.
    fs.writeFileSync(out+'.job','x'); assert.match(look(),/cut off: bash "[^"]+\/astra\.sh" --resume "[^"]+astra ra\.txt" goes on/);
    const codex=spawn(process.execPath,['-e','setTimeout(()=>{},20000)','--','exec','-o',out,'-']); await new Promise(d=>setTimeout(d,300));
    // Like astra.sh, leave a live process number when Windows won't show command lines.
    if (process.platform==='win32' && spawnSync('powershell',['-NoProfile','-Command','Get-CimInstance Win32_Process -Filter "ProcessId=$PID" -ErrorAction Stop'],{windowsHide:true}).status)
      fs.writeFileSync(out+'.thread','pid '+codex.pid);
    assert.match(look(),/still at work: wait/); await new Promise(d=>{ codex.on('exit',d); codex.kill() });
    fs.writeFileSync(out,'half an ans'); assert.match(look(),/cut off: bash/,'half an answer counts as the whole one');
    fs.writeFileSync(out+'.log','{"type":"thread.started"}\n{"type":"turn.completed","usage":{}}\n'); assert.match(look(),/finished and paid for: read/); fs.rmSync(out+'.log');
    fs.writeFileSync(out+'.end','0'); assert.match(look(),/finished and paid for: read/); for (const end of ['.job','.end','']) fs.rmSync(out+end);
    // Going on: from the step on file, and every step is there once.
    const last=+/Last finished step: step (\d)/.exec(r)[1]; assert.equal(spawnSync(process.execPath,['-e',worker,String(last)],{env:chat('ba',0)}).status,0);
    assert.equal(fs.readFileSync(work,'utf8'),'step 1\nstep 2\nstep 3\nstep 4\n','something was done twice or lost');
    r=look(); assert.match(r,/^done +ba: step 4$/m); assert.match(r,/Wake nobody/);
    // Finished chats are named for clearing away, once, and stay on file as the index. The manager's own chat never is.
    assert.match(r,/^ba: archive_session local_ba$/m); assert.match(r,/^một: archive_session local_một$/m);
    assert.equal(spawnSync(process.execPath,[script,root,'away','hai','x'],{env:boss}).status,2,'a part that is not done was cleared away');
    call(boss,'away','ba','work.txt'); r=look();
    assert.match(r,/^done +ba: step 4\. Chat local_ba cleared away, result: work\.txt$/m); assert.doesNotMatch(r,/archive_session local_ba/); assert.match(r,/archive_session local_một/);
    call(boss,'add','own','card','--chat','x'); assert.match(call(boss,'done','own','here'),/manager only/); assert.doesNotMatch(look(),/^own: /m);
    call(chat('ba',process.pid),'step','ba','more'); call(chat('ba',process.pid),'done','ba','again'); assert.match(look(),/^ba: archive_session local_ba$/m,'taken up again, its chat stays forever');
    // Codex tells no process, there only silence counts. A pause is over ten minutes after its hour.
    const codexEnv={...boss,CLAUDE_CODE_SESSION_ID:'',CODEX_THREAD_ID:'thread-7'};
    call(codexEnv,'step','hai','one','--next','two'); assert.match(look(),/^working +hai/m);
    const lines=fs.readFileSync(book,'utf8'), aged=min=>fs.writeFileSync(book,lines.replace(/"at":(\d+)(?=[^\n]*"did":"one")/,()=>'"at":'+(Date.now()-min*60000)));
    aged(9); assert.match(look(),/^working +hai/m); aged(11); assert.match(look(),/^CUT OFF +hai[^]*\[hai\]\(codex:\/\/threads\/thread-7\): GO ON hai/m);
    call(codexEnv,'wait','hai','the quota','--until',new Date(Date.now()+3600e3).toTimeString().slice(0,5)); assert.match(look(),/^paused +hai: until \d\d:\d\d, the quota$/m);
    assert.equal(spawnSync(process.execPath,[script,root,'step','bốn','x'],{env:boss}).status,2,'a part nobody added');
    console.log('parts ok');
  } finally { fs.rmSync(box,{recursive:true,force:true,maxRetries:5}) }
})().catch(e=>{console.error(e);process.exitCode=1});

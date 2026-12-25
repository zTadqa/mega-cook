// What a crash must not break: files written whole or not at all, one writer at a time, and who holds the project.
const fs=require('node:fs'), path=require('node:path'), {spawnSync}=require('node:child_process');
const HALF=30*60000, LOCK='.mega/lock.json';
const nap=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
// OneDrive, an editor or a virus scan may hold a file for a moment.
function patient(run,wait=10000) {
  for (const end=Date.now()+wait;;) {
    try { return run() } catch (e) { if (!['EPERM','EACCES','EBUSY'].includes(e.code) || Date.now()>end) throw e }
    nap(100);
  }
}
// A kill leaves the old file or the new one, never half of one. dir: where the half-made one lies meanwhile, same drive.
function save(file,data,dir=path.dirname(file),unchanged) {
  fs.mkdirSync(path.dirname(file),{recursive:true}); fs.mkdirSync(dir,{recursive:true});
  const part=path.join(dir,path.basename(file)+'.'+process.pid+'.part');
  try {
    fs.writeFileSync(part,data,{flush:true});
    return patient(()=>{
      // Someone may have saved while we flushed the part or waited for OneDrive.
      if (unchanged && !unchanged()) { fs.rmSync(part,{force:true}); return false }
      fs.renameSync(part,file); return true;
    });
  }
  catch (e) { fs.rmSync(part,{force:true}); throw e }
}
// seen: a moment at which this process was there. Windows hands numbers out again soon, one born later is somebody else.
function alive(pid,seen) {
  try { process.kill(pid,0) } catch (e) { if (e.code==='ESRCH') return false }
  if (!seen || process.platform!=='win32' || pid===process.pid) return true;
  const born=spawnSync('powershell',['-NoProfile','-Command',`([DateTimeOffset](Get-Process -Id ${+pid}).StartTime).ToUnixTimeMilliseconds()`],{encoding:'utf8',windowsHide:true}).stdout?.trim();
  if (!born) try { process.kill(pid,0) } catch (e) { return e.code!=='ESRCH' } // the number's new owner ended while we asked
  return !(+born>seen+1000);
}
function holder(lock) {
  try {
    const text=fs.readFileSync(lock,'utf8'), pid=Number(text), age=Date.now()-fs.statSync(lock).mtimeMs;
    if (!text && age>10000 || age>HALF) return 'dead'; // killed before it could sign, or its number belongs to somebody else by now
    if (!(pid>0)) return null; // being written, or not ours
    return alive(pid) ? pid : 'dead';
  } catch { return null }
}
// One try at a lock file that holds a process id. Clears what a killed run left behind.
function grab(lock) {
  try { fs.writeFileSync(lock,String(process.pid),{flag:'wx'}); return true } catch (e) { if (!['EEXIST','EPERM','EACCES','EBUSY'].includes(e.code)) throw e }
  // Two waiters can see the same dead owner. Only the one holding the broom looks again and sweeps, or the slower one would sweep away the faster one's new lock.
  if (holder(lock)==='dead') {
    const broom=lock+'.broom';
    try {
      fs.mkdirSync(broom);
      try { if (holder(lock)==='dead') fs.rmSync(lock,{force:true}) } finally { fs.rmdirSync(broom) }
    } catch {
      // shortcut: a sweeper killed in this very instant leaves the broom behind, ten seconds is far longer than any sweep
      try { if (Date.now()-fs.statSync(broom).mtimeMs>10000) fs.rmdirSync(broom) } catch {}
    }
  }
  return false;
}
// The folder or file they mean, however its letters were typed. Windows keeps one accent written in two ways as two names, and TAILIU~1 as a third.
// The spelling given wins where it leads all the way, otherwise the one that does. Null when none does.
function place(name) {
  const whole=path.resolve(name), {root}=path.parse(whole), parts=whole.slice(root.length).split(path.sep).filter(Boolean);
  const list=dir=>{ try { return fs.readdirSync(dir) } catch { return [] } };
  const walk=(dir,i)=>{
    if (i===parts.length) return dir;
    const want=parts[i], ways=fs.existsSync(path.join(dir,want)) ? [want] : [];
    if (/[^\0-\x7F]/.test(want)) ways.push(...list(dir).filter(n=>n!==want && n.normalize().toLowerCase()===want.normalize().toLowerCase()));
    for (const n of ways) { const hit=walk(path.join(dir,n),i+1); if (hit) return hit }
    return null;
  };
  const hit=/^[/\\]{2}/.test(whole) ? whole : walk(root,0);
  return hit && fs.existsSync(hit) ? fs.realpathSync.native(hit) : null;
}
// The same for something that may still have to be made: its nearest parent that is there, in the spelling it has.
function room(name) {
  const whole=path.resolve(name), up=path.dirname(whole);
  return place(whole) || (up===whole ? whole : path.join(room(up),path.basename(whole)));
}
// This chat. A Codex job started by a Claude chat works for that chat and counts as it.
function me({CLAUDE_CODE_SESSION_ID:session,CLAUDE_CODE_HOST_SESSION_ID:host,CLAUDE_PID:pid,CODEX_THREAD_ID:thread}=process.env) {
  if (session) return {who:'Claude',id:host||session,session,pid:+pid||undefined};
  return thread ? {who:'Codex',id:thread,session:thread} : {who:'Terminal',id:'terminal'};
}
const clock=at=>new Date(at).toTimeString().slice(0,5);
function lock(root='.') { try { return JSON.parse(fs.readFileSync(path.join(root,LOCK),'utf8')) } catch { return null } }
// The other chat that writes in this project, if there is one.
function held(root) { const l=lock(root); return l && l.id!==me().id && Date.now()-l.at<HALF ? l : null }
const naming=l=>`${l.who} chat ${l.id}, since ${clock(l.since)}, last seen ${clock(l.at)}. It is free when that chat is done, at the latest ${clock(l.at+HALF)}`;
const drop=(file,unchanged)=>patient(()=>{
  if (unchanged && !unchanged()) return false;
  fs.rmSync(file,{force:true}); return true;
});
module.exports={place,room,save,drop,patient,nap,alive,holder,grab,me,clock,lock,held,naming,LOCK};

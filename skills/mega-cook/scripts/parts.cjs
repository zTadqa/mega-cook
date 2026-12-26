// A job split over several chats, so that a crash of the app costs nothing. One file, .mega/parts.jsonl in the project: a line after every step.
// node parts.cjs FOLDER : read-only. Which part is done, waits, works, was cut off, and what to do next.
// node parts.cjs FOLDER add  PART "card or task" [--chat ID]                          the manager, for every part
// node parts.cjs FOLDER step PART "what is finished" --next "what comes" [--job OUT.txt]  the part itself, after every step (--job: OUT of astra.sh, before it starts)
// node parts.cjs FOLDER wait PART "why" --until 14:30                                 the part pauses, for a quota or for the user
// node parts.cjs FOLDER done PART "evidence"
// node parts.cjs FOLDER away PART "where the result is"                             the manager, once the part is checked and its chat cleared away: stays on file as the index
const fs=require('node:fs'), os=require('node:os'), path=require('node:path'), {spawnSync}=require('node:child_process');
const {me,alive,clock,place,room,save}=require('./keep.cjs');
const LATE=10*60000, QUIET=30*60000, book=root=>path.join(root,'.mega/parts.jsonl');
// The newest word about each part. Half a line, left by a kill, is no word.
function parts(root) {
  const all=new Map();
  if (fs.existsSync(book(root))) for (const l of fs.readFileSync(book(root),'utf8').split('\n')) {
    let r; try { r=JSON.parse(l) } catch { continue }
    if (r?.part) all.set(r.part,{...all.get(r.part),...r});
  }
  return [...all.values()];
}
const open=root=>parts(root).filter(p=>p.state!=='done').length;
// When the chat last wrote anything. Only the time of its log is looked at, never what it says.
function sign(p) {
  let at=p.at;
  const home=p.who==='Claude' ? path.join(os.homedir(),'.claude/projects') : path.join(process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),'sessions');
  if (p.session) try {
    const dirs=p.who==='Claude' ? fs.readdirSync(home).map(d=>path.join(d,p.session+'.jsonl')) : fs.readdirSync(home,{recursive:true}).filter(f=>f.endsWith(p.session+'.jsonl'));
    for (const f of dirs) at=Math.max(at,fs.statSync(path.join(home,f),{throwIfNoEntry:false})?.mtimeMs||0);
  } catch {}
  return at;
}
// Codex jobs still at work, by the OUT file they were given.
function running(out) {
  const thread=out+'.thread',stamp=fs.statSync(thread,{throwIfNoEntry:false});
  const pid=stamp && /^pid (\d+)\s*$/.exec(fs.readFileSync(thread,'utf8'));
  if (pid && alive(+pid[1],stamp.mtimeMs)) return true;
  const env={...process.env,OUT:path.basename(out)}, tail=path.resolve(out).split(path.sep).slice(-2).join('/'); // two names are enough and survive short folder names like TAILIU~1
  const r=process.platform==='win32' ? spawnSync('powershell',['-NoProfile','-Command',"[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine.Contains(' exec ') -and $_.CommandLine.Contains($env:OUT) } | ForEach-Object { $_.CommandLine }"],{encoding:'utf8',windowsHide:true,env})
    : spawnSync('ps',['-eo','args'],{encoding:'utf8'});
  const flat=s=>s.replaceAll('\\','/').normalize().toLowerCase();
  return flat(r.stdout||'').split('\n').some(l=>l.includes(' exec ') && l.includes(flat(tail)));
}
const size=f=>fs.statSync(f,{throwIfNoEntry:false})?.size;
const parse=text=>JSON.parse(text.replace(/^\uFEFF|^\s*```\w*|```\s*$/g,''));
// Whole, and not only begun: a job killed in the middle of its last write leaves half an answer behind. astra.sh asks the same.
function whole(out) {
  const end=out+'.end',log=out+'.log';
  if (!size(out+'.job') && size(end)==null && !size(log)) return size(out)!=null;
  const json=/\.json$/i.test(out);
  const valid=text=>{ try { if (json) parse(text); return true } catch { return false } };
  const before=size(out) ? fs.readFileSync(out,'utf8') : '';
  const broken=before && !valid(before);
  if (!broken && size(out) && size(end) && fs.readFileSync(end,'utf8').trim()==='0') return true;
  if (!size(log)) return false;
  let done=false,answer;
  for (const line of fs.readFileSync(log,'utf8').split('\n')) {
    let event; try { event=JSON.parse(line) } catch { continue }
    if (event?.type==='turn.completed') done=true;
    else if (['thread.started','turn.started','turn.failed','error'].includes(event?.type)) { done=false; answer=null }
    else if (event?.type==='item.completed' && event.item?.type==='agent_message') answer=event.item.text;
  }
  // Killed while it wrote its last file: what is there is only the beginning of the answer in the log.
  const start=before.replace(/\uFFFD+$/,'').trimEnd(), part=typeof answer==='string' && answer.trimEnd().length>start.length && answer.startsWith(start);
  if (done && (broken || part) && typeof answer==='string' && answer.trim() && valid(answer))
    return save(out,answer,path.dirname(out),()=>!size(out) || fs.readFileSync(out,'utf8')===before);
  return done && !broken && size(out)>0;
}
function job(out) {
  if (!out) return '';
  const S=__dirname.replaceAll('\\','/');
  if (whole(out) && size(out)) return ` Its Codex job is finished and paid for: read ${out}, never start it again.`;
  if (running(out)) return ` Its Codex job is still at work: wait for ${out}, never start it again.`;
  return size(out+'.job') ? ` Its Codex job was cut off: bash "${S}/astra.sh" --resume "${out}" goes on with it, never start it again.` : ` Its Codex job never started (${out}).`;
}
function report(root) {
  const all=parts(root), now=Date.now(), lines=[], wake=[], tidy=[];
  if (!all.length) return 'No split job here.';
  for (const p of all) {
    const seen=sign(p), ago=Math.round((now-seen)/60000), at=`last sign ${ago} min ago`, last=p.did ? `, finished: ${p.did}` : '', next=p.next ? `, next: ${p.next}` : '';
    if (p.state==='done') {
      lines.push(`done      ${p.part}: ${p.did}${p.away ? `. Chat ${p.chat} cleared away, result: ${p.away}` : ''}`);
      if (!p.away && p.session && p.chat!==me().id) tidy.push(p); // a part done in the manager's own chat leaves nothing to clear
      continue;
    }
    if (p.state==='waiting') { lines.push(`waiting   ${p.part}: not begun, ${p.task}`); continue }
    if (p.until>now) { lines.push(`paused    ${p.part}: until ${clock(p.until)}, ${p.why}`); continue }
    // The chat's own process tells at once. Without one only silence tells, and an app we cannot look into gets longer.
    const quiet=now-Math.max(seen,p.until||0);
    if (p.pid ? alive(p.pid,p.at) && quiet<QUIET : quiet<(p.who==='Other' ? QUIET : LATE)) { lines.push(`working   ${p.part}: ${at}${last}${next}`); continue }
    lines.push(`CUT OFF   ${p.part}: ${at}${last}${next}`);
    wake.push([p,`GO ON ${p.part}. You were cut off.${p.task ? ` Task: ${p.task}.` : ''}${p.did ? ` Last finished step: ${p.did}.` : ' No step was finished.'}${p.next ? ` Next: ${p.next}.` : ''}${job(p.job)} Look first at what is there already, repeat nothing that is finished.`]);
  }
  const clear=tidy.length ? ['','NOW check these reports, then clear their chats away, never one the user is talking in, and put each on file: parts.cjs FOLDER away PART "where the result is"',
    ...tidy.map(p=>`${p.part}: ${p.who==='Codex' ? `codex archive ${p.chat}` : `archive_session ${p.chat}`}`)] : [];
  if (!wake.length) return [...lines,'','Nothing was cut off. Wake nobody.',...clear].join('\n');
  return [...lines,...clear,'',`NOW wake only ${wake.map(([p])=>p.part).join(', ')}, with exactly these words. Claude: SendMessage to the id, does list_sessions show it working → leave it. Codex: the user clicks the link and sends the words. Another app: its own way to message a chat, or the user pastes the words there.`,
    ...wake.map(([p,text])=>`${p.who==='Codex' ? `[${p.part}](codex://threads/${p.chat})` : p.chat||(p.who==='Other' ? `the chat of ${p.part}` : 'no chat known, do it here')}: ${text}`),
    'To the user one line: what goes on again. Never ask them which part.'].join('\n');
}
function main([folder,what,part,text,...more]) {
  const root=folder && room(folder), flag=k=>{ const i=more.indexOf('--'+k); return i<0 ? undefined : more[i+1] };
  if (!root || !fs.statSync(root,{throwIfNoEntry:false})?.isDirectory() || what && (!['add','step','wait','done','away'].includes(what) || !part || !text?.trim())) {
    console.error('node parts.cjs FOLDER [add|step|wait|done|away PART "words" [--chat ID] [--next "words"] [--job OUT.txt] [--until 14:30]]');
    process.exit(2);
  }
  if (!what) return console.log(report(root));
  const line={at:Date.now(),part}, known=parts(root).find(p=>p.part===part);
  let chat=me();
  if (chat.who==='Terminal') chat={who:'Other',id:known?.chat}; // an app that names no chat of its own: what the manager wrote stays
  // Added a second time, by a manager who starts over: what the part has done stays on file.
  if (what==='add') Object.assign(line,known ? {at:known.at} : {state:'waiting'},{task:text},flag('chat') && {chat:flag('chat')});
  else if (what==='away') {
    if (known?.state!=='done') { console.error(`${part} is not done, its chat stays.`); process.exit(2) }
    Object.assign(line,{at:known.at,away:text});
  } else {
    const out=flag('job');
    if (!known) { console.error(`No part ${part} here, the manager adds it first.`); process.exit(2) }
    Object.assign(line,{state:what==='done' ? 'done' : 'working',chat:chat.id,who:chat.who,session:chat.session,pid:chat.pid||null,until:null,away:null,job:out ? room(out).replaceAll('\\','/') : null});
    if (what==='wait') {
      const [h,m]=(flag('until')||'').split(':').map(Number), until=new Date();
      if (!(h<24 && m<60)) { console.error('--until 14:30'); process.exit(2) }
      until.setHours(h,m,0,0); if (until<Date.now()) until.setDate(until.getDate()+1);
      Object.assign(line,{until:+until,why:text,job:known.job});
    } else Object.assign(line,{did:text,next:flag('next')||null});
  }
  fs.mkdirSync(path.join(root,'.mega'),{recursive:true});
  fs.appendFileSync(book(root),'\n'+JSON.stringify(line)+'\n',{flush:true}); // the empty line first: a torn one before it stays alone
  console.log(`On file: ${part} ${what}`+(what==='done' ? '. The report goes to the manager only. Nothing more to the user here, end your turn.' : ''));
}
module.exports={open,running,size,whole,parse};
if (require.main===module) main(process.argv.slice(2));

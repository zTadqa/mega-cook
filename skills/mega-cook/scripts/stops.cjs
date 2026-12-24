// Two answers, in their own words. Only the second opens the project for writing.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),{save,drop,held,naming,me}=require('./keep.cjs'),{wishes,hide}=require('./taste.cjs'),ways=require('./ways.cjs');
const fold=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
// What an answer in casual Vietnamese means. It is looked at as plain words with one space between them. Each word also matches typed without its accents, one with = in front only as it stands: dẹp is no đẹp.
const said=(...phrases)=>new RegExp('(?<!\\S)(?:'+phrases.join('|').replace(/(?<!\\)=?\p{L}+/gu,w=>{
  if(w[0]==='=')return w.slice(1);
  const bare=fold(w);
  return bare===w?w:`(?:${w}|${bare})`;
})+')(?!\\S)');
const NOT='không|ko|k|kg|hông|hong|hem|hok|=đừng|dung (?:lam|lay|de|co|xai|dung|hoi|bo|ve)|khỏi|chẳng|=chả|don t|not', GO='làm|vẽ|phác|triển|dựng|build|code|quất|chơi';
const ASKED='hỏi|duyệt|phác|demo|vẽ trước|xem trước|xin phép|xác nhận';
const QUESTION=said(`(?!^)(?:${NOT}|chưa|hả|hở|=à|nhỉ|chăng)(?: (?:ta|nhỉ|nhé|ha|à|vậy|thế|bạn|mày|m|trời))*$`,'là sao','sao (?:nó|nhìn|lại|mà|không)','vậy sao','tại sao','thế nào','như nào','khi nào','bao (?:giờ|h)(?! cũng)','(?:cái|bản|ý|hướng) nào','(?:làm|vẽ|có|cái|là) =gì','có nên','cho (?:t|tao|mình|tôi|tui|em|anh|chị) hỏi','(?:=bao|bao) (?:lâu|nhiêu)(?! cũng)','hay (?:là )?(?:cái|bản|ý|hướng|mẫu|số|kiểu|phương án) \\S+');
const WAIT=said('khoan','=chờ','=đợi','cho (?:chút|xíu|tí)','doi (?:chút|xíu|tí|đã|t|mai)','từ từ','chưa','để (?:(?:t|tao|mình|tôi|tui|em|anh|chị) )?(?:xem|coi|nghĩ|suy|tính|hỏi|mai|sau|tối|bữa|lát|đó|lúc|(?:cuối|đầu) (?:tuần|tháng|năm)|(?:tuần|tháng|năm) (?:sau|tới))','mai (?:tính|coi|xem|làm|nói)','lát nữa','(?:bữa|hôm|lúc) khác','tạm dừng','suy nghĩ','cân nhắc','not yet','wait','later','maybe');
const DISLIKE=said('xấu','chán','phèn','=dở','=tệ','ghét','=nhạt','=rối','sai','bỏ đi','=dẹp','hủy','ngưng','=dừng','cancel','stop','no','nope','nah','bình thường','giống ai','(?:làm|vẽ|sửa) lại','(?:sửa|đổi) đi','khác đi','(?:cái|ý|hướng|kiểu|bản|mẫu|phương án) khác','(?:nhưng|hay là|mà) thôi','^(?:(?:ừ|ờ|ok|mà) )*thôi(?: (?:khỏi|bỏ|nha|nhé|đi|vậy))*$');
const YES=said('ừ+','ừa','ừm','uh','uhm','um','=ờ','=ờm','ukm?','ok+','oke+y?','okela','oki+e?','okay','yes+','yep','yeah','go','=dạ','=vâng','được','đc','dc','duyệt','chốt','hợp','ưng','đẹp(?! hơn)','ngon','ổn','chuẩn','=xịn','đỉnh','tuyệt','thích','=mê','wow','quất','triển','nhất trí','đồng ý','chấp nhận','đúng (?:ý|gu|rồi)','hay (?:đó|á|quá|lắm|ghê|nha|rồi|nè|thật)',
  'vậy đi','tiếp tục','tiếp đi','cứ làm','làm theo',`(?:${GO})(?: \\S+){0,4} (?:đi|thử|luôn|nha|nhé|coi|tiếp|giùm)`,'(?:chọn|lấy|giữ)','(?:cái|ý|hướng|bản|số|mẫu|kiểu|phương án|ý tưởng) (?:thứ )?(?:đầu|cuối|một|hai|ba|nhất|nhì|\\d+|[a-e])','^\\d$','cho (?:làm|qua)','^cái .+ đi$','(?:=nào|gì|sao) cũng được');
const NEEDS_NOTHING=new RegExp(said(`(?:${NOT}) (?:sao|vấn đề|chê|quên)(?: =đâu)?`,`(?:${NOT}) (?:cần|phải) (?:sửa|đổi|thêm|chỉnh|làm (?:=gì|gi|thêm))(?: =?gì)?(?: thêm| nữa)?`,'(?:=nào|gì|sao) cũng được').source,'g');
// Holds the words of a yes and mostly is none: said back, laughed at, put off. Only the one who read the whole answer can tell.
const LATER='(?<!(?:hoa|cành|bông|cây|nhành) )mai|mốt|lát|(?:tối|sáng|chiều|trưa) (?:nay|mai|mốt)|(?:bữa|hôm|tuần|tháng) (?:sau|=nào|khác|tới)|cuối (?:tuần|tháng|năm)';
const DOUBT=said('=đâu(?! cũng)','(?:có|=đâu) (?:=ai |có )?(?:bảo|nói|kêu|biểu|dặn)(?! nhiêu)','ai (?:cho|bảo|kêu|nói|biểu|nhờ|khiến|dặn)','(?:chỗ|khúc|điểm) nào(?: (?:vậy|v|z|dị|thế|đâu|ta|hả|chứ|m|mày|bạn|trời|nhỉ|ha|à))*$','hồi nào','sao (?:m|mày|tự)','gì (?:nổi|mà)','hẵng (?:'+GO+')',
  `(?:${LATER})(?: \\S+){0,3} (?:hẵng|mới|rồi)`,`^(?:(?:ok|ừ|ờ|=dạ|rồi|nhưng|=à|để) )*(?:${LATER}|tối|=sáng|chiều|trưa|khuya)(?: (?:nay|nữa|t|tao|mình|tui|đi))* (?:${GO}|coi|xem|tính)`);
const MOCKED=/(?<!\S)(đẹp|dep|oke?|hợp|hop|ưng|ung|đỉnh|dinh|hay|ngon|thích|thich|ổn|xịn)(?: \S+)* \1 (?:như|nhu|tới|toi|đến|den|kiểu|kieu|với|voi)(?!\S)/; // “đẹp quá, đẹp như web bị hack”
const WAIVES=said(`(?:${NOT}|miễn)(?: cần| phải)?(?: (?!${GO})\\S+)? (?:${ASKED})`);
// Said after a yes, it takes the yes back.
const WITHDRAWN=said(`(?:${NOT}) (?:(?:cần|phải) )?(?:làm|dựng|triển|build|code)(?: (?:nữa|luôn|đâu|vội))*$`,'dung lam(?: (?:nua|luon))*$','^(?:(?:=à|=a|ừ|ờ|ok|mà) )*thôi(?: (?:khỏi|bỏ|nha|nhé|đi|vậy))*$');
const plain=words=>words.normalize().toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const SOLO=said('^(?:(?:không|thôi|=ừ|ok|=à|để|rồi) )*tự (?:làm|vẽ|dựng|code)','(?:m|mày|em|claude) tự (?:làm|vẽ|dựng|code)','(?:đừng|khỏi|không)(?: cần| có)? (?:gọi|nhờ|dùng|kêu|thuê) (?:astra|ai|codex|trợ lý|helper)');
// Asked of each clause: “chữ nhỏ quá, tự làm đi”. A visitor who draws is nobody's wish.
const solo=words=>(words||'').split(/[,.;!?\n]/).some(p=>SOLO.test(plain(p)));
function meaning(words){
  const raw=words.normalize().toLowerCase();
  if(!raw.trim())return 'empty';
  const s=plain(words), rest=s.replace(NEEDS_NOTHING,' ok ').replace(/\s+/g,' ').trim();
  if(/[?？]/.test(raw) || QUESTION.test(rest.replace(said('có gì (?:\\S+ )?(?:sửa|chỉnh|đổi|nói|báo|tính) (?:tiếp|sau|thêm|lại|nha|nhé)'),' ')) || said('(?:lúc nào|ở đâu|(?:đẹp|ưng|ổn|hợp) đâu)(?! cũng)').test(rest))return 'question';
  if(WAIT.test(rest) || said('(?:'+GO+') sau(?: khi|(?: (?:nha|nhé|đi|ha|hả|hen|nghe|vậy|cũng|được|m|mày|bạn|t|giùm))*$)').test(rest))return 'wait';
  if(DOUBT.test(rest) || MOCKED.test(rest))return 'unclear';
  const waives=WAIVES.test(s), told=rest.replace(WAIVES,' ').replace(/^\s*thôi /,'').trim();
  const no=said(NOT).exec(told), sketch=said('phác','demo','nháp','thử','sketch','hình trước').test(told);
  const go=said(`(?:${GO})(?: \\S+){0,3} luôn`).test(told), yes=YES.test(no?told.slice(0,no.index):told);
  // A yes with a complaint or a refusal in it: only the one who read the whole answer can tell.
  if(DISLIKE.test(told))return yes && !/^\S+ thôi/.test(told)?'unclear':'no';
  if(no){
    if(!yes)return 'no';
    return said('^(?:được|hợp|ổn|ưng|thích|đẹp|làm(?! (?:màu|chữ|nền|hình))|muốn|duyệt|chịu|ok|phải|đúng|hay|=mê|nên|chắc|biết|tốt|đạt|cần|nữa)').test(told.slice(no.index+no[0].length).trim()) || told.length===no.index+no[0].length?'unclear':'yes';
  }
  if(waives && said(GO).test(told) || go && !sketch)return 'all';
  return yes?'yes':'unclear';
}

// In a whole request the one clause that waives the questions counts, unless what stands right around it takes it back.
function judge(words=''){
  const whole=meaning(words), parts=words.split(/(?<=[,.;!?\n])/).filter(p=>/[\p{L}\p{N}]/u.test(p)), says=parts.map(meaning), at=says.lastIndexOf('all'), gone=parts.findLastIndex(p=>WITHDRAWN.test(plain(p)));
  if(gone>0 && !says.slice(gone+1).some(v=>v==='yes' || v==='all'))return 'no';
  if(['yes','all','empty'].includes(whole) || at<0)return whole;
  const back=says.some((v,i)=>v==='wait' && i===at-1 && parts[i].trim().split(/\s+/).length<4 || i>at && (v==='wait' || v==='question' || DOUBT.test(plain(parts[i]))));
  return back?whole:'all';
}

function draw(lot,legacy=false){
  return `1. No template galleries or pattern sites (MotionSites, Inspo…) unless they name one.
2. ${legacy?'Write .mega/IDEAS.md. First line: the':'Only think, write nothing. The'} page any AI makes from this brief, yours must not be it: near-black with one glow, cream with a serif, old paper (ledger, ticket), or a stock view behind a title, one sentence and a pill button. Then four lists out of the brief:
words: five phrases, copied exactly, that startle when taken literally
mark: what this craft or subject leaves behind (a cut, a stitch, a ripple)
use: who opens it, where, how often, what they want done, what their hands do
end: what of the visitor stays in the work
How it is built, by that use, not by what shows off:
${ways.MENU}
3. Eight ideas, no two of one stuff, a line each: odds% | what the page IS from first screen to last, not what it shows | the phrase that crosses it | what the visitor does to it. Odds = the chance another model offers it too. The first three follow these rows, drawn by lot, each filled from your lists until it fits no other subject:
${lot()}
For others so far: key cutter, shop: hold your key to the wall until one fits.`;
}
const first=(lot,guides)=>`Later guides: ${guides.join(', ')}
=== STOP 1 of 2, the idea in words. No file, no picture before their yes
They said "làm luôn" or waived the pictures → steps 1 to 3, then look FOLDER --ok "that sentence". A SPEC or picture of theirs is approved → no new ideas, the same with --have "WHICH"
${draw(lot)}
4. First the one you would fight for, then the two you would also tell, then the rest: look FOLDER --pitch "tame: …" "words: …" "mark: …" "use: …" "end: …" "way: …" "5% | …"…, every line in quotes`;
const STILL=['what they see from afar, what shows only up close, what stays with them','a tea tin: “Nhìn xa là một vệt trà loang. Lại gần mới thấy vệt đó là cả ngọn đồi, có người đang hái. Tên trà nằm ngay chỗ đậm nhất.”'];
const PAGE=['what they see when it opens, what their finger does to it, what is left at the end','fish sauce: “Mở ra là nhìn từ miệng lu xuống. Lướt tới đâu nước mắm rút tới đó, chữ dưới đáy hiện ra dần. Muốn mua thì vặn cái vòi ở cuối trang.”'];
const tell=lines=>{const [see,say]=ways.plan(lines.join('\n')).way==='cover'?STILL:PAGE;return `=== Tell them now, then end your turn. No file, no picture, no other tool
The first idea, as to a friend: ${see}. Two or three short sentences, everyday words, things one can see. Begin right there, no sentence before it about the idea. No word of the trade (layout, hero, concept, tone) or of this skill, no praise. For ${say}
Then at most the second and the third, one sentence each. Last line, one short question: does it suit them?
Their answer, word for word:
- yes → look FOLDER --ok "…" (--idea 2 if they took the second)
- no, or change it → look FOLDER --no "…" (--idea 1 3 for those they do not want at all)`};
const wished=()=>{const all=wishes();return all && 'They wish, for every page:\n'+all};
const wish='A wish of theirs for every page → node S/scripts/taste.cjs add "their words", and say in one line that it is kept.';
// A new page has no old version, no complaint to reproduce, and its idea is settled: those lines of the guides stay out, each by its first words.
const NOT_NEW=/^("Nhìn phèn"|"Vẫn bị"|Picture the obvious|Behind a server|`fixed` must|\*\*(Review only|Change|Be brave|Speed)\b)/;
const chosen=(text,approved)=>text.split(/\r?\n/).filter(l=>!NOT_NEW.test(l) && !(approved && l.startsWith('**Approved'))).join('\n').replace(/\n{3,}/g,'\n\n');
function guard(job,drawing=false){
  if(job.stop==='words' || job.stop==='sketch' && !drawing)throw Error(`Waiting at ${job.stop} for a yes: look FOLDER --ok "their words". Another job starts with look FOLDER work.`);
}
// They chose Astra's page in a blind contest (24/12). In a Claude chat it draws by these same steps while Codex has room, the chat keeps the talk and the last look.
const own=job=>{if(job.lent)job.borrowed=true;delete job.lent;if(job.own){job.rounds=job.own;delete job.own}};
function lent(job){
  own(job);
  if(job.alone || me().who!=='Claude' || process.env.CODEX_THREAD_ID)return {};
  const r=spawnSync('python',['-I','-B','-X','utf8',path.join(__dirname,'cost.py'),'able'],{encoding:'utf8',windowsHide:true});
  if(r.status===0)return Object.assign(job,{lent:true,own:job.rounds,rounds:3});
  if(job.short)return {};
  job.short=true;
  return {why:`No Codex for Astra (${/NO CODEX: ([^.]+)/.exec(r.stdout)?.[1] || 'no answer'}). You draw, tell them in one line.\n`};
}
const out=job=>'FOLDER/.mega/astra-'+job.stop+'-'+job.yes.length+'-'+job.down;
const lend=(job,names,until,then)=>`=== Astra draws, their choice. You keep the talk and the last look. No helpers wanted, or it says no or fails → look FOLDER new --alone, you draw, one line about it to them
1. ${out(job)}.md, S and FOLDER written out: their request and answers word for word, where the facts lie, what is locked. Then “Follow S/SKILL.md, open no other mega-cook. Run node S/scripts/look.cjs FOLDER ${names} and do what it prints, ${until} Write only in FOLDER, start no helper.”
2. In the background, no browser of yours meanwhile: ASTRA_KIND=new-page bash S/scripts/astra.sh ${out(job)}.md ${out(job)}.txt FOLDER -s workspace-write. Its forecast to them in one line.
3. ${then}`;
const SHOWN=`Call it a sketch (“bản phác”), say in one sentence what is still rough and what will move, ask once whether it suits them, end your turn. Nothing is built yet.
- yes → look FOLDER --ok "their words"
- no → look FOLDER --no "their words"`;
const REPORT=['to the last round and a clean tryout in full. End with what was tried and what is still wrong.','A report is no proof: look FOLDER work, try it once in full yourself, first screen beside what they approved, phone too. Then its last message.'];
const STILL_DONE=['until the finished picture. Close with look FOLDER --done FILE.','Open the finished picture beside what they approved. Then its last message.'];
// "làm luôn" before anybody said how it is built: it may be a page or a picture.
const EITHER=['until it is finished: a page to the last round and a clean tryout in full, a cover or picture closed with look FOLDER --done FILE. End with what was tried and what is still wrong.','A report is no proof. A page: look FOLDER work, try it once in full yourself, phone too. A picture: open it. Then its last message.'];
const making=(job,way)=>lend(job,job.guides.join(' '),...(way==='cover'?STILL_DONE:way?REPORT:EITHER));
const drawing=job=>lend(job,'new','until “NEXT, show them”. Write its poster: line, then end with name, file and why.','Open that picture as a stranger: whose is it, does it please within two seconds? No → once more, with what is wrong. Yes → show them only that one, in the chat if it holds pictures, else as a link. '+SHOWN);
// What looks() says next. step: what comes at this moment when nobody has to be asked.
function after(job,saved,step){
  if(job.stop!=='sketch')return step;
  if(job.rounds>1 && !job.stage)return step;
  return `NEXT, show them. Choose the one that shows whose it is and pleases within two seconds, write \`poster: NAME\` and one line why into .mega/IDEAS.md. Show only that one, in the chat if it holds pictures, else as a link: ${saved.map(p=>p.name+' '+p.size+' '+p.file).join(' | ')}
${SHOWN}`;
}

const fail=s=>{console.error(s);process.exit(2)};
// Any yes on file passed here, whatever version of the skill began the job.
function agreed(words,sure){
  const answer=judge(words);
  if(answer==='unclear' && !sure)fail('Unclear answer, use --sure "why" only if they really agreed.');
  if(!['yes','all','unclear'].includes(answer))fail('That sounds like a '+answer+', wait for a clear yes.'+(words.trim().split(/\s+/).length>12?' Does a part of it say yes or waive the questions? Then only the sentence that does, word for word.':''));
  return answer;
}
const OTHER='look FOLDER --ok "…" --idea N, by its place in the pitch';
const idea=line=>/^\d+(?:\.\d+)?%\s*\|/.test(line)?line.split('|')[1].trim():'';
function similar(a,b){
  const tokens=s=>new Set(s.normalize().toLowerCase().match(/[\p{L}\p{N}]+/gu));
  const x=tokens(a),y=tokens(b),n=[...x].filter(w=>y.has(w)).length;
  return a===b || n>=3 && n>=.6*Math.min(x.size,y.size);
}
function page(root,wanted,over,args,{guide,lot,bar,effort,py='python',alone}){
  const at=name=>path.join(root,'.mega',name),file=at('new.json'),waiting=at('waiting.json'),notes=at('IDEAS.md'),shelf=at('shelf.json');
  const pageJob=wanted.includes('new.md') || args.length,other=held(root);
  if(other && (alone || over || args.length || pageJob && !fs.existsSync(file)))fail('Nothing was changed, another chat works here: '+naming(other)+'. Wait or tell the user.');
  if(!over && pageJob && !fs.existsSync(file) && fs.existsSync(waiting))fs.renameSync(waiting,file);
  const read=()=>fs.existsSync(file)?fs.readFileSync(file,'utf8'):null,was=read(),unchanged=()=>read()===was;
  const faster=()=>fail('Another chat was faster. Run the same command again.');
  let job=false;
  if(!over || !pageJob)try{job=JSON.parse(was)||false}catch{} // none, or not readable: a new one
  const write=(quiet=false)=>save(file,JSON.stringify(job),undefined,unchanged) || quiet || faster();
  // The other file first: a locked one leaves the stop where it was, and the answer can be given again.
  const put=(target,data)=>{if(!unchanged())faster();save(target,data);write()};
  const plan=()=>ways.plan(fs.existsSync(notes)?fs.readFileSync(notes,'utf8'):'');
  function aside(){
    if(!fs.existsSync(notes))return '';
    const name='IDEAS-'+Date.now()+'.md';
    fs.renameSync(notes,at(name));
    return `The ideas of the page before are kept in .mega/${name}.\n`;
  }
  if(!pageJob){
    if(!other && (job.stop==='words' || job.stop==='sketch') && unchanged()){
      fs.renameSync(file,waiting);
      console.log('A page waits for their answer. look FOLDER new brings it back.');
    }
    return {};
  }
  const [cmd,told,...flags]=args,words=cmd==='--pitch'?told:hide(told);
  if(!job){
    if(cmd)fail('Start with look FOLDER new.');
    job={stop:'words',guides:[...new Set(['work','design','new',...wanted.map(n=>n.slice(0,-3))])],pushed:0,rounds:/^(xhigh|max|ultra)/.test(effort())?3:1,stage:0,lines:[],yes:[],down:0,posters:[]};
    if(alone)job.alone=true;
    write();
    if(over)drop(waiting);
    const kept=aside();
    return {now:kept+first(lot,job.guides)};
  }
  if(cmd==='--done'){
    const made=words && path.resolve(root,words),info=made && fs.statSync(made,{throwIfNoEntry:false});
    if(job.stop!=='build')fail('Nothing is being built here.');
    if(plan().way!=='cover')fail('A page is closed by its last clean tryout in full.');
    const picture=f=>{const rel=path.relative(root,f);return !path.isAbsolute(rel) && !rel.split(path.sep).some(p=>p==='..'||p.toLowerCase()==='.mega') && /\.(png|jpe?g|webp|svg|pdf|tiff?)$/i.test(rel)};
    if(!info?.isFile() || !info.size || !picture(made) || !picture(fs.realpathSync.native(made)))fail('Name the finished picture, seen from FOLDER.');
    if(!drop(file,unchanged))faster();
    return {now:`Closed: ${words}. They get the picture itself, in two sentences what it is and where it lies.`};
  }
  const borrowed=job.lent||job.borrowed;
  if(alone || ['--ok','--no'].includes(cmd) && solo(words)){job.alone=true;own(job)}
  const resume=job.lent && !job.alone && !process.env.CODEX_THREAD_ID && `Opened again. ${out(job)}.md is there → leave it as it is and start the command of 2 once more: finished, at work or cut off, it says so and nothing is paid twice.\n`;
  if(!job.stop || job.stop==='build'){
    if(!cmd){
      if(alone)write();
      return resume && wanted.includes('new.md')?{now:resume+making(job,plan().way)}:{job};
    }
    if(job.stop)fail('Building is open, nothing is left to ask.');
    if(cmd!=='--ok' || !words?.trim())fail('Use look FOLDER --ok "their exact words".');
    agreed(words,flags[0]==='--sure' && flags[1]?.trim());
    job.ok=words.trim();write();
    return {now:`On file: "${job.ok}"`};
  }
  // Told in one chat, answered in another: the answer is meant for what that person saw.
  const mine=()=>{job.told=me().id};
  if(['--ok','--no'].includes(cmd) && job.told && job.told!==me().id)fail('What waits here was told in another chat. look FOLDER new shows it, tell it here first.');
  const price=`First \`${py} S/scripts/cost.py before page --agent ${process.env.CODEX_THREAD_ID?'codex':me().who==='Claude'?'claude':'NAME'}\`, one line of it to them.\n`;
  const deep=job.rounds>1,sketch=()=>`On file, yes to the idea: "${job.yes.at(-1).words}". They have seen no picture yet.
${job.guides.includes('design')?chosen(guide(['design']))+'\n':''}=== STOP 2 of 2, a sketch: the one screen that decides\n${price}${turned()}Rough at the edges, true in type, colour and light: that is what they judge. Real name, real words. Nothing moves, no other screen, no page in the project. The idea is a movement → four to six stills of it in one picture. A program = JavaScript piped into \`node S/scripts/mega.cjs FOLDER\`, ending in \`return await looks(…)\`, no other browser.
${ways.sketch(deep,plan(),bar)}`;
  const rows=fs.existsSync(shelf)?JSON.parse(fs.readFileSync(shelf,'utf8')):[];
  const turned=()=>{const no=rows.filter(r=>r.verdict==='rejected' && r.note).slice(-3).map(r=>JSON.stringify(r.note));return no.length?'Turned down here: '+no.join(', ')+'\n':''};
  const gone=text=>text && rows.find(r=>r.verdict==='rejected' && r.idea && similar(text,r.idea));
  function check(ideas,then=''){
    for(const text of ideas){
      const old=gone(text);
      if(old)fail(`Already rejected: ${old.idea}, "${old.note}".${then}`);
    }
  }
  let text=fs.existsSync(notes)?fs.readFileSync(notes,'utf8'):'';
  const labels=[...text.matchAll(/^poster:[ \t]*(.+?)[ \t]*$/gm)],name=labels.at(-1)?.[1];
  const last=job.posters.findLast(p=>p.name===name),seen=last?.name;
  const shown=seen && job.posters.filter(p=>p.name===seen && path.dirname(p.file)===path.dirname(last.file));
  if(!cmd){
    if(!other){mine();write(!alone)}
    if(job.stop==='sketch'){
      if(shown)return {now:'Show only '+shown.map(p=>p.file).join(' ')+'\n'+SHOWN};
      if(resume)return {now:resume+drawing(job)};
      return {now:job.posters?.length && (!deep || job.stage>1)?`On file, yes to the idea: "${job.yes.at(-1).words}". The sketch is drawn.\n`+after(job,job.posters,''):sketch()};
    }
    if(!job.lines.length)return {now:first(lot,job.guides)};
    // They keep their number, so that --idea still means the same.
    const lines=job.lines.map(l=>{const old=gone(idea(l));return old?`TURNED DOWN, "${old.note}": ${l}`:l});
    return {now:(job.no?`They said no: ${JSON.stringify(job.no)}. Change them or tell new ones, never the same again.\n`:'')+lines.join('\n')+'\n'+(lines.some((l,i)=>l!==job.lines[i])?`Below, "the first" is the first idea not turned down, to be taken with ${OTHER}. None left worth telling → new ones, look FOLDER --pitch with all lines again.\n`:'')+tell(lines)};
  }
  if(cmd==='--pitch'){
    if(job.stop!=='words')fail('The idea is already chosen, finish the sketch first.');
    const lines=args.slice(1),ideas=lines.map(idea).filter(Boolean);
    if(ideas.length<6 || ideas.length===lines.length || lines.some(l=>/[\r\n]/.test(l) || !idea(l) && !/^(?!(poster|idea|locked):)[\w-]+:\s*\S/.test(l)))fail('Pitch the key: text lists and at least six "odds% | idea" lines.');
    if(!ways.plan(lines.join('\n')).way)fail('One line says how it is built, by what people come to do there: '+ways.MENU);
    check(ideas);
    job.lines=lines;delete job.no;mine();write();
    const here=rows.slice(-12).map(r=>`- ${r.verdict}: ${r.idea||r.id}, "${r.note}"`);
    return {now:[wished(),here.length && 'They said here before:\n'+here.join('\n'),tell(lines)].filter(Boolean).join('\n')};
  }
  if(!words?.trim())fail('Give their answer in their own words.');
  const ids=[],ideas=job.lines.map(idea).filter(Boolean);
  let have,sure;
  while(flags.length){
    const f=flags.shift();
    if(f==='--idea' && job.stop==='words'){
      do{
        const n=flags.shift();
        if(!/^[1-9]\d*$/.test(n) || !ideas[n-1] || cmd==='--ok' && ids.length)fail('Name a pitched idea by its number.');
        ids.push(+n);
      }while(cmd==='--no' && flags.length);
    }else if(cmd==='--ok' && flags[0]?.trim() && !/^--|[\r\n]/.test(flags[0]) && (f==='--have' || f==='--sure')){
      if(f==='--have')have=flags.shift();else sure=flags.shift();
    }else fail('Check the option and its value: '+f);
  }
  if(cmd==='--no'){
    function reject(id,idea){
      const row={id,verdict:'rejected',note:words,idea};
      const i=rows.findIndex(r=>r.id===id);
      if(i<0)rows.push(row);else rows[i]=row;
    }
    const rejectIdea=s=>reject('idea-'+require('node:crypto').randomBytes(4).toString('hex'),s);
    if(job.stop==='words'){
      if(!ideas.length)fail('Pitch the ideas before recording an answer.');
      for(const n of new Set(ids))rejectIdea(ideas[n-1]);
      if(!ids.length)job.no=words;
      if(ids.length)put(shelf,JSON.stringify(rows));else write();
      return {now:`On file: "${words}".${ids.length?' They do not come back in this project.':''} Stay at words, ask nothing long: say in two sentences what changes, or tell another idea, then one question. New or changed: look FOLDER --pitch with all lines again.${ids.length?` One of the others pleases them: ${OTHER}.`:''}\n${wish}`};
    }
    if(!job.posters.length)fail('Draw the sketch with looks() before recording their answer.');
    if(!seen && job.posters.some(p=>p.name!==job.posters[0].name))fail('Write poster: NAME in .mega/IDEAS.md for the sketch they turned down.');
    const poster=seen || job.posters[0].name;
    reject(poster);
    job.posters=[];job.stage=Math.min(1,job.stage);
    if(++job.down===1){
      put(shelf,JSON.stringify(rows));
      return {now:`On file: "${words}", sketch ${poster} turned down, 1 of 2. Say in two sentences what changes, ${job.lent?'Astra draws that one screen again, their words added to the brief':'draw that one screen again with looks()'}, show it the same way. Its picture beside their words: python S/scripts/shelf.py add .mega --id ${poster} --img FILE --verdict rejected --note "${words}"\n${wish}`+(job.lent?'\n'+drawing(job):'')};
    }
    rejectIdea(job.yes.at(-1).idea);
    Object.assign(job,{stop:'words',lines:[],stage:0,down:0});
    put(shelf,JSON.stringify(rows));
    const kept=aside();
    return {now:`Two sketches turned down, this idea does not carry. Back to words with a really different one.\n${wish}\n${kept}${first(lot,job.guides)}`};
  }
  if(job.stop==='words' && job.no && !ids.length)fail(`They said no: "${job.no}". Use --idea N or make a new --pitch.`);
  const answer=agreed(words,sure),skip=answer==='all' || !!have;
  const yes={words,at:new Date().toISOString(),sure};
  if(job.stop==='words'){
    const picked=ideas[(ids[0]||1)-1];
    if(!picked && !skip)fail('Use look FOLDER --pitch before asking for a yes.');
    if(picked)check([picked],` They mean another one: ${OTHER}.`);
    if(picked)text=[...job.lines,'idea: '+picked,''].join('\n');
    if(have)text+='locked: '+have+'\n';
    job.yes.push({...yes,stop:'words',idea:picked,skipped:!picked||undefined});
    job.stop='sketch';
    if(!skip){
      const {lent:yes,why=''}=lent(job);if(text)put(notes,text);else write();
      return {now:yes?`On file, yes to the idea: "${words}".\n`+drawing(job):why+sketch()};
    }
  }else if(have)text+='\nlocked: '+have+'\n';
  else if(seen && labels.length>1)text=text.replace(/^poster:.*\r?\n/gm,(line,i)=>i<labels.at(-1).index?'':line); // tryout reads the first one
  else text='';
  if(!skip && !job.posters.length)fail('Draw the sketch with looks() before recording their yes.');
  if(!skip && !seen)fail('Write poster: NAME in .mega/IDEAS.md with the name of the sketch they saw.');
  if(have)job.have=have;
  const approved=!have && seen;
  job.yes.push({...yes,stop:'sketch',...(approved?{seen,posters:shown}:{skipped:true})});
  const {lent:astra,why=''}=lent(job);
  job.ok=words;job.stop='build';if(text)put(notes,text);else write();
  const filed=`On file, ${approved?'yes to the sketch '+seen:have?'locked '+have:'sketch waived'}: "${words}". `;
  if(astra){
    return {now:filed+'\n'+making(job,plan().way)+'\n'+wish};
  }
  const steps=(approved && !borrowed?'':price)+(approved || have || ideas.length?'':'Write your lists, the way and eight ideas into .mega/IDEAS.md first.\n')+building(job,plan(),bar);
  const guides=chosen(guide(job.guides.filter(n=>!approved || n!=='design')),approved);
  return {now:`${why}${filed}Build all they asked for.${approved?' The sketch settles the look as far as their words go, no more questions.':''}
${guides}
${approved?'':wished()}
=== NOW build
${steps}
${wish}`};
}
// The steps once building is open, wherever they are printed.
function building(job,plan,bar){
  const deep=job.rounds>1,seen=job.yes?.at(-1)?.seen,still=plan.way==='cover'?'A still: links, phone, tryout and pages in the guides do not count here. Finished → look FOLDER --done FILE\n':'';
  const files=job.yes?.at(-1)?.posters?.map(p=>p.file).join(' ');
  if(seen)return still+(files?files+'\n':'')+(deep?ways.stage(1,{...plan,seen}):ways.begin(false,{...plan,locked:seen},bar));
  return still+(job.stage?ways.stage(Math.min(job.stage,2)-1,plan):ways.begin(deep,{...plan,locked:plan.locked||job.have},bar));
}
module.exports={page,judge,guard,after,draw,building};

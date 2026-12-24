// The two stops before a new page is built, and the notebook of wishes. No browser: node tests/stops.test.cjs
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const S=path.join(__dirname,'../scripts'),{judge}=require('../scripts/stops.cjs');
const top=fs.mkdtempSync(path.join(os.tmpdir(),'mega-stops-')),home=path.join(top,'nha');fs.mkdirSync(home);
const env={...process.env,HOME:home,USERPROFILE:home,MEGA_EFFORT:'medium'};for(const k of ['CODEX_THREAD_ID','CLAUDE_CODE_SESSION_ID','CLAUDE_CODE_HOST_SESSION_ID'])delete env[k]; // a chat that draws itself, tests/research.py has the one that hands over

const node=(script,args,more={})=>{const r=spawnSync(process.execPath,[path.join(S,script),...args],{encoding:'utf8',env:{...env,...more}});return {code:r.status,out:r.stdout,err:r.stderr,all:r.stdout+r.stderr}};
const good=r=>{assert.equal(r.code,0,r.all);return r.out},refused=r=>{assert.equal(r.code,2,r.all);return r.all};
const project=name=>{const dir=path.join(top,name);fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'GHI-CHU.md'),'Tiệm khóa chú Bảy, mở từ 1987');return dir};
const files=dir=>fs.readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.relative(dir,path.join(e.parentPath??e.path,e.name)).replaceAll('\\','/')).sort();
const state=dir=>JSON.parse(fs.readFileSync(path.join(dir,'.mega/new.json'),'utf8')),raw=dir=>fs.readFileSync(path.join(dir,'.mega/new.json'),'utf8');
const put=(dir,name,text)=>{fs.mkdirSync(path.dirname(path.join(dir,name)),{recursive:true});fs.writeFileSync(path.join(dir,name),text)};
const ASKED=['work','design','new','motion'],WORK='# Build or fix',LOOKS='# Choose how it looks',MOVES='# Movement, 3D, speed',NEW='# New site, app, demo',BUILD=/Build first what|Step 8\./;
const lists=['tame: nền đen, một vệt sáng, chữ to','words: mở từ 1987','mark: vết giũa','use: người đứng trước tiệm, tay cầm chìa','way: one','end: chìa của họ nằm lại trên tường'];
const ideas=['4% | cả trang là một ổ khóa cắt đôi, lướt là đẩy chìa vào | mở từ 1987 | xoay chìa để mở','6% | bức tường treo hàng trăm chiếc chìa, tìm chiếc hợp với tay mình | chìa nào cửa nấy | ướm thử từng chiếc','7% | cánh cửa nhìn từ lỗ khóa | nhìn trộm | ghé mắt',
  '8% | vết giũa chạy dọc trang | giũa từng chút | kéo','9% | tờ giấy than in chìa | để lại dấu | ấn','12% | đồng hồ đếm số cửa đã mở | bốn vạn cửa | chờ','15% | chùm chìa rung theo tay | leng keng | lắc','30% | trang giới thiệu có ảnh tiệm | mở cửa | bấm'];
const pitch=(dir,list=[...lists,...ideas])=>node('look.cjs',[dir,'--pitch',...list]),look=(dir,...a)=>node('look.cjs',[dir,...a]);

function words(){
  for(const w of ['t nói làm luôn lúc nào','làm luôn, mai mới làm','đẹp ở đâu vậy','ok làm sau nha','t noi lam luon luc nao','lam luon, mai moi lam','dep o dau vay','ok lam sau nha','làm luôn, ngày mai mới được làm','lam luon, t bao hoi nao','dep dau vay'])
    assert(!['yes','all'].includes(judge(w)),w+' is no yes, got '+judge(w));
  for(const w of ['ok làm luôn','ừ được á, làm đi','làm luôn đi khỏi hỏi','đẹp á, làm đi','đẹp dữ, chốt luôn','ok, sau này có gì sửa tiếp','cái nào cũng được, làm đi','đẹp, chỗ nào cũng ưng'])
    assert(['yes','all'].includes(judge(w)),w);
  const yes=['ừ','Ừ, làm đi','ok','oke m','ok đó','OK!','được, làm đi','đc','duyệt','chốt','hợp','hợp đó','ưng rồi, vẽ đi','đẹp, làm đi','cái đầu','cái 2 đi','lấy cái bến phà','số 3','ok nhưng đổi qua màu xanh','được đó, không lấy màu đỏ nha','ok mà đừng dùng màu đỏ','không sao, làm đi','ừ, không cần sửa gì','ngon','yes','uh lam di','duoc','ok lam di','ừm được','t thích cái này','đúng ý t rồi','triển đi','được á','chọn cái chìa khóa','ờ','cứ làm đi','ok làm luôn bản phác đi'];
  const all=['làm luôn','làm luôn đi','ừ làm luôn','ok làm luôn cho t','khỏi duyệt hình trước, làm xong luôn rồi đưa link','không cần hỏi, làm luôn','khỏi hỏi, cứ làm','làm hết luôn đi','lam luon di','khỏi phác, làm thật luôn'];
  const no=['','   ','?','không','Không.','ko','k','hông','không, xấu quá','không được','ko thích','không ưng lắm','k ưng','không hợp','khong dep','ừ không','khoan','khoan đã','ok nhưng khoan làm','được nhưng chưa làm nha','để xem','để t xem đã','để t coi lại','ừ để t xem','để mai','để suy nghĩ','từ từ','chờ chút','đợi t chút','chưa','chưa được','chưa ưng','thôi','thôi khỏi','đừng','đừng làm luôn','khoan làm luôn','chưa làm luôn được',
    'được không?','được ko','làm được k','cái này là sao?','có đẹp không','hợp không ta','ok không?','vậy ok chưa','được chưa','làm luôn được không','sao nhìn giống cái cũ vậy?','xấu','chán','nhìn phèn','dở quá','ghét','bỏ đi','khác đi','làm cái khác đi','đổi ý khác đi','no','not yet','wait','hmm','màu xanh','cái kia có gì vui'];
  for(const [want,list] of [['yes',yes],['all',all]])for(const w of list)for(const form of ['NFC','NFD'])assert.equal(judge(w.normalize(form)),want,`"${w}" ${form}`);
  for(const w of no)for(const form of ['NFC','NFD'])assert(!['yes','all'].includes(judge(w.normalize(form))),`"${w}" ${form} is no yes, got ${judge(w)}`);
  // Sentences the first version had never seen, it got 43 of them wrong.
  for(const w of ['okie dokie làm đi','ừ hướng này đi','được hết á','bản a','t lấy bản b nha','chọn con thứ hai','ừ, đẹp hơn cái trước nhiều, làm đi','ngon lành','quá đẹp','đẹp dữ','hợp gu t','ưng lắm','ok chốt cái tường','rồi, triển khai đi','ừ nhưng chữ đừng nhỏ quá','ok, bớt chìa lại xíu','cái tường chìa khóa đi','ừ cái tường nha','được, mà đừng làm màu xanh','ok để cái giá lên trên','nhìn được đó','cho làm','cho qua','được rồi đó','ok con dê','yessss','ok luôn m ơi','làm vậy đi','dc do lam di','oke chot','tao duyệt','ok bạn','đồng ý','làm theo hướng đó','hay đó','đỉnh','xịn','tuyệt','chuẩn','chuẩn rồi','quất','chơi luôn','được luôn','ok luôn','duyệt luôn','thích','mê','wow đẹp','cái lu đi','hướng 1','cái thứ nhất','1','số một','ý đầu tiên','ok ý 2','vậy đi','vậy cũng được','ổn','ổn á','nghe được','nghe hay á','m làm đi','làm thử đi','vẽ thử coi','phác đi','rồi làm đi','ừa','uầy được','ukm','okela','oki','okie','đẹp lắm, tiếp đi','tiếp đi','làm tiếp đi','giữ cái này','lấy','hợp ý t','được đó m','ừ lấy cái thứ ba đi','đẹp mà chữ to hơn chút nha','ok nhưng mà nhớ để giá ở đầu','được, nhưng nền sáng hơn','ok làm cho t cái đầu','ừ cho t cái phác đi','ưng cái bụng','ok, đừng quên số điện thoại','ok bản này được, bỏ cái mặt trăng đi','triển','ừ ừ','okk','làm đi m','làm bản phác đi','ok đợt này đẹp','được đó, thêm giá nữa','đẹp, nhưng khỏi để số điện thoại'])assert(['yes','all'].includes(judge(w)),`"${w}" is a yes, got ${judge(w)}`);
  for(const w of ['ủa sao kỳ vậy','kỳ kỳ sao á','thấy ghê','chưa thấy hay','không hay','hay hơn thì sao','ý là sao','t nói cái khác mà','từ đã','để t hỏi vợ','mốt tính','hơi phèn','phèn quá m ơi','nhìn cứng quá','không chịu','ko chịu đâu','rườm rà','tốn tiền không','có mắc không','làm mất bao lâu','bao lâu xong','cái đó là cái gì','rồi sao nữa','đừng','đừng làm gì hết','thôi bỏ đi','trời ơi','ẹ','í ẹ','quê quá','không, làm cái đầu đi','mai mốt đi','ờ mà thôi','k thích lắm','ko dc','khong lam luon','chưa ổn','cũng được nhưng mà hơi xấu','để tối t coi','mai tính','t không chắc','hình như không ổn','nhìn giống AI quá','thấy bình thường','nhạt','đẹp nhưng không hợp','được mà chán','không biết nữa','hơi rối','sai rồi','không đúng ý t','chưa đúng ý','đừng làm nữa','dừng lại','ngưng','ok thôi khỏi','ừ thôi','mệt quá','làm gì vậy','m làm gì đó','cho t xem cái khác','còn cái nào nữa','có cái nào đẹp hơn ko','làm lại đi','làm lại cái khác','sửa lại đi','đổi đi','không làm luôn','đừng có làm luôn','ok nhưng đợi mai','được rồi để t nghĩ','đẹp hơn cái cũ nhưng vẫn phèn','không phải cái này','lấy cái khác','chọn cái khác','vẽ lại','hay là thôi','hay làm cái khác','ok vậy sao nó đen thui','không làm đâu','không ok','ko ok lắm','không đẹp lắm nhưng thôi','bữa khác đi','ừ mà khoan','ok ok để xem','đẹp ghê ha?','được hông','được hem','ok hông ta','có được không vậy','làm luôn hả','làm luôn à','làm luôn chưa','khoan, làm luôn cái kia trước','không cần','không cần nữa','khỏi','khỏi cần','dẹp','dẹp đi','cancel','stop','nope','nah','maybe','có thể','chắc vậy','để sau','lát nữa','từ từ đã m','tạm dừng','không thích màu này','ok mà không ưng cái chữ','được cái ý nhưng hình không được'])assert(!['yes','all'].includes(judge(w)),`"${w}" is no yes`);
  // A whole request that waives the questions somewhere, with other wishes, noes and questions around it.
  for(const w of ['làm cho t cái trang giới thiệu ruộng muối, nội dung trong GHI-CHU.md. t muốn người ta mở ra là khựng lại, nhớ hoài. sáng tạo hết cỡ đi, đừng làm kiểu trang AI nào cũng giống nhau. khỏi duyệt hình trước, làm xong luôn rồi đưa link',
    'tiệm t chưa có web, làm luôn đi, đừng để màu đen','làm cái web bán trà được không? khỏi hỏi, làm luôn nha','trang này để khách chờ lấy số xem, không cần đăng nhập. làm luôn cho t'])assert.equal(judge(w),'all',w);
  for(const w of ['làm cho t cái web bán trà, đừng làm kiểu AI','làm web trà, làm luôn được không?','làm luôn, à mà khoan','làm luôn đi. thôi khoan đã','khoan, làm luôn cái kia trước','làm luôn, được không?','đừng làm luôn, đưa ý tưởng trước'])assert.notEqual(judge(w),'all',w);
  // A no, a question or a change of mind that happens to hold the words of a yes.
  for(const w of ['không cần làm nữa','khong can lam nua','khỏi làm nữa','cái đầu hay cái hai','cai dau hay cai hai','bản a hay bản b','cho t hỏi làm luôn mất bao lâu','làm luôn thì tốn bao nhiêu','làm luôn, à thôi đừng làm nữa','lam luon, a thoi dung lam nua','ok, à thôi','ừ làm đi, thôi đừng làm nữa','được, không làm nữa'])
    for(const form of ['NFC','NFD'])assert(!['yes','all'].includes(judge(w.normalize(form))),`"${w}" ${form} is no yes, got ${judge(w)}`);
  for(const [w,want] of [['ok, không cần làm gì nữa','yes'],['ừ, không cần sửa nữa','yes'],['cái đầu hay đó','yes'],['làm luôn, bao lâu cũng được','all'],['làm luôn đi, đừng làm kiểu AI','all'],['thôi đừng làm cái kia, làm luôn cái này','all']])assert.equal(judge(w),want,w);
  // Said back, laughed at or put off (last review, 24/12): eleven of these opened the building.
  for(const w of ['t có bảo làm luôn đâu','ai cho m làm luôn','ai kêu làm luôn vậy','đẹp chỗ nào','đẹp chỗ nào vậy','ổn chỗ nào','hợp chỗ nào hả','đẹp đâu','ok, mai hẵng làm','ok nhưng mai mới làm','mai rồi làm','tối làm nha','lát làm nha','ok lát t coi','ok tuần sau rồi làm','ừ để bữa nào rảnh rồi làm','t đâu có nói làm luôn','t bảo làm luôn hồi nào','sao m làm luôn','ưng gì nổi','thích gì nổi','đẹp gì mà đẹp','làm luôn mà có hỏi đâu','có ai bảo làm đâu','đẹp quá m ơi, đẹp như mấy cái web bị hack','hợp ghê luôn á, hợp với mấy trang năm 2005','ưng ghê, ưng tới mức muốn xoá','ok nhưng để cuối tuần làm','cuối tuần làm nha','đẹp chỗ nào vậy m','t nói làm luôn bao h','có gì chỉnh được nữa','ok làm sau khi t coi lại'])
    for(const form of ['NFC','NFD'])assert(!['yes','all'].includes(judge(w.normalize(form))),`"${w}" ${form} is no yes, got ${judge(w)}`);
  for(const w of ['t co bao lam luon dau','ai cho m lam luon','dep cho nao','ok mai hang lam','toi lam nha','lat lam nha','ung gi noi','dep cho nao vay m','t noi lam luon bao h','ok nhung de cuoi tuan lam'])assert(!['yes','all'].includes(judge(w)),`"${w}" is no yes, got ${judge(w)}`);
  for(const [w,want] of [['không sao đâu, làm đi','yes'],['không sao đâu','yes'],['ok làm đi mai t coi','yes'],['ừ làm đi, lát t coi','yes'],['làm luôn đi, mai t coi','all'],['làm luôn, tối t xem','all'],['nền tối mới đẹp, làm đi','yes'],['cai dau','yes'],['đẹp, chỗ nào cũng ưng','yes'],['cành mai rồi tới tên tiệm, hợp đó','yes'],['làm luôn tối nay đi','all'],['ok, vẽ sau lưng áo cái logo','yes'],['ok làm đi, có gì t nói sau','yes'],['ok, để cuối trang cái bản đồ nha','yes'],['cuối tuần này khai trương, làm luôn đi','all']])assert.equal(judge(w),want,w);
  assert.equal(judge('hmm'),'unclear');assert.equal(judge('màu xanh'),'unclear');
}

function notebook(){
  const {hide}=require('../scripts/taste.cjs'),prices='1.084.500.000 84.000-120.000 90.000-120.000 07.12.2026 09:30';
  for(const lead of ['Lan,','2,','ĐT.','ĐT:','Ba;'])assert.equal(hide(lead+'0901234567'),lead+'[ẩn]');
  assert.equal(hide(prices),prices);
  assert.equal(hide('Lan,0901234567 '+prices),'Lan,[ẩn] '+prices);
  // The number that follows a phone number is a quantity, and both places that hide them say the same.
  const kept={'Lan,0901234567 5 cái':'Lan,[ẩn] 5 cái','0901234567 0912345678':'[ẩn] [ẩn]','(028) 3822 1234 2 cái':'[ẩn] 2 cái','+84 (0)901234567':'[ẩn]','+84 28 3822 1234':'[ẩn]','090 123 4567 lấy 12 ổ':'[ẩn] lấy 12 ổ'};
  const py=spawnSync('python',['-I','-B','-X','utf8','-c','import json,sys;sys.path.insert(0,sys.argv[1]);from shelf import hide;print(json.dumps([hide(s) for s in json.loads(sys.argv[2])]))',S,JSON.stringify(Object.keys(kept))],{encoding:'utf8'});
  assert.deepEqual([Object.keys(kept).map(hide),py.stdout && JSON.parse(py.stdout)],[Object.values(kept),Object.values(kept)],'a quantity is hidden with the number '+py.stderr);
  const taste=(...a)=>node('taste.cjs',a),file=path.join(home,'.mega-cook/taste.jsonl'),rows=()=>fs.readFileSync(file,'utf8').trim().split('\n').map(l=>JSON.parse(l));
  refused(taste('add',''));refused(taste('add'));refused(taste('nothing'));assert(!fs.existsSync(file));
  good(taste('add','câu cũ nhất','--date','2026-12-01'));
  good(taste('add','nói ra trước ý tưởng rồi hỏi','--date','2026-12-23'));
  good(taste('add','hiện đại, nhưng tinh tế','--date','2026-12-23'));
  good(taste('add','t muốn luôn luôn tắt reducemotion','--own','--means','their own pages always move','--date','2026-12-23'));
  assert.deepEqual(rows().map(r=>r.words),['câu cũ nhất','nói ra trước ý tưởng rồi hỏi','hiện đại, nhưng tinh tế','t muốn luôn luôn tắt reducemotion']);
  assert.equal(new Set(rows().map(r=>r.id)).size,4);assert.equal(rows()[3].own,true);
  refused(taste('add','hiện đại, nhưng tinh tế'));assert.equal(rows().length,4,'the same words are kept once');
  refused(taste('add','dài '.repeat(100)));assert.equal(rows().length,4,'one wish is one short line');
  good(taste('add','ghét chữ xám','--note'));
  const list=good(taste('list'));
  assert(rows().every(r=>list.includes(r.id) && list.includes(r.words)));
  assert.match(list,/"hiện đại, nhưng tinh tế"/);assert.doesNotMatch(list,/"ghét chữ xám"/);assert.match(list,/ghét chữ xám.*not their words/);
  good(taste('forget',rows()[4].id));assert.equal(rows().length,4);assert(!fs.readFileSync(file,'utf8').includes('ghét chữ xám'));
  // A number or an address of somebody never stays in a notebook.
  good(taste('add','gọi chị Lan 0903 123 456 hay lan@tiem.vn coi trước','--date','2026-11-02'));assert.match(rows()[4].words,/^gọi chị Lan \[ẩn\] hay \[ẩn\] coi trước$/);
  good(taste('add','chữ to','--date','2026-11-03'));
  refused(taste('forget','khong-co'));assert.equal(rows().length,6);
}

function flow(){
  const a=project('mot'),only=['.mega/new.json','GHI-CHU.md'];
  // Stop 1: words. Nothing but the skill's own mark is written, no guide for building is read.
  let out=good(look(a,...ASKED));
  for(const s of [WORK,LOOKS,MOVES,NEW])assert(!out.includes(s),'the first step prints '+s);
  assert.doesNotMatch(out,BUILD);assert.match(out,/drawn by lot/);assert(!out.includes('hiện đại, nhưng tinh tế'),'wishes come only once the ideas are there');
  assert.match(out.trim().split('\n').at(-1),/--pitch/,'the way on is the last thing read');
  assert.deepEqual(files(a),only);assert.equal(state(a).stop,'words');
  let before=raw(a);
  refused(look(a,'--ok','ừ được đó'));refused(pitch(a,ideas.slice(0,3)));assert.equal(raw(a),before,'no yes without an idea, no pitch without a choice of ideas');
  out=good(pitch(a));
  assert(['nói ra trước ý tưởng rồi hỏi','hiện đại, nhưng tinh tế','their own pages always move'].every(w=>out.includes(w)) && out.includes('câu cũ nhất') && !out.includes('gọi chị Lan'),'the five newest wishes');assert.match(out,/1 more: node S\/scripts\/taste\.cjs list/);
  assert.match(out,/own pages/);assert.match(out,/--ok/);assert.match(out,/--no/);assert.doesNotMatch(out,BUILD);assert.deepEqual(files(a),only,'no file before the first yes');
  before=raw(a);
  for(const w of ['','không','khoan','để xem','được không?','ok nhưng khoan làm'])refused(look(a,'--ok',w));
  assert.match(refused(look(a,'--ok','màu xanh')),/--sure/);assert.equal(raw(a),before);assert.deepEqual(files(a),only);
  // A new chat finds the ideas again.
  out=good(look(a,...ASKED));assert(out.includes('ổ khóa cắt đôi') && out.includes('--ok') && !out.includes('drawn by lot') && !out.includes(WORK));assert.equal(raw(a),before);
  // The yes to the words opens the sketch and nothing else.
  out=good(look(a,'--ok','ừ được đó','--idea','2'));
  assert(out.includes(LOOKS) && out.includes('looks(') && out.includes('mega.cjs'),'the sketch says how a picture is made');assert.match(out,/cost\.py before/,'what it costs is said before the first picture');for(const s of [WORK,MOVES,NEW])assert(!out.includes(s),s);assert.doesNotMatch(out,BUILD,'a building step before the second yes');
  let now=state(a),notes=fs.readFileSync(path.join(a,'.mega/IDEAS.md'),'utf8');
  assert.equal(now.stop,'sketch');assert(!now.ok);assert.equal(now.yes.length,1);assert.equal(now.yes[0].stop,'words');assert.equal(now.yes[0].words,'ừ được đó');assert(now.yes[0].at);
  assert(ideas.every(l=>notes.split('\n').includes(l)) && lists.every(l=>notes.split('\n').includes(l)));assert.match(notes,/^idea: bức tường treo hàng trăm chiếc chìa/m);
  assert.deepEqual(files(a),['.mega/IDEAS.md',...only]);
  before=raw(a);assert.match(refused(look(a,'--ok','ừ được đó')),/sketch/);assert.match(refused(look(a,'--ok','được, làm đi')),/sketch/);assert.equal(raw(a),before,'a yes to the words is no yes to the sketch');
  out=good(look(a,...ASKED));assert(out.includes('ừ được đó') && out.includes(LOOKS) && !out.includes(WORK));assert.doesNotMatch(out,BUILD);
  // The sketch is there (looks() puts it on file, tests/sketch.test.cjs), then the second yes.
  const drawn=(name='tuong')=>{put(a,'.mega/looks-1/0.png','x');put(a,'.mega/new.json',JSON.stringify({...state(a),posters:[{name,size:'1440x900',file:'.mega/looks-1/0.png'}]}))};
  drawn();assert.match(refused(look(a,'--ok','đẹp, làm đi')),/poster/,'which one did they see?');
  fs.appendFileSync(path.join(a,'.mega/IDEAS.md'),'\nposter: tuong\n');
  before=raw(a);for(const w of ['','không','để xem','đẹp ko'])refused(look(a,'--ok',w));assert.equal(raw(a),before);
  out=good(look(a,'--ok','đẹp, làm đi'));
  assert([WORK,NEW,MOVES].every(s=>out.includes(s)) && !out.includes(LOOKS),'the building guides come with the second yes, the look guide not twice');assert.match(out,BUILD);
  now=state(a);assert.equal(now.stop,'build');assert.equal(now.ok,'đẹp, làm đi');assert.deepEqual(now.yes.map(y=>[y.stop,y.words]),[['words','ừ được đó'],['sketch','đẹp, làm đi']]);assert.equal(now.yes[1].seen,'tuong');
  assert(out.includes('.mega/looks-1/0.png') && JSON.stringify(now.yes[1]).includes('.mega/looks-1/0.png'),'approval lost the sketch file');
  put(a,'.mega/new.json',JSON.stringify({...now,posters:[...now.posters,{...now.posters[0],file:'later.png'}]}));
  assert(!good(look(a,'new')).includes('later.png'),'build shows a later sketch with the same name');
  before=raw(a);refused(look(a,'--ok','ừ'));assert.equal(raw(a),before,'nothing is left to ask');
  out=good(look(a,...ASKED));assert([WORK,LOOKS,MOVES,NEW,'đẹp, làm đi'].every(s=>out.includes(s)));assert.match(out,BUILD);
}

function turned(){
  const a=project('hai'),shelf=()=>JSON.parse(fs.readFileSync(path.join(a,'.mega/shelf.json'),'utf8'));
  good(look(a,...ASKED));good(pitch(a));
  refused(look(a,'--no',''));
  let out=good(look(a,'--no','chán, giống tiệm nào cũng vậy','--idea','1','2'));
  assert.match(out,/--idea N/,'how to take one of the others');
  { // A chat that comes later must not tell what they turned down, and the others keep their number.
    const later=good(look(a,'work','new')).split('\n'),line=n=>later.find(l=>l.includes(ideas[n].slice(0,30)));
    for(const n of [0,1])assert.match(line(n),/^TURNED DOWN, "chán, giống tiệm nào cũng vậy"/,'told again: '+line(n));
    assert.equal(line(2),ideas[2]);assert(later.some(l=>/not turned down/.test(l)),'the first idea is the first that is left');
    assert.match(refused(look(a,'--ok','ừ')),/--idea N/);
  }
  assert.equal(state(a).stop,'words');assert.doesNotMatch(out,BUILD);assert(!out.includes('looks('));assert.match(out,/--pitch/);
  assert.deepEqual(shelf().map(r=>[r.verdict,r.note]),Array(2).fill(['rejected','chán, giống tiệm nào cũng vậy']));
  assert.deepEqual(files(a),['.mega/new.json','.mega/shelf.json','GHI-CHU.md']);
  // What was turned down does not come back here, not even in slightly other words, and is free elsewhere.
  assert.match(refused(pitch(a)),/chán, giống tiệm nào cũng vậy/);
  assert.match(refused(pitch(a,[...lists,'3% | cả trang là một ổ khóa bị cắt đôi, lướt là đẩy chìa vào | khác | khác',...ideas.slice(2)])),/ổ khóa/);
  const other=project('ba');good(look(other,...ASKED));out=good(pitch(other));assert(!out.includes('giống tiệm nào cũng vậy') && out.includes('hiện đại, nhưng tinh tế'),'a new project shows the wishes and no verdict of another');
  const fresh=['3% | con đường toàn cửa đóng, đi tới đâu mở tới đó | cửa | đi','5% | tiếng tách khi khóa mở, cả trang chỉ có tiếng đó | tách | nghe'];
  out=good(pitch(a,[...lists,...fresh,...ideas.slice(2)]));assert(out.includes('rejected') && out.includes('giống tiệm nào cũng vậy'));
  // A change to the same idea marks nothing as turned down.
  good(look(a,'--no','đừng để màu đen'));assert.equal(shelf().length,2);assert.equal(state(a).stop,'words');
  good(pitch(a,[...lists,...fresh,...ideas.slice(2)]));
  good(look(a,'--ok','ok'));
  const drawn=name=>{put(a,'.mega/looks-1/0.png','x');put(a,'.mega/new.json',JSON.stringify({...state(a),posters:[{name,size:'1440x900',file:'.mega/looks-1/0.png'}]}));fs.appendFileSync(path.join(a,'.mega/IDEAS.md'),'\nposter: '+name+'\n')};
  refused(look(a,'--no','xấu'));// nothing was shown yet
  drawn('duong');out=good(look(a,'--no','chữ nhỏ quá'));
  assert.equal(state(a).stop,'sketch');assert.doesNotMatch(out,BUILD);assert.match(out,/looks\(/);assert.match(out,/shelf\.py add/);assert.equal(shelf().at(-1).note,'chữ nhỏ quá');
  assert.match(refused(look(a,'--ok','ok')),/sketch/,'the turned-down sketch cannot be said yes to');
  drawn('duong-2');out=good(look(a,'--no','vẫn không ưng'));
  assert.equal(state(a).stop,'words','two sketches turned down lead back to words');assert.match(out,/--pitch/);assert.match(out,/drawn by lot/);assert(!out.includes('looks('));
  assert(!fs.existsSync(path.join(a,'.mega/IDEAS.md')),'its ideas are put aside');
  assert.match(refused(pitch(a,[...lists,...fresh,...ideas.slice(2)])),/con đường toàn cửa đóng/);
  const py=spawnSync('python',['-B','-X','utf8',path.join(S,'shelf.py'),'compare',path.join(a,'.mega'),'--img',path.join(__dirname,'plain/ben.png'),'--out',path.join(top,'to.png')],{encoding:'utf8'});
  assert.equal(py.status,0,'the notebook holds verdicts without a picture: '+py.stderr);
}

function skips(){
  {const d=project('dai');good(look(d,...ASKED));assert.match(refused(look(d,'--ok','làm cho t cái trang bán trà nhà làm, đừng làm kiểu trang AI nào cũng giống nhau, chữ to rõ, có giá')),/only the sentence/)}
  let n=0;const open=(...first)=>{const d=project('luon'+n++);good(look(d,...ASKED));for(const f of first)good(f(d));return d};
  for(const [say,...first] of [['làm luôn đi'],['khỏi duyệt hình trước, làm xong luôn rồi đưa link'],['ừ làm luôn',pitch]]){
    const d=open(...first),out=good(look(d,'--ok',say)),now=state(d);
    assert([WORK,LOOKS,NEW,MOVES].every(s=>out.includes(s)),say);assert(out.indexOf('hiện đại, nhưng tinh tế')>0 && out.indexOf('hiện đại, nhưng tinh tế')<out.indexOf('=== NOW build'),'their wishes never reach a page built at once');assert.match(out,BUILD);assert.equal(now.stop,'build');assert.equal(now.ok,say);assert.deepEqual(now.yes.map(y=>[y.stop,y.words,!!y.skipped]),[['words',say,!first.length],['sketch',say,true]]);
  }
  // Something of theirs approved before opens the building too, named.
  const d=open(),out=good(look(d,'--ok','chốt bản này, làm theo','--have','SPEC-1.md'));assert.match(out,BUILD);assert.equal(state(d).have,'SPEC-1.md');assert.match(fs.readFileSync(path.join(d,'.mega/IDEAS.md'),'utf8'),/^locked: SPEC-1\.md$/m);
  refused(look(open(),'--ok','không','--have','SPEC-1.md'));refused(look(open(),'--ok','ok','--have',''));
  // At the sketch "làm luôn" is a plain yes: they saw it, or skip it.
  const s=open(pitch);good(look(s,'--ok','ok'));assert.match(good(look(s,'--ok','thôi khỏi phác, làm luôn đi')),BUILD);
  // In words the check does not know, only with a reason and never against a no.
  const u=open(pitch);refused(look(u,'--ok','màu xanh'));good(look(u,'--ok','màu xanh','--sure','they picked the green one'));assert.equal(state(u).yes[0].sure,'they picked the green one');
  refused(look(open(pitch),'--ok','không','--sure','they meant yes'));
  // A job from before there were stops goes on as it was.
  const old=project('cu');put(old,'.mega/new.json','{"pushed":0,"rounds":1,"stage":0,"ok":"làm đi"}');put(old,'.mega/IDEAS.md','10% | a\n'.repeat(8));const seen=good(look(old,...ASKED));assert(seen.includes(WORK) && seen.includes('làm đi'));
  // Its yes is weighed like any other.
  put(old,'.mega/new.json','{"pushed":1,"rounds":1,"stage":0}');for(const w of ['không','để xem','được không?','màu xanh'])refused(look(old,'--ok',w));assert(!state(old).ok);
  good(look(old,'--ok','màu xanh','--sure','they picked the green one'));assert.equal(state(old).ok,'màu xanh');put(old,'.mega/new.json','{"pushed":1,"rounds":1,"stage":0}');good(look(old,'--ok','đẹp, làm đi'));assert.equal(state(old).ok,'đẹp, làm đi');
}

// What was said stays said: in the chat that heard it, for the next one, and after a sketch.
function kept(){
  const d=project('nho'),x=(id,...a)=>node('look.cjs',[d,...a],{CODEX_THREAD_ID:id}),picture=(more={})=>{put(d,'.mega/looks-1/0.png','x');put(d,'.mega/new.json',JSON.stringify({...state(d),posters:[{name:'tuong',size:'1440x900',file:'.mega/looks-1/0.png'}],stage:1,...more}))};
  good(x('chat-a',...ASKED));good(node('look.cjs',[d,'--pitch',...lists,...ideas],{CODEX_THREAD_ID:'chat-a'}));
  // Another chat tells its own ideas in the same folder: an ok in the first one is not meant for them.
  const clouds=ideas.map((l,i)=>`${i+3}% | đám mây thứ ${i} trôi ngang trang | mây | thổi`);
  good(x('chat-b',...ASKED));good(node('look.cjs',[d,'--pitch',...lists,...clouds],{CODEX_THREAD_ID:'chat-b'}));
  const was=raw(d);assert.match(refused(x('chat-a','--ok','ok')),/another chat/);assert.match(refused(x('chat-a','--no','xấu')),/another chat/);assert.equal(raw(d),was);
  assert.match(good(x('chat-a',...ASKED)),/đám mây/);
  // A no without a number is on file too.
  good(x('chat-a','--no','nhìn phèn quá, gọi 0903123456'));assert.match(good(x('chat-c',...ASKED)),/They said no: "nhìn phèn quá, gọi \[ẩn\]"/);assert(!raw(d).includes('0903123456'));
  assert.match(x('chat-c','--ok','ok').err,/nhìn phèn quá.*--idea N.*--pitch/,'plain ok accepted after a no');
  good(x('chat-c','--ok','ừ cái thứ hai','--idea','2'));
  // A sketch that is drawn is shown, not drawn four times more.
  picture();let out=good(x('chat-c',...ASKED));assert.match(out,/show them/);assert.match(out,/looks-1\/0\.png/);assert(!out.includes(LOOKS));
  picture({rounds:3});assert(good(x('chat-c',...ASKED)).includes('looks('),'half the posters are not the end of the deep way');
  picture({posters:[...state(d).posters,{name:'khac',file:'khac.png'}]});fs.appendFileSync(path.join(d,'.mega/IDEAS.md'),'\nposter: tuong\n');
  out=good(x('chat-c','new'));assert(out.includes('looks-1/0.png')&&!out.includes('khac.png'),'reopened every sketch');
  picture({rounds:1,posters:[]});put(d,'.mega/shelf.json','[{"id":"tuong","verdict":"rejected","note":"chữ nhỏ quá"}]');assert.match(good(x('chat-c',...ASKED)),/Turned down here: "chữ nhỏ quá"/);
  const add=spawnSync('python',['-B','-X','utf8',path.join(S,'shelf.py'),'add',path.join(d,'.mega'),'--id','tuong-2','--img',path.join(__dirname,'plain/ben.png'),'--verdict','liked','--note','giữ cái này, hỏi anh Ba 0903.123.456'],{encoding:'utf8'});
  assert.equal(add.status,0,add.stderr);assert.equal(JSON.parse(fs.readFileSync(path.join(d,'.mega/shelf.json'),'utf8')).at(-1).note,'giữ cái này, hỏi anh Ba [ẩn]');assert(!files(d).some(f=>f.endsWith('.part')));
  // Started over with one word, the later steps still hold every guide they need.
  good(x('chat-c','new','--fresh'));assert.deepEqual(state(d).guides,['work','design','new']);
}

// A still ends with its picture: no link, no tryout, and nothing stays open for the next page.
function ended(){
  const d=project('bia-xong');good(look(d,...ASKED));good(pitch(d,[...lists.map(l=>l.startsWith('way:')?'way: cover':l),...ideas]));
  assert.match(refused(look(d,'--done','bia.png')),/Nothing is being built/);
  const out=good(look(d,'--ok','làm luôn'));assert.match(out,/A still:/);assert.match(out,/--done FILE/);assert.match(out,/cost\.py before/);
  assert.match(refused(look(d,'--done','bia.png')),/finished picture/);assert.match(refused(look(d,'--done','../ngoai.png')),/finished picture/);
  put(d,'.mega/nhap.png','x');
  for(const f of ['GHI-CHU.md','.mega/nhap.png','.mega/new.json'])assert.match(look(d,'--done',f).err,/finished picture/,'closed cover with '+f);
  put(d,'bia.png','x');assert.match(good(look(d,'--done','bia.png')),/Closed/);assert(!fs.existsSync(path.join(d,'.mega/new.json')));assert.match(good(look(d,...ASKED)),/drawn by lot/);
  const page=project('trang-xong');good(look(page,...ASKED));good(look(page,'--ok','làm luôn'));put(page,'a.png','x');assert.match(refused(look(page,'--done','a.png')),/tryout/);
}

function others(){
  // What people ask most: a fix, a small restyle, speed, a preview. None of them is asked for an idea.
  const d=project('sua');for(const g of [['work'],['work','aim'],['work','design'],['work','motion'],['design']]){const out=good(look(d,...g));assert(!/--pitch|STOP 1/.test(out),g.join());assert(!fs.existsSync(path.join(d,'.mega/new.json')))}
  assert.match(good(look(d,'work','motion')),/their own pages always move/);assert(!good(look(d,'work','design')).includes('hiện đại, nhưng tinh tế'));
  // A page that waits for an answer is set aside while something else gets fixed, and comes back whole.
  good(look(d,...ASKED));good(pitch(d));const before=raw(d);
  const out=good(look(d,'work'));assert(!fs.existsSync(path.join(d,'.mega/new.json')));assert.match(out,/waits/);
  good(look(d,...ASKED));assert.equal(raw(d),before);
  good(look(d,'work'));good(look(d,'--ok','ừ'));assert.equal(state(d).stop,'sketch');
  // One that is being built stays open.
  put(d,'.mega/new.json',JSON.stringify({...state(d),stop:'build',ok:'ừ'}));good(look(d,'work'));assert.equal(state(d).ok,'ừ');
  assert.match(good(look(d,'new','--fresh')),/drawn by lot/);assert.equal(state(d).stop,'words');assert(!state(d).ok && !state(d).yes?.length);
}

// A cover is told as what it is: nothing opens, nobody touches it, and its sketch has its own shape.
function still(){
  const d=project('bia'),as=way=>lists.map(l=>l.startsWith('way:')?'way: '+way:l);
  good(look(d,...ASKED));const told=good(pitch(d,[...as('cover'),...ideas]));
  assert.doesNotMatch(told,/finger|when it opens/);assert.match(told,/from afar/);assert.equal(good(look(d,...ASKED)).includes('from afar'),true,'a later chat tells it the same way');
  const drawn=good(look(d,'--ok','ừ được đó'));assert.match(drawn,/sizes:/);assert.doesNotMatch(drawn,/1440x900|420x900/);
  const e=project('trang');good(look(e,...ASKED));assert.match(good(pitch(e)),/what their finger does/);
}

// While another chat writes here, nothing of its job is replaced, answered or put aside.
function race(){
  const d=project('race');good(look(d,'new'));good(pitch(d));
  const was=raw(d),f=path.join(d,'.mega/new.json');
  for(const args of [['new'],['--ok','ok'],['--no','xấu','--idea','1']]){
    put(d,'.mega/new.json',was);
    const hook="const fs=require('fs'),read=fs.readFileSync;let once=true;fs.readFileSync=(f,...a)=>{const s=read(f,...a);if(once&&String(f).endsWith('new.json')){once=false;fs.writeFileSync(f,'{}')}return s};";
    const r=spawnSync(process.execPath,['-e',hook+'require("module").runMain()',path.join(S,'look.cjs'),d,...args],{encoding:'utf8',env});
    assert.equal(fs.readFileSync(f,'utf8'),'{}','slower chat overwrote new.json');
    assert.deepEqual(files(d),['.mega/new.json','GHI-CHU.md']);
    if(args[0]==='new')assert(r.status===0&&r.stdout.includes('ổ khóa cắt đôi'),r.stderr);
    else assert(r.status===2&&/another chat.*faster.*same command/i.test(r.stderr),r.stderr);
  }
}
function busy(){
  race();
  const d=project('ban'),lock={who:'Claude',id:'chat-khac',since:Date.now(),at:Date.now()};
  put(d,'.mega/lock.json',JSON.stringify(lock));assert.match(refused(look(d,...ASKED)),/chat-khac/);assert(!fs.existsSync(path.join(d,'.mega/new.json')),'a page is opened in the middle of their work');
  fs.rmSync(path.join(d,'.mega/lock.json'));good(look(d,...ASKED));good(pitch(d));const was=raw(d);put(d,'.mega/lock.json',JSON.stringify(lock));
  for(const a of [['work','new','--fresh'],['--ok','ừ'],['--no','chán'],['--pitch',...lists,...ideas.slice(0,6)]])assert.match(refused(look(d,...a)),/chat-khac/,a[0]);
  assert.match(good(look(d,'work')),/ANOTHER CHAT WRITES HERE/);assert.equal(raw(d),was);good(look(d,...ASKED));assert.equal(raw(d),was);assert.deepEqual(files(d),['.mega/lock.json','.mega/new.json','GHI-CHU.md']);
  put(d,'.mega/lock.json',JSON.stringify({...lock,at:Date.now()-31*60000}));good(look(d,'--ok','ừ'));assert.equal(state(d).stop,'sketch');
}

function paused(){
  const taste=(...a)=>node('taste.cjs',a),dir=path.join(home,'.mega-cook'),file=path.join(dir,'taste.jsonl'),kept=fs.readFileSync(file,'utf8');
  good(taste('pause'));
  const shot=()=>files(home).map(f=>[f,fs.readFileSync(path.join(home,f),'latin1')]);
  fs.writeFileSync(file,'{"broken');const still=shot(); // whoever reads it now stumbles
  const d=project('nghi');good(look(d,...ASKED));const out=good(pitch(d));assert(!out.includes('hiện đại'));good(look(d,'work','motion'));
  refused(taste('add','thích màu xanh'));for(const c of [['list'],['forget','x']]){const r=taste(...c);assert.match(r.all,/paused/);assert(!r.all.includes('hiện đại'))}
  assert.deepEqual(shot(),still);
  fs.writeFileSync(file,kept);good(taste('resume'));assert.match(good(taste('list')),/hiện đại, nhưng tinh tế/);
}

function deep(){
  const d=project('sau'),x=(...a)=>node('look.cjs',[d,...a],{MEGA_EFFORT:'xhigh'});
  good(x(...ASKED));assert.equal(state(d).rounds,3);good(pitch(d));
  const out=good(x('--ok','ừ'));assert.match(out,/Posters, not pages/);assert.match(out,/bar\.jpg/);assert.match(out,/idea they chose/);assert.doesNotMatch(out,/three strangest ideas/);assert.doesNotMatch(out,BUILD);
  put(d,'.mega/looks-1/0.png','x');put(d,'.mega/new.json',JSON.stringify({...state(d),stage:2,posters:[{name:'a',size:'1440x900',file:'.mega/looks-1/0.png'}]}));fs.appendFileSync(path.join(d,'.mega/IDEAS.md'),'\nposter: a\n');
  assert.match(good(x('--ok','ưng')),/Step 8\.[^]*Step 9\./);
  const w=project('sau-luon');good(node('look.cjs',[w,...ASKED],{MEGA_EFFORT:'xhigh'}));const waived=good(node('look.cjs',[w,'--ok','làm luôn'],{MEGA_EFFORT:'xhigh'}));
  assert.match(waived,/Posters, not pages[^]*three strangest ideas/);assert.equal(state(w).stop,'build');
}
try{words();notebook();flow();turned();skips();kept();ended();others();still();busy();deep();paused();console.log('stops ok')}
finally{fs.rmSync(top,{recursive:true,force:true,maxRetries:3})}

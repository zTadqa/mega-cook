'use strict';
const fs=require('node:fs'), path=require('node:path'), {execFileSync}=require('node:child_process');
const {pathToFileURL,fileURLToPath}=require('node:url'), {parseArgs}=require('node:util'), {createHash}=require('node:crypto');
const edge=require('./edge.cjs'), observe=require('./observe.cjs'), {save,place}=require('./keep.cjs');
const ways=require('./ways.cjs');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function local(value){
  try{
    const u=new URL(value);
    if(u.username||u.password)return false;
    if(u.protocol==='file:')return !u.hostname&&!/^[/\\]{2}/.test(decodeURIComponent(u.pathname))&&
      !/^file:[/\\]{2}[^/\\]/i.test(value)&&!/%(?:2f|5c)/i.test(u.pathname);
    return /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:[/?#]|$)/i.test(value)&&
      ['localhost','127.0.0.1','[::1]'].includes(u.hostname);
  }catch{return false}
}
function source(value){
  if(!value || /^\s*[/\\]{2}/.test(value))throw Error('Chỉ nhận tệp và địa chỉ cục bộ.');
  let u;
  if(local(value))u=new URL(value);
  else{
    if(/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[a-z]:[/\\]/i.test(value))throw Error('Địa chỉ không phải cục bộ.');
    const [file]=value.split(/[?#]/,1), name=path.resolve(file);
    if(/^[/\\]{2}/.test(name))throw Error('Không đọc ổ mạng.');
    u=new URL(pathToFileURL(place(name)||name).href+value.slice(file.length));
  }
  if(!local(u.href))throw Error('Địa chỉ không hợp lệ.');
  if(u.protocol!=='file:')return {url:u.href};
  const file=fs.realpathSync.native(fileURLToPath(u));
  if(/^[/\\]{2}/.test(file)||!fs.statSync(file).isFile())throw Error('Thiếu tệp cục bộ.');
  return {file,root:path.dirname(file),url:'http://127.0.0.1/'+encodeURIComponent(path.basename(file))+u.search+u.hash};
}
function playwright(){
  // Programs started from here need not search again.
  const own=dir=>{const pw=require(dir);process.env.MEGA_COOK_PLAYWRIGHT=dir;return pw};
  function find(dir){
    if(!dir)return;
    for(const id of [path.resolve(dir),path.join(path.resolve(dir),'playwright-core')]){
      try{if(fs.existsSync(path.join(id,'package.json')) && read(path.join(id,'package.json')).name==='playwright-core')return own(id)}catch{}
    }
    try{return own(path.dirname(require.resolve('playwright-core/package.json',{paths:[dir]})))}catch{}
  }
  const installed=find(process.env.MEGA_COOK_PLAYWRIGHT)||find(process.cwd())||find(__dirname);
  if(installed)return installed;
  try{
    const global=execFileSync(process.platform==='win32'?'cmd.exe':'npm',process.platform==='win32'?['/d','/c','npm.cmd root -g --offline']:['root','-g','--offline'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
    const pw=find(global)||find(path.join(global,'@playwright','cli'));
    if(pw)return pw;
  }catch{}
  const pw=find(path.join(process.env.TEMP||require('node:os').tmpdir(),'webvideo-test-tools','node_modules'));
  if(!pw)throw Error('Không tìm thấy playwright-core, thiếu nó thì không kiểm được trang nào. Báo cho người dùng, đừng tự cài.');
  return pw;
}
// What a browser refuses a page opened by a double click: module scripts, fetch, the pixels of its own pictures. The address used in run() hides that.
async function byHand(browser,file,size){
  const [width,height]=size.split('x').map(Number),said=new Set(),here=fs.realpathSync.native(process.cwd()),root=within(here,file)?here:path.dirname(file);
  const c=await enter(browser,{viewport:{width,height},acceptDownloads:false,serviceWorkers:'block'});
  let away=false;
  try{
    await c.route(()=>true,r=>{
      const url=r.request().url();
      if(/^(data|blob):/.test(url) || url.startsWith('file:') && local(url) && within(root,fileURLToPath(url)))return r.continue();
      away=true;return r.abort('blockedbyclient').catch(()=>{});
    });
    const p=await c.newPage();
    p.on('dialog',d=>d.dismiss().catch(()=>{}));
    p.on('pageerror',e=>{if(!away)said.add(e.message)});
    // A letter file asked for early is refused and loads all the same a moment later.
    p.on('console',m=>{const s=m.text();if(m.type()==='error' && /origin 'null'|scheme "file"/.test(s) && !s.startsWith('Access to font'))said.add(s)});
    await p.goto(pathToFileURL(file).href,{waitUntil:'load',timeout:12000});await sleep(700);
  }finally{await c.close()}
  return [...said];
}
// Asked before a program writes anything: is there something to look at the page with?
function ready(){
  playwright();
  const homes=['ProgramFiles(x86)','ProgramFiles','LOCALAPPDATA'].map(k=>process.env[k]).filter(Boolean);
  if(process.platform==='win32' && !homes.some(d=>fs.existsSync(path.join(d,'Microsoft/Edge/Application/msedge.exe'))))throw Error('Không tìm thấy trình duyệt Edge trên máy này.');
}
function within(root,file){
  const rel=path.relative(root,file);
  return rel!=='..' && !rel.startsWith('..'+path.sep) && !path.isAbsolute(rel);
}
function serve(src,over){
  if(!src.root)return src;
  if(over){
    // What this job made was not there before. A file with a copy among the old ones is one it changed.
    const notes='.mega/ours.json',made=fs.existsSync(notes)?Object.keys(read(notes)).filter(f=>!fs.existsSync(path.join(over,f)) && fs.existsSync(f)):[];
    return {...serve(src),over:fs.realpathSync.native(over),made:new Set(made.map(f=>fs.realpathSync.native(f)))};
  }
  const root=fs.realpathSync.native(process.cwd());
  if(!within(root,src.root) || root===src.root)return src;
  const prefix=path.relative(root,src.root).split(path.sep).map(encodeURIComponent).join('/');
  const u=new URL(src.url);u.pathname='/'+prefix+u.pathname;
  return {root,url:u.href,fallback:src.root};
}
// The old version of a page that needs its server runs beside the new one, on a port of its own. Only the address of the server given: same page there.
function twin(value,src){
  const {url,root}=source(value),u=new URL(url),now=new URL(src.url);
  if(root)throw Error('--before phải là địa chỉ của bản cũ đang chạy trên máy.');
  if(u.pathname==='/' && !u.search && !u.hash){u.pathname=now.pathname;u.search=now.search;u.hash=now.hash}
  if(u.href===now.href)throw Error('Bản cũ và bản mới đang là cùng một địa chỉ.');
  return {url:u.href};
}
// A picture that arrived and is none. One that is missing or was kept out is told as that.
const hollow=async()=>{
  for(const e of document.images)if(e.complete && !e.naturalWidth && e.currentSrc){
    const got=await fetch(e.currentSrc).then(r=>r.ok,()=>false);
    if(got && await e.decode().then(()=>false,()=>true))return true;
  }
  return false;
};
const answers=src=>fetch(src.url,{redirect:'manual',signal:AbortSignal.timeout(9000)}).then(r=>r.body?.cancel(),
  ()=>{throw Error('Không có máy chủ nào trả lời ở '+new URL(src.url).origin+'. Bật nó lên rồi chạy lại.')});
// Live connections stay on this machine like everything else.
const sockets=(c,outside=()=>{})=>c.routeWebSocket('**/*',s=>{
  const u=new URL(s.url());
  if(local(u.href.replace(/^ws/,'http')))return void s.connectToServer();
  outside(u);s.close();
});
// The plain way through a page, nothing judged.
async function perform(p,actions){
  for(const action of actions){
    const [op,x,y]=command(action);
    if(['click','hover','focus'].includes(op))await p[op](x);
    else if(op==='key')await p.keyboard.press(x);
    else if(op==='type'||op==='compose'){if(y!=null)await p.click(x);await p.keyboard.insertText(y??x)}
    else if(op==='wheel')await p.mouse.wheel(y==null?0:+x,+(y??x));
    else if(op==='back')await p.goBack();
    else if(op==='wait')await p.waitForTimeout(+x);
    else throw Error('Thao tác lạ: '+op);
  }
}
const sameplace=(a,b)=>new URL(a).pathname.replace(/\/+$/,'')===new URL(b).pathname.replace(/\/+$/,'');
const locked=(p,selectors=[])=>p.evaluate(selectors=>[...document.querySelectorAll('input[type=password]')].some(e=>{
  if(!e.checkVisibility({visibilityProperty:true,opacityProperty:true}) || !e.offsetWidth || !e.offsetHeight)return false;
  return !selectors.some(sel=>{
    try{const field=document.querySelector(sel);return field===e || !!e.form && (e.form.contains(field) || field?.form===e.form)}
    catch{return false}
  });
}),selectors);
function readPost(req){
  const body=req.postData()||'';
  const query=q=>typeof q==='string' && /^\s*(?:(?:query|fragment)\b[^{}]*)?\{\s*(?:[_a-z]|\.\.\.)[^]*\}\s*$/i.test(q) && !/\bmutation\b/i.test(q);
  let writes=false,data;
  try{
    data=JSON.parse(body||'{}',(key,v)=>{
      if(/^(action|op|operation|method|cmd|mutation)$/i.test(key) && !(typeof v==='string' && /^(get|list|read|search|find|query|fetch)$/i.test(v)))writes=true;
      if(key==='query' && typeof v==='string' && /\bmutation\b/i.test(v))writes=true;
      return v;
    });
  }catch{return query(body)}
  return !writes && (query(data?.query) || /\/(graphql|search|query|filter|find|list)\/?$/i.test(new URL(req.url()).pathname));
}
// A made-up account opens the page once, every window after that starts signed in. Local servers only, routeLocal lets nothing else out.
async function signIn(browser,src,door){
  const c=await browser.newContext({viewport:{width:1000,height:800},acceptDownloads:false,serviceWorkers:'block'});
  try{
    if(!src.root)await c.grantPermissions(['local-network-access'],{origin:new URL(src.url).origin});
    await c.route('**/*',r=>routeLocal(r,src,()=>{},()=>{},new Set()));
    await sockets(c);
    const p=await c.newPage();
    p.setDefaultTimeout(5000);
    await p.goto(src.url,{waitUntil:'domcontentloaded',timeout:12000});
    await perform(p,door.do);
    const seen=door.expect.map(command).filter(([op])=>/^(visible|not-covered|clean|inside)$/.test(op));
    for(const [,sel] of seen)await p.waitForSelector(sel,{state:'visible'});
    for(let i=0;!seen.length && i<40 && await locked(p).catch(()=>true);i++)await sleep(100);
    if(!seen.length && await locked(p))throw Error('vẫn đứng ở trang đăng nhập');
    return {state:await c.storageState({indexedDB:true}),tab:await p.evaluate(()=>({...sessionStorage}))};
  }finally{await c.close()}
}
// A window that is already inside. What a tab keeps for itself Playwright does not carry over.
async function enter(browser,options,pass){
  const c=await browser.newContext({...options,storageState:pass?.state});
  if(pass && Object.keys(pass.tab).length)await c.addInitScript(tab=>{for(const k in tab)if(sessionStorage.getItem(k)===null)sessionStorage.setItem(k,tab[k])},pass.tab);
  return c;
}
const digest=bytes=>createHash('sha1').update(bytes).digest('hex');
// The file that answers a path. The folder with the old version comes first.
function locate(src,name){
  for(const root of [src.over,src.root,src.fallback].filter(Boolean)){
    const candidate=path.join(root,name.endsWith('/')?name+'index.html':name);
    if(!fs.existsSync(candidate))continue;
    const file=fs.realpathSync.native(candidate);
    if(!src.made?.has(file) && within(root,file) && fs.statSync(file).isFile())return file;
  }
}
// skip(text,true) means evidence is missing. Without true the check simply does not apply here.
async function routeLocal(route,src,skip,outside,missing){
  const req=route.request(),u=new URL(req.url());
  const absent=()=>{if(u.pathname!=='/favicon.ico')missing.add(u.pathname)};
  try{
    if(!local(u.href)){
      outside(u,req.resourceType());
    }else if(!src.root && /^https?:$/.test(u.protocol)){
      const response=await route.fetch({maxRedirects:0,timeout:8000});
      const to=response.headers().location;
      if(response.status()===404)absent();
      if(to && response.status()>=300 && response.status()<400){
        const next=new URL(to,u);
        if(!local(next.href) || !/^https?:$/.test(next.protocol)){
          outside(next,req.resourceType());return await route.abort('blockedbyclient');
        }
      }
      return await route.fulfill({response});
    }else if(src.root && u.origin==='http://127.0.0.1' && /^(GET|HEAD)$/.test(req.method())){
      const name=decodeURIComponent(u.pathname.slice(1));
      if(!/[:\\\0]/.test(name) && !name.split('/').includes('..') && !name.startsWith('/')){
        const file=locate(src,name);
        if(src.served){ // two sizes that got different bytes are no evidence to keep
          const sha=file?digest(fs.readFileSync(file)):null;
          src.served.set(name,src.served.has(name) && src.served.get(name)!==sha?'mixed':sha);
        }
        if(file)return await route.fulfill({path:file});
        absent();
      }else skip('Chặn đường dẫn ngoài phạm vi: '+u.pathname,true);
    }else skip('Chặn yêu cầu ngoài phạm vi: '+u.origin+u.pathname,/^(GET|HEAD)$/.test(req.method()));
  }catch(e){if(!/closed/i.test(e.message))skip('Không tải được '+u.pathname+' ('+(e.code||e.name)+')',req.resourceType()!=='eventsource')}
  await route.abort('blockedbyclient').catch(()=>{});
}
const messages={
  missing:'Không tìm thấy tệp cục bộ mà trang cần.',
  picture:'Ảnh có tệp nhưng không hiện ra được.',
  still:'Không thấy chuyển động trong những giây mở trang.',
  outside:'Có chuyển động diễn ra ngoài phần màn hình nhìn thấy.',
  reduced:'Máy đang giảm chuyển động. Trang có thể đổi hoặc bỏ hiệu ứng.',
  hidden:'Khi chuyển sang thẻ đã mở sẵn, hiệu ứng đầu trang đã chạy hết.',
  focus:'Khi bấm vào ô nhập, một khung đậm gần đen hiện ra.',
  value:'Nội dung trong ô khác với chữ vừa gõ hoặc sửa.',
  faded:'Một phần nét chữ vẫn nhạt sau khi gõ xong.',
  ink:'Chữ đã nhập có dấu hiệu bị che khuất.',
  block:'Khi đang gõ dấu, một mảng màu xuất hiện sau chữ rồi biến mất.',
  caret:'Con trỏ có vẻ đè lên nét chữ hoặc đứng sai đầu khi gõ dấu.',
  cut:'Một phần dòng chữ bị mép khung cắt mất.',
  covered:'Có lớp khác che lên dòng chữ.',
  header:'Khi cuộn, chữ nằm dưới thanh cố định và khó đọc.',
  last:'Mục cuối danh sách nằm ngoài khung và không cuộn tới được.',
  blank:'Màn hình không còn nội dung nhìn thấy sau khi trang ổn định.',
  console:'Trang báo lỗi trong lúc sử dụng.',
  double:'Bấm đúp mở thẳng tệp thì trang hỏng, vì trình duyệt không cho một tệp nạp module, fetch hay đọc hình của tệp khác. Viết kiểu bấm đúp vẫn chạy, hoặc thử và chỉ đưa link của preview.cjs.',
  keyboard:'Khi bàn phím điện thoại hiện lên, chỗ này bị che hoặc không kéo tới được.',
  back:'Vào một mục rồi bấm lùi lại thì không về đúng chỗ đang xem.',
  scene:'Cảnh 3D bị ngắt giữa chừng rồi chạy tiếp thì hình không hiện lại.',
  stretched:'Xoay màn hình giữa chừng rồi xoay lại thì cảnh 3D bị méo.',
  slower:'Các khung hình đến chậm hơn rõ rệt so với lần đo trước.',
  same:'Chỗ phải y như cũ đã khác bản cũ.',
  moved:'Chỗ phải y như cũ chỉ đổi chỗ đứng, hình vẫn y như cũ.',
  unproven:'Chưa bước nào hỏng trên bản cũ, nên chưa chứng minh được là đã sửa đúng lỗi.'
};
function stats(gaps){
  const d=gaps.filter(x=>x>0).sort((a,b)=>a-b),n=d.length;
  const q=p=>n?+d[Math.ceil(n*p)-1].toFixed(1):null;
  const median=n?+((d[(n-1)>>1]+d[n>>1])/2).toFixed(1):null;
  return {n,median,p95:q(.95),longest:q(1)};
}
function openingKinds(m,other){
  const kinds=[];
  if(other && ((!m.moves && other.moves) || (!m.finite.length && other.finite.length)))kinds.push('reduced');
  if(m.samples && !m.moves && !other?.moves && !m.outside.length)kinds.push('still');
  if(m.outside.length && (!m.moves || !m.finite.length))kinds.push('outside');
  return kinds;
}
// Steps accept ["type", "#name", "An"], {"type":["#name","An"]} or {action, selector, text}.
function command(x){
  if(Array.isArray(x))return x;
  if(typeof x==='string')return x.split(/ (.*)/s).slice(0,2);
  const op=x.action||x.kind||x.op||x.check;
  if(op)return [op,x.selector??x.key??x.ms??x.deltaY??x.value,x.text??x.parent??(x.selector?x.value:undefined)];
  const [k,v]=Object.entries(x)[0];
  if(v && typeof v==='object' && !Array.isArray(v))return command({...v,op:k});
  return [k,...[v].flat()];
}
async function run(browser,src,dir,sizes,steps,baseline,limit,quick=false,over=null,same=[],compare=!!over,every=!quick){
  src=serve(src,over);
  if(over)src.served=new Map();
  const report={url:src.url,quick,outside:[],broken:[],look:[],skipped:[],lost:[],runs:[]},seen=new Map(),began=Date.now();
  const photos=new Map(),locations=new Map(),door=steps.find(s=>s.login);
  let pass,shut;
  if(door)try{pass=await signIn(browser,src,door)}catch(e){shut=e.message.split('\n')[0]}
  async function visit(viewport,motion,hidden,{skip=()=>{},outside=()=>{},missing=new Set(),errors=new Set(),alone=()=>false}={}){
    const c=await enter(browser,{viewport,reducedMotion:motion,acceptDownloads:false,serviceWorkers:'block'},pass);
    try{
      if(!src.root)await c.grantPermissions(['local-network-access'],{origin:new URL(src.url).origin});
      const blocked=new Set();
      const route=r=>{
        const method=r.request().method();
        if(!src.root && alone() && (/^(PUT|PATCH|DELETE)$/.test(method) || method==='POST' && !readPost(r.request()))){
          blocked.add('fetch');skip('Tự bấm quanh thì không gửi '+method+' '+new URL(r.request().url()).pathname);
          return r.abort('blockedbyclient').catch(()=>{});
        }
        return routeLocal(r,src,skip,(u,type)=>{outside(u,type);blocked.add(type)},missing);
      };
      await c.route('**/*',route);
      await sockets(c,outside);
      const p=await c.newPage();
      p.setDefaultTimeout(4000);
      await p.route('**/*',route);
      p.on('dialog',d=>d.dismiss().catch(()=>{}));
      function error(text){
        if((blocked.has('script') && /is not defined|Cannot read properties of undefined|is not a (function|constructor)|imported module/i.test(text)) ||
           (['fetch','xhr','script'].some(t=>blocked.has(t)) && /Failed to fetch|NetworkError|Load failed/i.test(text)))skip(text.slice(0,250));
        else errors.add(text.slice(0,250));
      }
      p.on('pageerror',e=>error(e.message));
      p.on('console',m=>{
        if(m.type()==='error' && !/ERR_BLOCKED_BY_CLIENT/.test(m.text()) && !/\/favicon\.ico(?:[?#]|$)/.test(m.location().url))error(m.text());
      });
      if(hidden!==undefined)await p.addInitScript(observe,hidden);
      const res=await p.goto(src.url,{waitUntil:'domcontentloaded',timeout:12000});
      if(!res?.ok())throw Error('Không mở được trang ('+res?.status()+')');
      return p;
    }catch(e){await c.close();throw e}
  }
  const widest=[...sizes,...steps.map(s=>s.size).filter(Boolean)].map(z=>z.split('x').map(Number)).sort(([w,h],[x,y])=>x-w||y-h)[0];
  const wanted=sizes;
  if(!every){
    const fixed=steps.flatMap(s=>s.size?[s.size]:sizes);
    sizes=[...new Set(fixed.length?fixed:[sizes[0]])];
  }
  // A remembered step at a size nobody asked for still runs, without the full tour.
  const extra=!every?[]:[...new Set(steps.map(s=>s.size).filter(z=>z && !sizes.includes(z)))],tour=quick;
  if(quick)report.unseen=[...wanted.filter(z=>!sizes.includes(z)),'gõ thử từng ô, bấm quanh, cuộn, lùi lại','phông chữ, thẻ ẩn, lúc đứng yên',...(compare?[]:['tương phản, chữ nhỏ, chỗ chạm'])];
  // Mostly waiting, so two sizes wait together, each in its own context. Where frames are judged by the clock they take turns.
  const timed=steps.some(s=>s.expect.some(x=>command(x)[0]==='max-gap-ms')),together=report.together=!timed && (!baseline || !!baseline.together);
  const logs=[];let share;const shared=new Promise(done=>{share=done});
  const tours=[...sizes,...extra].map(size=>async()=>{
    const quick=tour || extra.includes(size);
    const [width,height]=size.split('x').map(Number),start=Date.now(),errors=new Set();
    const row={size,timing:{},actions:[],fields:[],steps:[]};
    report.runs.push(row);
    const log=[],met=new Map();logs.push(log);
    const skip=(s,lost)=>log.push({skip:size+' · '+s,lost}),byhand=hand=>log.push({hand});
    let page,cdp,context,findings,alone=false; // alone: nobody asked for these clicks
    const missing=new Set();
    // A letter shape, a page behind a link or an embedded one may stay away. A picture, style, program or data may not.
    function outside(u,type){
      if(u.hostname)log.push({host:u.hostname});
      skip('Không tải từ ngoài máy: '+u.hostname,!/^(font|document|ping|eventsource|other)$/.test(type) &&
        !(type==='stylesheet' && /^(fonts\.googleapis\.com|fonts\.bunny\.net|use\.typekit\.net)$/.test(u.hostname)));
    }
    async function shot(box){
      const [x,y,w,h]=box||[0,0,width,height],cw=Math.min(width,440,Math.max(w+36,180)),ch=Math.min(height,190,Math.max(h+36,85));
      const clip={x:Math.round(Math.max(0,Math.min(width-cw,w>cw?x-12:x+(w-cw)/2))),y:Math.round(Math.max(0,Math.min(height-ch,y+(h-ch)/2))),width:cw,height:ch};
      return page.screenshot({clip,caret:'initial',timeout:4000}).catch(e=>{skip('Ảnh: '+e.message.split('\n')[0])});
    }
    // Same name in the old and the new run, so the sheet can pair them.
    async function keep(name,box){
      const w=Math.min(width,356),h=Math.min(height,220),mid=(at,len,whole,part)=>Math.round(Math.max(0,Math.min(whole-part,at+(len-part)/2)));
      const clip=box?{x:mid(box[0],box[2],width,w),y:mid(box[1],box[3],height,h),width:w,height:h}:{x:0,y:0,width,height};
      if(box)(row.clips??={})[name]=[clip.x,clip.y,w,h];
      await page.screenshot({clip,caret:'initial',timeout:4000,path:path.join(dir,name+'-'+size+'.png')}).catch(e=>skip('Ảnh: '+e.message.split('\n')[0],true));
    }
    async function note(kind,place,box,detail,level='look',sentence=messages[kind],image,key=kind,targets=[]){
      for(const sel of targets)findings?.get(sel)?.add(kind);
      const item={size,kind,place,detail,level,sentence,image,key},was=met.get(key);
      log.push(item);
      // A picture where this size first meets the fault, and again where it proves worse.
      if(limit && (!was || was!=='broken' && level==='broken')){met.set(key,level);item.image||=await shot(box)}
    }
    const open=(motion=null,hidden=false)=>visit({width,height},motion,hidden,{skip,outside,missing,errors,alone:()=>alone});
    const end=()=>page.evaluate(()=>window.__tryout.stop());
    const begin=sel=>page.evaluate(s=>window.__tryout.start(s),sel);
    async function settle(max=1300){
      await sleep(170);
      // On one slow CPU an animation can start late, so ask again after waiting.
      for(let left=max;left>0;){
        const delay=await page.evaluate(()=>window.__tryout.delay());
        if(!(delay>0))break;
        const ms=Math.min(left,delay+90);await sleep(ms);left-=ms;
      }
    }
    async function scan(targeted=false){
      const checks=await page.evaluate(only=>window.__tryout.inspect(only),targeted);
      for(const {kind,place,box,detail,targets} of checks)await note(kind,place,box,detail,['last','blank'].includes(kind)?'broken':'look',undefined,null,kind,targets);
      for(const file of missing)await note('missing',file,null,file,'broken');
      if(row.motion==='reduce' && await page.evaluate(()=>window.__tryout.calm()))await note('reduced','Trang');
      if(errors.size)await note('console','Trang',null,[...errors],'broken');
    }
    async function openings(){
      const first=report.runs[0],measured=(async()=>{
        await sleep(1700);await settle(3900);
        row.timing.opening=stats(await end());
        return row.opening=await page.evaluate(()=>window.__tryout.motion());
      })();
      // Side by side the two control pages open together with this one. Taking turns they wait, so nothing disturbs the clock.
      if(!together)await measured;
      const free=async()=>{
        if(row.motion!=='reduce')return void skip('Máy đã cho phép chuyển động, không cần đối chứng');
        const p=await open('no-preference'),since=Date.now();
        try{
          const delay=await p.evaluate(()=>window.__tryout.delay()),m=await measured;
          await sleep((m.finite.length?2400:Math.min(4700,Math.max(2100,delay+150)))-(Date.now()-since));
          row.unrestricted=await p.evaluate(()=>window.__tryout.motion());
        }finally{await p.context().close()}
      };
      const behind=async()=>{
        const p=await open(null,true),since=Date.now();
        try{
          const m=await measured;
          await sleep(Math.min(5300,Math.max(1750,m.end+350))-(Date.now()-since));
          const dwell=Date.now()-since;
          const before=await p.evaluate(()=>{const t=window.__tryout,b=t.motion();t.reveal();return b});
          await sleep(1500);
          const after=await p.evaluate(()=>window.__tryout.motion());
          const lost=m.finite.filter(n=>before.finite.includes(n)&&!after.visible.includes(n));
          row.background={dwell,before,after,lost};
          if(lost.length && !after.finite.length)return [lost,await p.screenshot({clip:{x:0,y:0,width:Math.min(width,440),height:Math.min(190,height)}})];
        }finally{await p.context().close()}
      };
      // Neither answer depends on the size, and both mostly wait, so they are asked once and wait together.
      const [m,late]=await Promise.all([measured,row===first?Promise.all([free(),behind()]).then(([,x])=>{share(row.unrestricted);return x}):shared.then(u=>{row.unrestricted=u})]);
      for(const kind of openingKinds(m,row.unrestricted))await note(kind,'Mở trang',null,kind==='outside'?m.outside:row.unrestricted?.visible);
      if(late)await note('hidden','Thẻ ẩn',null,late[0],'look',messages.hidden,late[1]);
    }
    async function fonts(field){
      try{
        const pairs=field?await field.evaluate(e=>window.__tryout.fonts(e)):await page.evaluate(()=>window.__tryout.fonts());
        if(!pairs.length){if(!field)skip('Không có chữ tiếng Việt nhìn thấy khi quét trang');return}
        await cdp.send('DOM.getDocument',{depth:0});
        const cache=new Map();
        async function family(i){
          if(cache.has(i))return cache.get(i);
          const {result}=await cdp.send('Runtime.evaluate',{expression:'window.__tryout.nodes['+i+']',objectGroup:'glyphs'});
          const {nodeId}=await cdp.send('DOM.requestNode',{objectId:result.objectId});
          const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
          const name=fonts.filter(f=>f.glyphCount).map(f=>f.familyName).join(', ');
          cache.set(i,name);return name;
        }
        for(const {base,source,accent,letter,place,box,targets} of pairs){
          const a=await family(base),b=await family(accent);
          if(!a || !b){skip('Chưa xác minh phông của '+letter);continue}
          const rendered=source==null?null:await family(source);
          (row.fonts??=[]).push({place,letter,base:a,actual:b,rendered});
          if(rendered && !rendered.includes(b))continue;
          if(a!==b){
            await note('font',place,box,{letters:[letter],base:a,actual:{[letter]:b}},'look','Chữ “'+letter+'” hiện bằng phông khác với chữ “a”.',null,'font:'+a,targets);
          }
        }
      }catch(e){skip('Phông chữ: '+e.message,true)}
      finally{await page.evaluate(()=>window.__tryout.remove?.());await cdp.send('Runtime.releaseObjectGroup',{objectGroup:'glyphs'}).catch(()=>{})}
    }
    async function typeText(text){
      const kb=page.keyboard;
      for(const c of text.normalize('NFC')){
        const base=c.normalize('NFD')[0].replace('đ','d').replace('Đ','D');
        if(base!==c && /[a-z]/i.test(base)){
          await kb.type(base);await kb.press('Backspace');await kb.insertText(c);
        }else await kb.type(c);
      }
    }
    const readInk=f=>f.evaluate(e=>window.__tryout.ink(e));
    const readValue=f=>f.evaluate(e=>window.__tryout.value(e));
    async function compose(f,text,box,want=text){
      await cdp.send('Input.imeSetComposition',{text,selectionStart:0,selectionEnd:text.length});
      await sleep(310);
      const composing=await readInk(f),during=await readValue(f);
      const image=composing.background || composing.caret?await shot(box):null;
      // A sanitizer which rewrites the value has already ended the composition.
      if(during===want || !filtered(want,during))await cdp.send('Input.insertText',{text});
      await sleep(510);
      const dry=await readInk(f);
      return {composing,dry,image,during};
    }
    async function printChecks(f,info,printed,composed){
      const {place,box,targets}=info;
      const flag=(kind,detail,image)=>note(kind,place,box,detail,'look',undefined,image,kind,targets);
      if(printed.faded)await flag('faded',printed);
      if(printed.covered||printed.missing)await flag('ink',printed);
      if(printed.caret)await flag('caret',printed);
      if(composed){
        const {composing,dry,image}=composed;
        if(composing.background>dry.background || composing.fill!==dry.fill)await flag('block',composing,image);
        if(composing.caret)await flag('caret',composing,image);
      }
      await fonts(f);
    }
    const strip=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D');
    function filtered(want,actual){
      return actual===strip(want) || actual===want.replace(/\D/g,'') || actual===want.replace(/[^\x00-\x7F]/g,'');
    }
    async function typing(){
      const fields=await page.evaluateHandle(()=>window.__tryout.fields());
      const count=await fields.evaluate(a=>a.length),gaps=[],kb=page.keyboard;
      if(!count)skip('Không có ô nhập nhìn thấy');
      if(count>4)skip((count-4)+' ô vượt hạn mức');
      for(let i=0;i<Math.min(count,4);i++){
        const f=(await fields.getProperty(String(i))).asElement();
        const info=()=>f.evaluate(e=>window.__tryout.focusInfo(e)),initial=await info(),{place,box}=initial;
        const trial={place,checks:{}};
        let unexpected=false;
        row.fields.push(trial);
        async function check(stage,want){
          const actual=await readValue(f);
          trial.checks[stage]=actual===want;
          if(actual!==want && !filtered(want,actual))unexpected=true;
        }
        const clear=async()=>{await kb.press('Control+a');await kb.press('Backspace')};
        try{
          await f.click();await sleep(220);
          if(!initial.dark && (await info()).dark)await note('focus',place,box);
          await clear();await begin();
          await kb.type('aaa',{delay:75});await check('plain','aaa');
          await typeText('ễ');await check('unikey','aaaễ');
          await typeText('ă');await sleep(530);await check('accent','aaaễă');
          gaps.push(...await end());
          const printed=trial.settled=await readInk(f);
          await printChecks(f,initial,printed);
          await clear();
          const text='ăádwasdwas';
          const result=await compose(f,text,box);
          Object.assign(trial,{composing:result.composing,committed:result.dry});
          trial.checks.composing=result.during===text;
          await check('committed',text);
          const {dry,composing,image}=result;
          if(composing.background>dry.background || composing.fill!==dry.fill)await note('block',place,box,composing,'look',messages.block,image);
          if(dry.caret){await kb.press('ArrowLeft');await kb.press('ArrowRight');await sleep(95)}
          if(composing.caret||dry.caret)await note('caret',place,box,dry.caret?dry:composing,'look',messages.caret,dry.caret?null:image);
          await kb.press('End');await kb.press('Shift+ArrowLeft');await kb.press('Shift+ArrowLeft');
          const selected=await f.evaluate(e=>e.selectionEnd==null?null:e.selectionEnd-e.selectionStart);
          if(selected!=null)trial.checks.select=selected===2;
          else skip(place+' · Không đọc được vùng bôi chọn');
          await kb.press('End');
          for(let j=0;j<Math.floor(text.length/2);j++)await kb.press('ArrowLeft');
          await kb.insertText('x');await sleep(200);
          const mid=Math.ceil(text.length/2);await check('edit',text.slice(0,mid)+'x'+text.slice(mid));
          const constrained=await f.evaluate(e=>e.maxLength>=0 && e.maxLength<11 || e.hasAttribute('pattern'));
          if(Object.values(trial.checks).includes(false)){
            if(constrained)skip(place+' · Ô có giới hạn độ dài hoặc mẫu nhập');
            else await note('value',place,box,trial.checks,unexpected?'broken':'look');
          }
          await clear();await sleep(120);await check('clear','');
          if(!trial.checks.clear)await note('value',place,box,trial.checks,'broken');
          await f.evaluate(e=>e.blur());await scan();
        }catch(e){await end().catch(()=>{});skip(place+' · '+e.message.split('\n')[0],true)}
      }
      if(count && width<700)await keyboard(fields,Math.min(count,4));
      if(gaps.length)row.timing.typing=stats(gaps);
    }
    // The keyboard of a phone takes the lower part of the screen. The field and the way on must still be reachable above it.
    async function keyboard(fields,n){
      try{
        await page.setViewportSize({width,height:Math.round(height*.56)});await sleep(260);
        const hidden=new Map();
        for(let i=0;i<n;i++)for(const x of await (await fields.getProperty(String(i))).asElement().evaluate(e=>window.__tryout.above(e)))hidden.set(x.place,x);
        for(const {place,box} of hidden.values())await note('keyboard',place,box,null);
      }catch(e){skip('Bàn phím điện thoại · '+e.message.split('\n')[0],true)}
      finally{await page.setViewportSize({width,height});await page.evaluate(()=>scrollTo(0,0));await sleep(160)}
    }
    // Into a page from halfway down and back again: the same address, the same place.
    async function returning(){
      await page.goto('about:blank');
      alone=false;
      await page.goto(src.url,{waitUntil:'domcontentloaded',timeout:12000});await settle();
      alone=true;
      const way=await page.evaluate(()=>window.__tryout.wayIn());
      if(!way)return;
      await sleep(250);
      const from=await page.evaluate(()=>[location.href,scrollY]);
      // What a page sends while it opens is its own doing, not our click.
      // Not before the new page has arrived: what our click made the old one send can come in after the new address was asked for.
      let asked=false,arrive;const arrived=new Promise(done=>{arrive=done});
      const asks=r=>{try{if(r.isNavigationRequest() && r.method()==='GET' && r.frame()===page.mainFrame())asked=true}catch{}};
      const opens=f=>{if(asked && f===page.mainFrame()){alone=false;arrive()}};
      page.on('request',asks);page.on('framenavigated',opens);
      try{
      await page.mouse.click(...way.point);await sleep(170);
      if(asked)await Promise.race([arrived,sleep(4500)]);
      await settle();
      if(page.url()===from[0])return;
      row.actions.push('into '+way.name);
      await page.goBack({waitUntil:'domcontentloaded',timeout:4500});await settle();await sleep(250);
      const at=await page.evaluate(()=>[location.href,scrollY]);
      if(at[0]!==from[0] || Math.abs(at[1]-from[1])>height*.6)await note('back',way.name,null,{from,at});
      await scan();
      }finally{page.off('request',asks);page.off('framenavigated',opens);alone=true}
    }
    // A 3D picture is cut off in the middle of a drag: pointer lost, page hidden, screen turned, graphics card gone and back.
    async function interrupted(){
      alone=true;
      const at=await page.evaluate(()=>window.__tryout.scene());
      if(!at)return;
      const colours=async box=>{
        const [x,y,w,h]=box,png=await page.screenshot({clip:{x:Math.max(0,x),y:Math.max(0,y),width:Math.min(w,width-Math.max(0,x)),height:Math.min(h,height-Math.max(0,y))},timeout:4000});
        return page.evaluate(s=>window.__tryout.colours(s),png.toString('base64'));
      };
      const [x,y,w,h]=at.box,was=await colours(at.box);
      await page.mouse.move(x+w/2,y+h/2);await page.mouse.down();await page.mouse.move(x+w*.7,y+h*.4,{steps:4});
      await page.evaluate(()=>window.__tryout.breakOff());
      await page.setViewportSize({width:height,height:width});await sleep(300);
      await page.setViewportSize({width,height});await page.mouse.up();
      await sleep(300);await page.evaluate(()=>window.__tryout.breakOff(true));await sleep(1300);
      const now=await page.evaluate(()=>window.__tryout.scene()),left=now?await colours(now.box):0;
      row.scene={was,left};
      if(now?.lost || was>3 && left<=Math.max(2,was*.15))await note('scene',at.name,now?.box||at.box,{was,left},'broken');
      else if(now && Math.abs(now.stretch/at.stretch-1)>.06)await note('stretched',at.name,now.box,{before:at.stretch,after:now.stretch});
      byhand('3D: chất liệu, phản chiếu, mặt cắt xuyên nhau, bóng tiếp xúc, nhìn cả ở góc trung gian');
      await scan();
    }
    async function walk(){
      const used=new Set(),kb=page.keyboard;
      const click=async()=>{
        const controls=await page.evaluate(real=>window.__tryout.controls(real),!src.root);
        const next=controls.find(c=>!used.has(c.name));
        if(!next)return false;
        used.add(next.name);row.actions.push('click '+next.name);
        await page.mouse.click(...next.point);return true;
      };
      async function wheel(sign){
        const {point,amount}=await page.evaluate(()=>window.__tryout.wheel());
        await page.mouse.move(...point);await page.mouse.wheel(0,sign*amount);
      }
      const back=()=>page.goBack({waitUntil:'domcontentloaded',timeout:4500});
      for(const op of ['click','wheel','up','ArrowRight','ArrowLeft','click','wheel','back']){
        try{
          const timed=op==='click' && !row.timing.turn;
          if(timed)await begin();
          if(op==='click'){
            if(!await click()){if(timed)await end();continue}
          }else{
            if(op==='back'){
              const {entries,currentIndex}=await cdp.send('Page.getNavigationHistory');
              if(!/^https?:/.test(entries[currentIndex-1]?.url)){
                const prev=(await page.evaluate(()=>window.__tryout.controls())).find(c=>/back|prev|trước|quay lại/i.test(c.name));
                if(!prev){skip('Không có trang trước');continue}
                await page.mouse.click(...prev.point);row.actions.push('back '+prev.name);await settle();await scan();continue;
              }
            }
            row.actions.push(op);
            if(op==='back')await back();
            else if(op==='wheel'||op==='up')await wheel(op==='up'?-1:1);
            else await kb.press(op);
          }
          if(timed){await sleep(760);await settle(1200);row.timing.turn=stats(await end())}
          else await settle();
          await scan();
        }catch(e){skip(op+' · '+e.message.split('\n')[0])}
      }
      if(!row.timing.turn)skip('Không có nút phù hợp để đo chuyển trang');
    }
    async function replay(step,i){
      const pending=[],checks=step.expect.map(command),moves=checks.filter(([k])=>k==='moves');
      findings=new Map(checks.filter(([k])=>k==='clean').map(([,s])=>[s,new Set()]));
      await page.goto('about:blank');
      alone=false;
      await page.goto(src.url,{waitUntil:'domcontentloaded',timeout:12000});
      await page.evaluate(s=>window.__tryout.setClean(s),[...findings.keys()]);
      if(step.do.some(action=>command(action)[0]!=='wait'))await settle(5500);
      await begin(moves.map(c=>c[1]));
      async function click(sel){
        const deadline=Date.now()+4000;
        let target;
        for(;;){
          target=await page.evaluate(s=>window.__tryout.expect(s),sel);
          if(target.point)break;
          if(Date.now()>=deadline)throw Error('không bấm được, '+target.why);
          // A person scrolls to what they want to press. Real wheel turns, so a page that locks scrolling still fails.
          const far=target.why==='nằm ngoài màn hình' && target.box[1]+target.box[3]/2-height/2;
          if(far){
            await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,far);await settle(900);
          }else await sleep(80);
        }
        await page.mouse.click(...target.point);
      }
      for(const action of step.do){
        const [op,a,b]=command(action);
        const was=await page.evaluateHandle(()=>window.__tryout.focusState()).catch(()=>null);
        try{
          if(op==='click')await click(a);
          else if(op==='type' || op==='compose'){
            if(b!=null)await click(a);
            const f=(await page.evaluateHandle(()=>document.activeElement)).asElement();
            const info=await f.evaluate(e=>window.__tryout.focusInfo(e)),{place,box,targets}=info;
            const text=String(b??a),want=await f.evaluate((e,t)=>{
              const v=window.__tryout.value(e);
              if(v==null)throw Error('Chưa chọn ô nhập');
              return e.selectionStart==null?v+t:v.slice(0,e.selectionStart)+t+v.slice(e.selectionEnd);
            },text);
            let composed;
            if(op==='compose')composed=await compose(f,text,box,want);
            else{await typeText(text);await sleep(530)}
            const actual=await readValue(f);
            if(actual!==want){
              const constrained=await f.evaluate((e,n)=>e.maxLength>=0 && e.maxLength<n || e.hasAttribute('pattern'),want.length);
              await note('value',place,box,{op},constrained||filtered(want,actual)?'look':'broken',undefined,null,'value',targets);
            }
            await printChecks(f,info,composed?.dry||await readInk(f),composed);
          }else if(op==='key')await page.keyboard.press(a);
          else if(op==='wheel')await page.mouse.wheel(b==null?0:+a,+(b??a));
          else if(op==='wait')await sleep(+a);
          else if(op==='back')await page.goBack({waitUntil:'domcontentloaded'});
          else throw Error('Thao tác lạ: '+op);
          // A click, Tab or a dialog can all move the focus. A navigation drops the handle, nothing to compare then.
          const hit=await was?.evaluate(async w=>{
            if(document.activeElement===w.at)return null;
            await new Promise(r=>setTimeout(r,220));return window.__tryout.newDark(w);
          }).catch(()=>null);
          if(hit)await note('focus',hit.place,hit.box,null,'look',undefined,null,'focus',hit.targets);
        }catch(e){pending.push({op,a,error:e.message.split('\n')[0]});break}
      }
      await settle();
      const timing=stats(await end());
      const at=checks.find(([op])=>op!=='max-gap-ms');
      const target=at && await page.evaluate(s=>window.__tryout.expect(s),at[1]);
      const place=target?.tight||target?.box;
      await keep('step'+steps.indexOf(step),place?.[2] && place[3] ? place : null);
      await scan(quick && i>0);
      for(const [op,a,b] of checks){
        if(op==='max-gap-ms'){if(!timing.n || timing.longest>+a)pending.push({op,a,timing,why:'khựng '+timing.longest+' ms'});continue}
        const state=await page.evaluate(([s,parent])=>window.__tryout.expect(s,parent),[a,op==='inside'?b:null]);
        if(op==='clean'){
          const reasons=[...findings.get(a)];
          if(!state.box)reasons.push('absent');
          if(reasons.length)pending.push({op,a,box:state.box,reasons,why:reasons.join(', ')});
        }else if(!state[op])pending.push({op,a,box:state.box,why:state.why||{moves:'đứng yên',inside:'lọt ra ngoài '+(b||'màn hình')}[op]});
      }
      findings=null;
      row.steps.push({id:step.id,timing,failed:pending});
      if(pending.length)await note('step',step.id,pending[0].box,pending,'broken',
        'Không đạt yêu cầu “'+step.because+'”: '+pending.map(p=>p.op+' '+(p.a??'')+' '+(p.error||p.why)).join('; ')+'.',null,'step:'+step.id);
    }
    try{
      page=await open();context=page.context();cdp=await context.newCDPSession(page);
      await cdp.send('DOM.enable');await cdp.send('CSS.enable');
      row.motion=await page.evaluate(()=>window.__tryout.motionSetting());
      if(quick)await settle(5500);else await openings();
      const selected=steps.filter(step=>!step.login && (!step.size||step.size===size));
      if(!src.root){
        const moved=!sameplace(page.url(),src.url),at=new URL(page.url()).pathname;
        const fields=selected.flatMap(s=>s.do.map(command)).filter(([op,,y])=>['click','hover','focus'].includes(op) || ['type','compose'].includes(op) && y!=null).map(([,sel])=>sel);
        const gate=moved?await locked(page):!/\/(login|signin|dang-nhap)(?:[./]|$)/i.test(at) && await locked(page,fields);
        if(moved || gate)
        skip(gate?'Trang đòi đăng nhập, mới chỉ thấy '+at+'. Thêm bước đăng nhập với tên và mật khẩu bịa: step({id,login:true,because,do:[["type","#ten","khach-thu"],…],expect:["visible …"]})':'Trang tự chuyển sang '+at,gate);
      }
      await keep('page');row.looks=await page.evaluate(()=>window.__tryout.looks());
      // One browser draws the old and the new page, so equal bytes mean equal pixels.
      row.same={};
      for(const sel of same){
        const seen=[],found=await page.$$(sel);
        if(found.length>60)(row.part??=[]).push(sel),skip('--same '+sel+' khớp '+found.length+' chỗ, chỉ so được 60. Gọi tên khung chứa chúng thay vào',true);
        for(const e of found.slice(0,60)){
          const at=await e.evaluate(x=>{const r=x.getBoundingClientRect();const {boxShadow,borderRadius}=getComputedStyle(x);return r.width&&r.height?[[r.left+scrollX,r.top+scrollY].map(Math.round).join(),boxShadow,borderRadius].join(' '):''});
          if(!at){
            const content=await e.evaluate(x=>[x.textContent,...[x,...x.querySelectorAll('*')].map(y=>
              [y.value,...['value','src','srcset','href','alt','placeholder'].map(k=>y.getAttribute(k))])]);
            seen.push('text '+digest(JSON.stringify(content)));continue;
          }
          // Square corners and grey all around: the ground beside round corners and below a broken pixel is not the place itself. What shines through it still counts.
          const own=await e.evaluate(x=>{
            const had=x.getAttribute('style');
            for(const [k,v] of [['transition','none'],['border-radius','0'],['box-shadow','0 0 0 99px #808080']])x.style?.setProperty(k,v,'important');
            return had;
          });
          try{seen.push(at+' '+digest(await e.screenshot({animations:'disabled',timeout:4000})))}
          finally{
            await e.evaluate((x,had)=>{
              for(const k of ['border-radius','box-shadow'])x.style?.removeProperty(k);
              x.getBoundingClientRect(); // back at once, no transition of the page plays
              if(had===null)x.removeAttribute('style');else x.style.cssText=had; // setAttribute is what a strict page forbids
            },own);
          }
        }
        row.same[sel]=found.length?seen.join('|')+'|'+found.length:'';
      }
      if(same.length)await page.evaluate(()=>scrollTo(0,0));
      if(!quick){
        await scan();await fonts();
        if(page.frames().length>1)skip('Nội dung bên trong khung nhúng');
        await begin();await sleep(1200);row.timing.rest=stats(await end());
        alone=true;
        await typing();await walk();
      }
      if(door && row===report.runs[0]){
        row.steps.push({id:door.id,failed:shut?[{why:shut}]:[]});
        if(shut)await note('step',door.id,null,shut,'broken','Đăng nhập thử không vào được: '+shut+'.',null,'step:'+door.id);
      }
      if(quick && !selected.length)await scan();
      for(const [i,step] of selected.entries())await replay(step,i);
      if(!quick && row===report.runs[0])for(const [name,go] of [['Bấm lùi lại',returning],['Cảnh 3D bị ngắt',interrupted]])
        await go().catch(e=>skip(name+' · '+e.message.split('\n')[0],true));
      // What no program can judge, named only on a page that has it.
      if(!quick && row===report.runs[0]){
        const has=await page.evaluate(()=>({form:!!document.querySelector('form,[contenteditable]'),media:!!document.querySelector('video,audio')}));
        if(has.form)byhand('Biểu mẫu: gửi hai lần liền, gửi sai rồi sửa, chữ đã gõ có còn, nút có kẹt ở đang gửi');
        if(has.media)byhand('Video, tiếng: ảnh chờ, tua, phụ đề, tệp hỏng');
        if(!src.root)byhand('Có máy chủ: lúc tải chậm, rỗng, báo lỗi, hết phiên, câu trả lời cũ về sau câu mới');
      }
      for(const [phase,now] of Object.entries(row.timing)){
        const old=baseline?.runs.find(r=>r.size===size && r.motion===row.motion)?.timing[phase];
        if(!now.n || (baseline && (!old?.n || now.n<12 || old.n<12)))skip('Thiếu mẫu so sánh '+phase);
        if(old?.n>=12 && now.n>=12 && (now.p95>old.p95*1.55+12 && now.median>old.median*1.3+5 ||
            now.p95>=50 && now.p95>old.p95*2+16))
          await note('slower',phase,null,{old,now},'look',messages.slower,null,'slower:'+phase);
      }
      row.seconds=+((Date.now()-start)/1000).toFixed(2);
    }finally{if(row===report.runs[0])share();await context?.close()}
  });
  for(let i=0,n=together?2:1;i<tours.length;i+=n){
    const failed=(await Promise.allSettled(tours.slice(i,i+n).map(go=>go()))).find(x=>x.status==='rejected');
    if(failed)throw failed.reason;
  }
  // Whoever finished first, the report reads as if the sizes had been looked at one after the other.
  const skipped=(text,lost)=>{for(const list of lost?[report.skipped,report.lost]:[report.skipped])if(!list.includes(text))list.push(text)};
  function merge({size,kind,place,detail,level,sentence,image,key}){
    const old=seen.get(key);
    if(old){
      if(!old.sizes.includes(size))old.sizes.push(size);
      const all=locations.get(key);
      if(!all.has(place)){
        all.add(place);
        if(old.places.length<3)old.places.push(place);else old.more++;
      }
      if(kind==='font'){
        const {letters,actual}=old.detail;
        for(const c of detail.letters)if(!letters.includes(c))letters.push(c);
        Object.assign(actual,detail.actual);
        old.sentence=letters.length>3?'Nhiều chữ có dấu hiện bằng phông khác với chữ “a”.':'Chữ “'+letters.join('”, “')+'” hiện bằng phông khác với chữ “a”.';
      }
      if(level==='broken' && report.look.includes(old)){
        report.look.splice(report.look.indexOf(old),1);report.broken.push(old);
        Object.assign(old,{place,size,detail,sentence});
        photos.delete(old);
        if(photos.size<limit && image)photos.set(old,image);
      }
      return;
    }
    const entry={kind,size,sizes:[size],place,places:[place],more:0,sentence,crop:null,detail};
    locations.set(key,new Set([place]));
    seen.set(key,entry);report[level].push(entry);
    // When the budget fills up, reserve evidence for confirmed failures first.
    const replace=level==='broken' && photos.size>=limit && report.look.findLast(x=>photos.has(x));
    if(photos.size<limit || replace){
      if(image){
        if(replace){photos.delete(replace);report.skipped.push(replace.size+' · Hết hạn mức ảnh cho '+replace.kind)}
        photos.set(entry,image);
      }
    }else skipped(size+' · Hết hạn mức ảnh cho '+kind);
  }
  for(const x of logs.flat())if(x.hand){if(!(report.byhand??=[]).includes(x.hand))report.byhand.push(x.hand)}else if(x.skip)skipped(x.skip,x.lost);
    else if(!x.host)merge(x);
    else if(!report.outside.includes(x.host))report.outside.push(x.host);
  let sequence=0;
  for(const [entry,bytes] of photos){
    entry.crop=String(++sequence).padStart(2,'0')+'-'+entry.kind+'.png';
    fs.writeFileSync(path.join(dir,entry.crop),bytes);
  }
  // The walk or a saved step may have left a dialog open, scrolled, or navigated away.
  if(!compare){
    const [width,height]=widest;
    let page;
    report.tells=[];
    try{
      page=await visit({width,height},'no-preference');
      await page.evaluate(()=>Promise.race([
        new Promise(done=>setTimeout(done,1600)),
        Promise.allSettled([document.fonts.ready,...document.getAnimations()
          .filter(a=>isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished)])
      ]));
      report.tells=await page.evaluate(require('./tells.cjs'));
      // A busy machine may still be reading a picture file, and what has not arrived cannot be called broken.
      const pictures=()=>page.evaluate(()=>Promise.race([new Promise(done=>setTimeout(done,5000)),Promise.all([...document.images]
        .filter(e=>!e.complete && e.loading!=='lazy').map(e=>new Promise(done=>['load','error'].forEach(k=>e.addEventListener(k,done,{once:true})))))]).then(()=>{}));
      // Contrast, overflow, small letters and tap targets on the narrowest and the widest screen, so nobody needs a second tool.
      report.check=[];report.unsure=0;
      for(const size of quick?[]:new Set([widest.join('x'),sizes[0]])){
        const [width,height]=size.split('x').map(Number);
        if(width!==widest[0]){await page.context().close();page=await visit({width,height},null);await sleep(600)}
        await pictures();
        const found=await require('./inspect.cjs')(page,{evidence:true,timeout:5000,lint:{staticStates:!!src.root}});
        (report.layout??=[]).push({size,findings:found.findings});
        for(const g of require('./summary.cjs')(found,1/0).groups)if(/timeout/.test(g.type))skipped(size+' · Đo bố cục chưa trọn: '+g.type,true);
          else if(/un(known|verified)|truncated/.test(g.type))report.unsure+=g.n;
          else if(g.type==='broken-image' && await page.evaluate(hollow))merge({size,kind:'picture',place:g.example,detail:{n:g.n},level:'broken',sentence:messages.picture,key:'picture'});
          else report.check.push([size,g.type+(g.n>1?' ×'+g.n:''),g.example,g.min && 'now '+g.min.toFixed(1),g.need && 'needs '+g.need].filter(Boolean).join(' '));
      }
    }catch(e){skipped('Chưa đọc được bố cục: '+e.message.split('\n')[0],true)}
    finally{await page?.context().close()}
  }
  if(over)report.served=[...src.served];
  report.seconds=+((Date.now()-began)/1000).toFixed(2);
  return report;
}
const ASPECTS=['','chỗ đứng','kích thước','màu chữ','nền','viền','phông chữ','độ mờ hoặc xoay','lời chữ'];
function changes(was,now){
  const by=new Map(),add=(k,name)=>by.set(k,(by.get(k)||new Set()).add(name));
  for(const row of now.runs){
    const old=was.runs.find(r=>r.size===row.size)?.looks;
    if(!old)continue;
    for(const [at,x] of Object.entries(row.looks)){
      if(!x || old[at]===null)continue;
      if(!old[at]){add('mới có',x[0]);continue}
      for(let i=1;i<ASPECTS.length;i++)if(old[at][i]!==x[i])add(ASPECTS[i],x[0]);
    }
    for(const at in old)if(old[at] && row.looks[at]===undefined)add('mất',old[at][0]);
  }
  return [...by].map(([k,names])=>k+': '+[...names].slice(0,5).join(', ')+(names.size>5?' và '+(names.size-5)+' chỗ nữa':''));
}
// Up to three changed places at their real size: a new look before a new size, a new size before a mere shift.
function spots(was,now){
  const found=[],taken=[];
  for(const {size,looks} of now.runs){
    const old=was.runs.find(r=>r.size===size)?.looks,[width,height]=size.split('x').map(Number);
    if(old)for(const [at,x] of Object.entries(looks)){
      if(!x || old[at]===null)continue;
      const i=old[at]?[3,4,5,6,7,8,2,1].find(i=>x[i]!==old[at][i]):3;
      if(!i)continue;
      const box=e=>[...e[1].split(','),...e[2].split(',')].map(Number),b=box(x);
      if(b[1]<height && b[0]<width && b[0]+b[2]>0 && b[1]+b[3]>0)found.push({size,name:x[0],now:b,was:old[at]?box(old[at]):b,rank:i>2?0:3-i});
    }
  }
  for(const s of found.sort((a,b)=>a.rank-b.rank))
    if(taken.length<3 && !taken.some(z=>z.size===s.size && Math.abs(z.now[0]-s.now[0])<340 && Math.abs(z.now[1]-s.now[1])<200))taken.push(s);
  return taken;
}
// One picture to look at: old next to new for every size and step, then each flagged spot with its sentence.
async function sheet(browser,dir,old,report,steps,changed=[],before){
  const safe=t=>String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';');
  const cell=(from,name,scale,text,at)=>{
    const file=path.join(from,name);if(!fs.existsSync(file))return '';
    const png=fs.readFileSync(file);
    if(at){
      const [x,y]=[0,1].map(i=>Math.round(Math.max(0,Math.min(png.readUInt32BE(16+4*i)-[356,220][i],at[i+2]>[356,220][i]?at[i]-12:at[i]+(at[i+2]-[356,220][i])/2))));
      return `<figure><figcaption>${safe(text)}</figcaption><div style="width:356px;height:220px;outline:1px solid #bbb;background:url(data:image/png;base64,${png.toString('base64')}) -${x}px -${y}px no-repeat"></div></figure>`;
    }
    return `<figure><figcaption>${safe(text)}</figcaption><img width=${Math.round(png.readUInt32BE(16)*scale)} src="data:image/png;base64,${png.toString('base64')}"></figure>`;
  };
  // Where one of the two does not have the thing at all, its picture is the whole screen: show the same corner of it.
  const rows=[],pair=(name,scale,text,size)=>{
    const key=name.split('-')[0],[was,now]=[before,report].map(r=>r?.runs.find(x=>x.size===size)?.clips?.[key]);
    return (old?cell(old,name,scale,'Trước · '+text,!was&&now):'')+cell(dir,name,scale,(old?'Sau · ':'')+text,!now&&was);
  };
  rows.push(report.runs.map(({size})=>pair('page-'+size+'.png',parseInt(size)<700?.5:.35,size)).join(''));
  rows.push(changed.map(s=>cell(old,'page-'+s.size+'.png',1,'Trước · '+s.name+' · '+s.size,s.was)+cell(dir,'page-'+s.size+'.png',1,'Sau · '+s.name+' · '+s.size,s.now)).join(''));
  // What changed or failed comes first. A step that looks the same as before needs no picture.
  const bytes=(from,name)=>{try{return fs.readFileSync(path.join(from,name))}catch{return Buffer.alloc(0)}};
  const rank=(step,i)=>report.fixed?.includes(step.id)?0:report.broken.some(x=>x.place===step.id)?1:!old||report.runs.some(({size:z})=>!bytes(old,'step'+i+'-'+z+'.png').equals(bytes(dir,'step'+i+'-'+z+'.png')))?2:3;
  const worth=steps.map((step,i)=>[rank(step,i),i,step]).filter(x=>x[0]<3).sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
  report.unshown=Math.max(0,worth.length-4);
  worth.slice(0,4).forEach(([,i,step])=>rows.push(report.runs.map(({size})=>pair('step'+i+'-'+size+'.png',1,step.id+' · '+size,size)).join('')));
  rows.push([...report.broken,...report.look].filter(x=>x.crop).map(x=>cell(dir,x.crop,1,x.place+': '+x.sentence)).join(''));
  const context=await browser.newContext({viewport:{width:1500,height:400},offline:true}),file=path.resolve(dir,'sheet.png');
  try{
    const page=await context.newPage();
    await page.setContent('<!doctype html><meta charset=utf-8><style>body{margin:12px;font:13px/1.35 "Segoe UI",sans-serif;background:#fff;color:#111}section{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:14px}figure{margin:0;max-width:440px}section:first-child figure{max-width:none}figcaption{margin-bottom:4px}img{display:block;outline:1px solid #bbb}</style>'+rows.filter(Boolean).map(r=>'<section>'+r+'</section>').join(''));
    await page.screenshot({path:file,fullPage:true});
  }finally{await context.close()}
  return file;
}
const ideas='No ideas on file: steps 2 to 4 of look were skipped, write .mega/IDEAS.md and sketch before building further.';
const poster=['split','crowd','stock']; // asked for only at extra-high effort, and only where the first screen is there to be looked at
const open='.mega/new.json'; // written by look when it hands out the guide for new pages
const quoted=file=>'"'+file.split(path.sep).join('/')+'"';
function owed(job,notes,ideasDone,deep,way){
  const need=[],name=notes.match(/^poster:[ \t]*(.+?)[ \t]*$/m)?.[1];
  // Their yes covers the idea as well. Without it both are open.
  if(!job.ok && !ideasDone)need.push('ideas: .mega/IDEAS.md does not hold them yet');
  if(!job.ok)need.push('approval: no yes from the user on file. Show it as a draft, ask, stop there. After their yes, or if they already gave or waived it: node '+quoted(path.join(__dirname,'look.cjs'))+' . --ok "their exact words"');
  const sizes=(job.posters||[]).filter(p=>p.name===name && fs.existsSync(p.file)).map(p=>p.size),none=(way==='cover'?sizes.length?[]:['its size']:['1440x900','420x900'].filter(z=>!sizes.includes(z))).join(' and ');
  if(deep && none)need.push('poster: none measured at '+none+' by the name in IDEAS.md (`poster: NAME` from looks())');
  if(deep && job.open?.length && job.strips<3)need.push('screens: strip() still names '+job.open.join(' | ')+'. Fix that, then strip() again');
  return need;
}
function advice(report){
  if(!report.tells)return [{},0];
  const plain=[],out={plain},plainFile=f=>fs.lstatSync(f,{throwIfNoEntry:false})?.isFile();
  const notes=plainFile('.mega/IDEAS.md')?fs.readFileSync('.mega/IDEAS.md','utf8').replace(/^\uFEFF/,''):'';
  const plan=ways.plan(notes),ideasDone=!!plan.locked || (notes.match(/^\d+(?:\.\d+)?%/gm)||[]).length>=6; // what is approved owes no new ones
  if(!ideasDone)plain.push(ideas);
  const job=plainFile(open)?JSON.parse(fs.readFileSync(open,'utf8')):{},deep=job.rounds>1,seen=job.yes?.at(-1)?.seen;
  if(seen)plan.locked||='the first screen, the sketch '+seen+' they chose';
  const strict=deep && plan.picture,quiet=kind=>poster.includes(kind) && !strict || plan.mutes(kind);
  let need=[];
  if(job.rounds && !report.quick && !report.broken.length && !report.lost?.length){
    need=owed(job,notes,ideasDone,deep,plan.way);
    if(strict && job.pushed===1 && !job.again && !plan.locked && report.tells.some(t=>poster.includes(t.kind))){out.push=ways.ONCE;save(open,JSON.stringify({...job,again:true}))}
    else if(job.pushed>=job.rounds){if(!need.length)fs.rmSync(open)} // closing message next, the job is over
    else{out.push=deep?ways.round(job.pushed,plan):ways.push(plan);save(open,JSON.stringify({...job,pushed:job.pushed+1}))}
  }
  for(const {kind,sentence} of report.tells){
    if(quiet(kind))continue;
    if(plain.length===5)break;
    plain.push(sentence);
    if(JSON.stringify(out).length>900){plain.pop();break}
  }
  const all=report.tells.filter(x=>!quiet(x.kind)).length;
  if(need.length)out.need=need;
  if(deep && job.open?.length && job.strips>=3)out.open=job.open; // tried three times: no longer in the way, but never forgotten
  return [out,all+!ideasDone-plain.length];
}
const NEXT={
  fix:'Not done. Repair what is in broken, then run again.',
  quick:'Only a hint between rounds, never the end. Run in full before you show or claim anything.',
  blocked:'Not done: unchecked could not be looked at. Make it reachable (files beside the page, its server running) and run in full. If you cannot, tell them plainly what you made and what nobody could check.',
  review:'Not finished yet: do push and need first.'
};
// Four outcomes: fix, blocked, review, complete. A quick look has none of its own beyond fix. Only complete says how to end.
function brief(report){
  const list=items=>items.map(({kind,size,place,places,more,sentence,crop})=>({kind,size,place,...(places?.length>1 && {places}),...(more && {more}),sentence:sentence?.length>400?sentence.slice(0,400)+'…':sentence,crop}));
  const lost=report.lost||[],check=report.check||[],soft=report.skipped.filter(s=>!lost.includes(s)),[extra,familiar]=advice(report);
  const state=report.broken.length?'fix':report.quick?'quick':lost.length?'blocked':extra.push||extra.need?'review':'complete';
  // Fresh agents skipped faults they had seen and wrote to the user in test terms, so the result itself says how to end.
  const left=[...extra.open||[],...report.look.filter(x=>x.kind!=='hidden' && x.kind!=='value').map(x=>x.place+': '+x.sentence)];
  const tell=state==='complete' && 'Lời nhắn cuối, tối đa 80 chữ, lời thường, không tên mã, không số đo, không kể đã thử gì: đã đổi gì, '+
    (report.page?'[Mở trang]('+report.page+')':'link mở trang')+', bấm hay nhìn chỗ nào.'+(left.length?' Rồi một câu gộp hết những chỗ còn lỗi mà không sửa, nói như người dùng nhìn thấy: '+left.slice(0,8).join(' ')+(left.length>8?' Và '+(left.length-8)+' lỗi nữa trong file.':''):'')+
    (report.unproven?.length?' Bước “'+report.unproven.join('”, “')+'” chưa từng hỏng trên bản cũ: đừng nói là đã sửa lỗi đó.':'');
  function say(most){
    const broken=report.broken.slice(0,most),look=report.look.slice(0,most-broken.length);
    const hidden=Object.entries({broken:report.broken.length-broken.length,look:report.look.length-look.length,check:check.length-8,unmeasured:report.unsure,plain:familiar,
      steps:report.unshown,unchecked:lost.length-6,skipped:soft.length-8}).filter(([,n])=>n>0);
    return {state,quick:report.quick,motion:report.runs[0]?.motion,broken:list(broken),look:list(look),...(check.length && {check:check.slice(0,8)}),
      ...(report.fixed && {fixed:report.fixed}),...(report.unproven?.length && {unproven:report.unproven}),...(report.changed && {changed:report.changed}),...(report.same && {same:report.same}),sheet:report.sheet,outside:report.outside,...(report.byhand && {byhand:report.byhand}),
      ...(lost.length && {unchecked:lost.slice(0,6)}),skipped:soft.slice(0,8),...(report.quick && report.unseen && {unseen:report.unseen}),
      ...(hidden.length && {hidden:Object.fromEntries(hidden)}),seconds:report.seconds,...extra,...(tell?{tell}:{next:NEXT[state]})};
  }
  // mega cuts at 5,800 characters. Whole faults left out and counted are better than a sentence cut in half.
  let most=12,out=say(most);
  while(JSON.stringify(out).length>5000 && most>3)out=say(--most);
  return out;
}
// The old page is the same page as long as every file it asked for, the steps and the sizes are the same.
function remembered(key,src){
  const runs=fs.existsSync('.mega')?fs.readdirSync('.mega').filter(d=>d.startsWith('run-')):[];
  for(const d of runs){
    const dir=path.join('.mega',d,'before'),file=path.join(dir,'evidence.json');
    try{
      const old=read(file);
      if(old.key===key && Date.now()-old.at<18e5 && old.served.every(([name,sha])=>{const f=locate(src,name);return (f?digest(fs.readFileSync(f)):null)===sha}))return {dir,was:old.was};
    }catch{} // no evidence there, or it is damaged: look at the old page again
  }
}
async function main(){
  const {values:v,positionals:[input,out,...extra]}=parseArgs({allowPositionals:true,options:{quick:{type:'boolean'},...Object.fromEntries(['sizes','steps','baseline','before','same','max-crops','asked'].map(k=>[k,{type:'string'}]))}});
  const sizes=(v.sizes||'420x900,1440x900').split(','),limit=Number(v['max-crops']??6);
  let n=1;while(fs.existsSync(path.join('.mega','run-'+n)))n++;
  const dir=out||path.join('.mega','run-'+n);
  if(!v.steps && fs.existsSync('.mega/tryout.json'))v.steps='.mega/tryout.json';
  if([v.steps,v.baseline,v.before].some(f=>f && /^[/\\]{2}/.test(path.resolve(f))))throw Error('Không đọc kịch bản từ ổ mạng.');
  if(!input||extra.length||/^[/\\]{2}/.test(path.resolve(dir))||sizes.some(s=>!(/^[1-9]\d{0,3}x[1-9]\d{0,3}$/.test(s)))||!Number.isSafeInteger(limit)||limit<0)
    throw Error(`node scripts/tryout.cjs FILE_OR_LOCAL_URL [NEW_DIR] [--before OLD_FILES_DIR_OR_OLD_URL] [--same "nav, footer"] [--quick] [--sizes 420x900,1440x900] [--steps .mega/tryout.json] [--baseline FILE] [--max-crops 6]
Run it from the project root. Uses the page like a person in a hidden Edge: opens it, clicks, types Vietnamese, scrolls, goes back. For a new page (look FOLDER new), plain names what every AI page has and the first clean full run asks for one more push. About a minute, --quick a few seconds.
Prints one JSON line. state: fix, blocked (unchecked names what could not be looked at), review (push or need is still open), complete. Only complete carries tell. A quick look is a hint, unseen lists what it left out. hidden counts what is only in file. broken: must be fixed. look: judge by eye. fixed: steps that failed on the old files and pass now. changed: everything that differs from the old files at rest. same: what you named with --same and is still pixel for pixel the old one. byhand: what only you can try on this page. check: contrast, overflow, small letters, tap targets of a new page. sheet: the one picture to open, each crop and tryout.json lie beside it. tell: how to write to the user.
Exit 0 nothing broken, 1 broken or blocked, 2 could not run.`);
  const src=source(input);
  const steps=v.steps?read(v.steps):[],asked=v.asked?JSON.parse(v.asked):steps.map(s=>s?.id),baseline=v.baseline?read(v.baseline):null;
  if(!Array.isArray(steps)||steps.some(s=>!s?.id||s.size!=null && !/^[1-9]\d{0,3}x[1-9]\d{0,3}$/.test(s.size)||!s.because||!Array.isArray(s.do)||!Array.isArray(s.expect)) || (baseline&&!Array.isArray(baseline.runs)))throw Error('Tệp đối chứng hoặc kịch bản không hợp lệ.');
  if(v.before && src.root && !fs.statSync(v.before,{throwIfNoEntry:false})?.isDirectory())throw Error('--before cần một thư mục chứa bản cũ của các tệp đã sửa.');
  const oldsrc=v.before && !src.root ? twin(v.before,src) : null; // a second server instead of a folder of old files
  for(const s of [oldsrc,src])if(s && !s.root)await answers(s);
  const same=(v.same||'').split(/,(?![^(]*\))/).map(s=>s.trim()).filter(Boolean);
  if(same.length && !v.before)throw Error('--same cần --before để có bản cũ mà so.');
  const {chromium}=playwright();
  fs.mkdirSync(dir,{recursive:true});
  const report=await edge(chromium,async b=>{
    let old=v.baseline && path.dirname(v.baseline),was,kept;
    // Opened at every size the new one is checked at, or a place that must stay could not be compared there.
    async function before(){
      old=path.join(dir,'before');fs.mkdirSync(old,{recursive:true});
      was=await run(b,oldsrc||src,old,sizes,steps,null,0,true,oldsrc?null:v.before,same,true,!v.quick);
      const {served,runs}=was;
      if(!oldsrc && !was.lost.length)fs.writeFileSync(path.join(old,'evidence.json'),JSON.stringify({key,at:Date.now(),served,was:{runs}}));
    }
    const key=v.before && !oldsrc && digest(JSON.stringify([src,path.resolve(v.before),sizes,steps,same,!!v.quick,b.version(),
      ...['tryout','observe','edge'].map(f=>digest(fs.readFileSync(path.join(__dirname,f+'.cjs'))))]));
    if(v.before){
      kept=key && remembered(key,serve(src,v.before));
      if(kept){old=kept.dir;was=kept.was}else await before();
    }
    const now=await run(b,src,dir,sizes,steps,baseline,limit,v.quick,null,same,!fs.existsSync(open));
    if(kept && was.runs[0].motion!==now.runs[0].motion){kept=null;await before()} // the machine's motion setting was switched in between
    if(kept)now.reused=kept.dir;
    for(const s of was?.lost||[])for(const list of [now.skipped,now.lost])list.push('Bản cũ · '+s);
    const fault=(kind,place)=>now.broken.push({kind,size:sizes[0],sizes,place,places:[place],more:0,sentence:messages[kind],crop:null});
    if(src.root && !v.quick && fs.existsSync(open) && !now.broken.some(x=>x.kind==='console')){
      const [said]=await byHand(b,src.file,sizes[0]);
      if(said){fault('double','Trang');now.broken.at(-1).sentence+=' '+said.slice(0,160)}
    }
    if(was && steps.length){
      const failed=r=>new Set(r.runs.flatMap(x=>x.steps.filter(s=>s.failed.length).map(s=>s.id))),before=failed(was),after=failed(now);
      now.fixed=[...before].filter(id=>!after.has(id));
      // Steps kept from earlier jobs guard the page. Only a step of this job can prove this job's fault.
      const proof=asked.filter(id=>!steps.some(s=>s.id===id && s.login));
      if(proof.length && !proof.some(id=>before.has(id)) && !same.length)fault('unproven','Kịch bản');
      else if(v.asked)now.unproven=proof.filter(id=>!before.has(id));
    }
    if(was)now.changed=changes(was,now);
    // Two servers, one page: most often the edited files are not what the new one serves.
    if(oldsrc && !now.changed.length && !now.fixed?.length)for(const list of [now.skipped,now.lost])list.push('Hai địa chỉ cho ra trang y hệt nhau. Xem máy chủ của bản mới đã phục vụ tệp vừa sửa chưa');
    if(same.length){
      const alike=same.filter(sel=>now.runs.every(r=>r.same[sel] && r.same[sel]===was.runs.find(x=>x.size===r.size)?.same[sel]));
      now.same=alike.filter(sel=>!now.runs.some(r=>r.part?.includes(sel))); // looked at in part is not the same
      const still=(r,sel)=>r?.same[sel]?.replace(/(^|\|)-?\d+,-?\d+ /g,'$1'); // without where it stands
      for(const sel of same)if(!alike.includes(sel)){
        fault('same',sel);
        if(now.runs.every(r=>still(r,sel) && still(r,sel)===still(was.runs.find(x=>x.size===r.size),sel)))now.broken.at(-1).sentence=messages.moved;
      }
    }
    now.page=src.file?.split(path.sep).join('/')||src.url;
    now.sheet=await sheet(b,dir,old,now,steps,was?spots(was,now):[],was);
    for(const r of now.runs){delete r.looks;delete r.same;delete r.clips}
    return now;
  });
  const file=path.join(dir,'tryout.json');
  fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n');
  const short=brief(report);
  console.log(JSON.stringify({...short,sheet:short.sheet && path.resolve(short.sheet).split(path.sep).join('/'),file:path.resolve(file).split(path.sep).join('/')}));
  process.exitCode=['fix','blocked'].includes(short.state)?1:0;
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=2});
module.exports={byHand,ready,perform,sockets,signIn,enter,local,source,stats,run,playwright,openingKinds,brief,poster,serve,routeLocal,command,within};

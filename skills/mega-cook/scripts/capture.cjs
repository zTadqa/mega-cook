'use strict';
const fs=require('node:fs'),path=require('node:path'),{parseArgs}=require('node:util');
const {place}=require('./keep.cjs'),edge=require('./edge.cjs'),inspect=require('./inspect.cjs');
const {pathToFileURL}=require('node:url');
const usage='node capture.cjs URL_OR_FILE OUTDIR [--widths 320,390,1440] [--height 900] [--dpr 1] [--full] [--map] [--inspect] [--focus] [--wait 5000]';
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
function inputURL(value){
  if(local(value))return new URL(value).href;
  if(!value||/^\s*[/\\]{2}/.test(value))return;
  if(/^[a-z][a-z\d+.-]*:/i.test(value)&&!/^([a-z]):[/\\]/i.test(value))return;
  const [name]=value.split(/[?#]/,1),file=place(name)||path.resolve(name);
  if(/^[/\\]{2}/.test(file)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return;
  return pathToFileURL(file).href+value.slice(name.length);
}
function options(args){
  const {values:v,positionals:[input,dir,...extra]}=parseArgs({args,allowPositionals:true,options:{
    widths:{type:'string',default:'320,390,1440'},height:{type:'string',default:'900'},
    dpr:{type:'string',default:'1'},wait:{type:'string',default:'5000'},
    map:{type:'boolean'},full:{type:'boolean'},inspect:{type:'boolean'},focus:{type:'boolean'}
  }});
  const url=inputURL(input);
  const widths=v.widths.split(',').map(Number),height=Number(v.height),dpr=Number(v.dpr),wait=Number(v.wait);
  if(!dir||/^[/\\]{2}/.test(path.resolve(dir))||extra.length||!local(url)||![...widths,height,wait].every(n=>Number.isSafeInteger(n)&&n>0)||
    !Number.isFinite(dpr)||dpr<=0||new Set(widths).size!==widths.length)throw Error(usage);
  return {...v,url,dir,widths,height,dpr,wait};
}
async function capture(browser,o){
  const save=(name,bytes)=>{
    const file=path.join(o.dir,name);
    fs.writeFileSync(file,bytes,{flag:'wx'});
    console.log(file);
  };
  for(const width of o.widths){
    const context=await browser.newContext({viewport:{width,height:o.height},deviceScaleFactor:o.dpr,
      reducedMotion:null, // follow this machine; Playwright otherwise pretends animations are on
     
      acceptDownloads:false,serviceWorkers:'block'});
    try{
      await context.route('**/*',route=>local(route.request().url())?route.continue():route.abort());
      await require('./tryout.cjs').sockets(context);
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.name));
      await page.goto(o.url,{waitUntil:'load',timeout:o.wait});
      await Promise.all([
        page.evaluate(ms=>new Promise(resolve=>{
          const timer=setTimeout(resolve,ms);
          document.fonts.ready.then(()=>{clearTimeout(timer);resolve()});
        }),o.wait),
        page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      ]);
      const png=await page.screenshot({fullPage:!!o.full,type:'png',scale:'device'});
      save('w'+width+'.png',png);
      if(o.map){
        const nodes=await page.evaluate(([w,h])=>{
          const out=[],d=devicePixelRatio;
          for(const el of document.querySelectorAll('[data-aim],h1,h2,h3,h4,h5,h6,button,input,textarea,a,p,img,canvas,svg,video,label,figcaption,[role=button],[role=heading]')){
            const r=el.getBoundingClientRect(),s=getComputedStyle(el);
            if(!r.width||!r.height||s.visibility!=='visible'||!el.checkVisibility({opacityProperty:true}))continue;
            const box=[Math.max(0,r.left*d),Math.max(0,r.top*d),Math.min(w,r.right*d),Math.min(h,r.bottom*d)];
            if(box[0]>=box[2]||box[1]>=box[3])continue;
            const tag=el.getAttribute('role')||el.localName;
            const name=el.dataset.aim||({input:'ô nhập',textarea:'ô nhập',img:'ảnh',figcaption:'chữ',heading:'tiêu đề',button:'nút',a:'liên kết',p:'đoạn văn'})[tag]||(/^h[1-6]$/.test(tag)?'tiêu đề':tag);
            const label=el.getAttribute('aria-label')||el.alt||el.placeholder||el.innerText||'';
            out.push({id:el.id?'#'+el.id:'@'+out.length,name,aliases:[label.trim().slice(0,100),...(tag==='figcaption'?['chú thích']:[])],box});
            if(out.length>512)throw Error('Too many visible elements for aim');
          }
          return out;
        },[png.readUInt32BE(16),png.readUInt32BE(20)]);
        const scope=require('node:crypto').createHash('sha256').update(o.url).update(png).update(JSON.stringify(nodes)).digest('hex');
        const imageHash=require('node:crypto').createHash('sha256').update(png).digest('hex');
        save('map-w'+width+'.json',JSON.stringify({scope,imageHash,view:[png.readUInt32BE(16),png.readUInt32BE(20),o.dpr],nodes}));
      }
      if(o.inspect){
        const report=await inspect(page,{focus:!!o.focus,timeout:o.wait,evidence:true,lint:{staticStates:o.url.startsWith('file:')}});
        if(errors.length)report.findings.push({type:'page-error',detail:{errors}});
        save('inspect-w'+width+'.json',JSON.stringify(report,null,2)+'\n');
        save('summary-w'+width+'.json',JSON.stringify(require('./summary.cjs')(report))+'\n');
      }
    }finally{await context.close()}
  }
}
async function main(){
  let o;
  try{
    o=options(process.argv.slice(2));
    fs.mkdirSync(o.dir,{recursive:true});
    if(fs.readdirSync(o.dir).length)throw Error('OUTDIR must be new or empty');
  }catch(e){console.error(e.message);process.exitCode=2;return}
  await edge(require('./tryout.cjs').playwright().chromium,browser=>capture(browser,o));
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});


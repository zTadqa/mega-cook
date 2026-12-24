'use strict';
// Same closure in Node and the page. Colours are straight-alpha sRGB [0..255, ..., 0..1].
function lib(){
  function parse(value){
    if(typeof value!=='string')return null;
    const s=value.trim().toLowerCase();
    if(s==='transparent')return [0,0,0,0];
    if(s==='black'||s==='white')return s==='black'?[0,0,0,1]:[255,255,255,1];
    if(/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(s)){
      let hex=s.slice(1);
      if(hex.length<6)hex=[...hex].map(c=>c+c).join('');
      const [r,g,b,a=255]=hex.match(/../g).map(x=>parseInt(x,16));
      return [r,g,b,a/255];
    }
    const match=/^rgba?\(([^()]+)\)$/.exec(s);
    if(!match)return null;
    const parts=match[1].trim().split(/\s*[,/]\s*|\s+/);
    if(parts.length<3||parts.length>4||parts.some(v=>!/^[-+]?(?:\d+\.?\d*|\.\d+)%?$/.test(v)))return null;
    const rgba=parts.map((v,i)=>{
      const max=i===3?1:255;
      return Math.max(0,Math.min(max,parseFloat(v)*(v.endsWith('%')?max/100:1)));
    });
    if(rgba.length===3)rgba.push(1);
    return rgba;
  }
  function composite(fg,bg){
    const a=fg[3]??1,b=(bg[3]??1)*(1-a),alpha=a+b;
    return [...[0,1,2].map(i=>alpha?(fg[i]*a+bg[i]*b)/alpha:0),alpha];
  }
  function luminance(rgb){
    return [.2126,.7152,.0722].reduce((sum,k,i)=>{
      const c=rgb[i]/255;
      return sum+k*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    },0);
  }
  function contrast(a,b){
    const x=luminance(a),y=luminance(b);
    return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  }
  const large=(size,weight)=>size>=24||(size>=18.66&&weight>=700);
  function visuallyHidden(s){
    if(s.position==='absolute'&&s.clipPath==='inset(50%)')return true;
    const tiny=v=>parseFloat(v)>=0&&parseFloat(v)<=1.5;
    return s.position==='absolute'&&tiny(s.width)&&tiny(s.height)&&
      (s.overflow==='hidden'||(s.overflowX==='hidden'&&s.overflowY==='hidden'))&&
      (/^rect\(/.test(s.clip)||/^inset\(/.test(s.clipPath));
  }
  const clear=[0,0,0,0],white=[255,255,255,1];
  const sides=['Top','Right','Bottom','Left'];
  const inactive=e=>!!e.closest(':disabled,[aria-disabled="true" i],[inert],fieldset:disabled');
  function inHidden(e,style){
    for(let p=e;p;p=p.parentElement)if(visuallyHidden(style(p)))return true;
    return false;
  }
  function nativeRing(s){
    const c=parse(s.outlineColor);
    return s.outlineStyle==='auto'&&c?.[3]===1&&c.slice(0,3).every(x=>x===16);
  }
  // Split only at top level. Colour functions, calc() and position hints contain separators too.
  function splitCss(s,separator){
    const parts=[];
    let depth=0,start=0;
    for(let i=0;i<s.length;i++){
      if(s[i]==='(')depth++;
      else if(s[i]===')')depth--;
      else if(!depth&&separator.test(s[i])){
        if(i>start)parts.push(s.slice(start,i).trim());
        start=i+1;
      }
    }
    if(start<s.length)parts.push(s.slice(start).trim());
    return parts.filter(Boolean);
  }
  function gradients(image,read=parse){
    const layers=[];
    if(!image||image==='none')return layers;
    for(const layer of splitCss(image,/,/)){
      if(layer==='none')continue;
      const m=/^(?:repeating-)?(?:linear|radial|conic)-gradient\((.*)\)$/i.exec(layer);
      if(!m)return null;
      const stops=[];
      for(const part of splitCss(m[1],/,/)){
        const token=splitCss(part,/\s/)[0];
        if(/^(?:[-+.\d]|calc\(|min\(|max\(|clamp\()/.test(token))continue;
        if(!stops.length&&/^(?:to|from|at|in|circle|ellipse|(?:closest|farthest)-(?:side|corner))$/.test(token))continue;
        const c=read(token);
        if(!c)return null;
        stops.push(c);
      }
      if(stops.length<2)return null;
      layers.push(stops);
    }
    return layers;
  }
  // Keep ink and backdrop paired through the same stop combination and opacity group.
  function pixels(e,ink,role,style,read=parse,media){
    const initial=read(ink);
    if(!initial)return {reason:'color',source:e};
    let pairs=[{fg:initial,bg:clear}],source;
    function paint(colors,behind){
      const next=[];
      for(const pair of pairs){
        if(pair.bg[3]===1&&pair.fg[3]===1){next.push(pair);continue}
        for(const c of colors)next.push({fg:composite(pair.fg,c),bg:behind?composite(pair.bg,c):pair.bg});
      }
      pairs=next;
    }
    for(let p=e;p;p=p.parentElement){
      const s=style(p),behind=p!==e||role==='text';
      const unknown=reason=>({reason,source:p});
      if(s.filter&&s.filter!=='none')return unknown('filter');
      if(s.backdropFilter&&s.backdropFilter!=='none')return unknown('backdrop-filter');
      if(s.mixBlendMode&&s.mixBlendMode!=='normal')return unknown('mix-blend-mode');
      if(p===e&&role==='text'){
        const inherited=(reason,key)=>{
          let owner=e;
          while(owner.parentElement&&style(owner.parentElement)[key]===s[key])owner=owner.parentElement;
          return {reason,source:owner};
        };
        if(s.textShadow&&s.textShadow!=='none')return inherited('text-shadow','textShadow');
        if(parseFloat(s.webkitTextStrokeWidth)>0)return inherited('-webkit-text-stroke','webkitTextStrokeWidth');
      }
      if(behind||role==='ui'){
        const layers=gradients(s.backgroundImage,read);
        if(!layers)return unknown('background-image');
        for(const stops of layers){
          source??=p;
          paint(stops,behind);
        }
        const c=read(s.backgroundColor);
        if(!c)return unknown('background-color');
        paint([c],behind);
      }
      const opacity=Number(s.opacity??1);
      if(opacity<1){
        const fade=c=>[c[0],c[1],c[2],c[3]*opacity];
        pairs=pairs.map(({fg,bg})=>({fg:fade(fg),bg:fade(bg)}));
      }
      if(pairs.every(pair=>pair.bg[3]===1))break;
      if(p===e&&role==='text'&&media){
        const item=media();
        if(item)return {reason:item.localName,source:item};
      }
    }
    paint([white],true);
    return {pairs,source};
  }
  function classify({pairs,reason,source},need){
    if(reason)return {reason,source};
    let min=Infinity,max=0,worst;
    for(const pair of pairs){
      const ratio=contrast(pair.fg,pair.bg);
      if(ratio<min){min=ratio;worst=pair}
      max=Math.max(max,ratio);
    }
    if(min>=need)return null;
    const round=x=>+x.toFixed(4);
    if(max>=need)return {reason:'gradient',min:round(min),max:round(max),source};
    const rgb=c=>c.slice(0,3).map(v=>+v.toFixed(2));
    return {ratio:round(min),need,fg:rgb(worst.fg),bg:rgb(worst.bg),...(source?{best:round(max),source}:{})};
  }
  function shadowShape(value,read){
    if(!value||value==='none')return '';
    return splitCss(value,/,/).map(layer=>splitCss(layer,/\s/).filter(t=>!read(t)).join(' ')).join(',');
  }
  function colorOnly(a,b,read=parse){
    let changed=false;
    for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
      if(k==='adjacent')continue;
      if(a[k]===b[k])continue;
      if(k==='boxShadow'){
        if(shadowShape(a[k],read)!==shadowShape(b[k],read))return false;
      }else if(!/^(?:color|backgroundColor|border(?:Top|Bottom|Left|Right)?Color|outlineColor|textDecorationColor|fill|stroke|opacity)$/.test(k))return false;
      if(k==='backgroundColor'||k.startsWith('border')){
        const x=read(a[k]),y=read(b[k]);
        if(x&&y&&(x[3]===0)!==(y[3]===0)){
          const on=x[3]?a:b,ink=x[3]?x:y;
          const width=on[k.replace('Color','Width')];
          if(k==='backgroundColor'||width===undefined||parseFloat(width)>0){
            const adjacent=on.adjacent??[white];
            if(adjacent.length&&adjacent.every(bg=>contrast(composite(ink,bg),bg)>=3))return false;
          }
        }
      }
      changed=true;
    }
    return changed;
  }
  function spaced(box,boxes,size=24){
    const x=box.x+box.width/2,y=box.y+box.height/2;
    return boxes.every(b=>{
      if(b===box)return true;
      const dx=Math.max(b.x-x,0,x-b.x-b.width),dy=Math.max(b.y-y,0,y-b.y-b.height);
      return Math.hypot(dx,dy)>=size/2&&Math.hypot(x-b.x-b.width/2,y-b.y-b.height/2)>=size;
    });
  }
  function selector(e,escape=CSS.escape){
    const doc=e.ownerDocument||document;
    const unique=(sel,node)=>{
      const list=doc.querySelectorAll(sel);
      return list.length===1&&list[0]===node;
    };
    const path=[];
    for(let p=e;p&&p.nodeType===1;p=p.parentElement){
      if(p!==e&&(p===doc.body||p===doc.documentElement))break;
      if(p.id&&unique('#'+escape(p.id),p)){
        path.unshift('#'+escape(p.id));
        break;
      }
      const tag=escape(p.localName);
      let i=1,repeat=false;
      for(let s=p.previousElementSibling;s;s=s.previousElementSibling)if(s.localName===p.localName)i++;
      for(let s=p.nextElementSibling;s;s=s.nextElementSibling)if(s.localName===p.localName){repeat=true;break}
      path.unshift(i>1||repeat?tag+':nth-of-type('+i+')':tag);
    }
    const short=path.join('>');
    if(unique(short,e))return short;
    // An ambiguous shortened path needs the actual root, including duplicate-id ancestors.
    const full=[];
    for(let p=e;p&&p.nodeType===1;p=p.parentElement){
      let i=1;
      for(let s=p.previousElementSibling;s;s=s.previousElementSibling)if(s.localName===p.localName)i++;
      full.unshift(escape(p.localName)+':nth-of-type('+i+')');
    }
    return full.join('>');
  }
  function collector(name, evidence=false){
    const findings=[],counts=new Map(),groups=new Map();
    function add(type,e,detail,other){
      let group;
      if(type==='small-text'||type==='contrast-unknown'){
        const key=type==='small-text'?e.parentElement:detail.source;
        const id=type+':'+(detail.reason??detail.size);
        if(!groups.has(key))groups.set(key,new Map());
        group=groups.get(key);
        const prev=group.get(id);
        if(prev){
          if(prev.seen.has(e))return;
          prev.seen.add(e);
          prev.detail.count++;
          if(evidence){
            // Only the display copy may sample. Score each element using its own values.
            const item={...detail,source:prev.detail.source};
            findings.push({type,at:name(e),detail:item});
            prev.members.push(item);
          }else if(prev.detail.samples.length<3)prev.detail.samples.push(name(e));
          if(!evidence&&detail.reason==='gradient'){
            prev.detail.min=Math.min(prev.detail.min,detail.min);
            prev.detail.max=Math.max(prev.detail.max,detail.max);
          }
          return;
        }
        detail={...detail,count:1,samples:[]};
        group.set(id,{detail,seen:new Set([e]),members:[]});
      }
      const count=(counts.get(type)||0)+1;
      counts.set(type,count);
      if(!evidence&&count>50)return;
      if(detail.source)detail.source=name(detail.source);
      findings.push({type,...(e?{at:name(e)}:{}),...(other?{other:name(other)}:{}),detail});
    }
    function finish(){
      if(evidence){
        for(const group of groups.values())for(const {members,detail} of group.values())
          for(const item of members)item.count=detail.count;
      }else for(const [kind,n] of counts)if(n>50)findings.push({type:'truncated',detail:{kind,more:n-50}});
      return findings;
    }
    return {add,finish};
  }
  return {parse,composite,luminance,contrast,large,visuallyHidden,inHidden,inactive,nativeRing,
    gradients,pixels,classify,colorOnly,sides,selector,collector,spaced};
}

// The optional keyboard and static state passes are restricted to disposable test contexts.
module.exports = async function inspect(target, {align=[], fonts={}, timeout=5000,lint=true,focus=false,focusLimit=40,evidence=false}={}) {
  const keyboard=!!(focus&&target.keyboard);
  let helpers,audit;
  try{
    if(lint!==false){
      helpers=await target.evaluateHandle(lib);
      const limits={smallText:12,narrow:390,text:4.5,large:3,target:24,...lint};
      audit=await target.evaluateHandle(createAudit,{helpers,limits,keyboard,focus,evidence});
    }
    const result=await layout(target,{align,fonts,timeout,audit});
    if(audit){
      if(keyboard){
        try{
          for(let i=0;i<focusLimit;i++){
            await target.keyboard.press('Tab');
            if(!await audit.evaluate(a=>a.step()))break;
          }
        }finally{await audit.evaluate(a=>a.restore())}
      }
      result.findings.push(...await audit.evaluate(a=>a.finish()));
    }
    return result;
  }finally{
    await audit?.dispose();
    await helpers?.dispose();
  }
};
module.exports.lib=lib();

async function layout(target,{align,fonts,timeout,audit}) {
  const result=await target.evaluate(async ({align,timeout,audit})=>{
    const findings=[], lines=[], frame={width:innerWidth,height:innerHeight,dpr:devicePixelRatio};
    let timer;
    const ready=await Promise.race([document.fonts.ready.then(()=>true),new Promise(r=>{timer=setTimeout(()=>r(false),timeout)})]);
    clearTimeout(timer);
    if(!ready) findings.push({type:'font-timeout'});
    for(const f of document.fonts) if(f.status==='error') findings.push({type:'font-load',family:f.family,weight:f.weight});
    const root=document.scrollingElement||document.documentElement;
    if(root.scrollWidth>root.clientWidth+1&&(!audit||audit.overflow(root)))findings.push({type:'x-overflow',px:root.scrollWidth-root.clientWidth});
    const name=audit?.name||(e=>{
      const path=[];
      while(e&&e.nodeType===1){
        if(e.id){path.unshift('#'+CSS.escape(e.id));break}
        let i=1;
        for(let s=e.previousElementSibling;s;s=s.previousElementSibling)if(s.localName===e.localName)i++;
        path.unshift(e.localName+':nth-of-type('+i+')');e=e.parentElement;
      }
      return path.join('>');
    });
    const visible=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true});
    const inside=r=>r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth&&r.width>0&&r.height>0;
    const add=(type,e,other,extra={})=>findings.push({type,at:name(e),...(other?{other:name(other)}:{}),...extra});
    for(const [sel,edge='left',tol=2] of align){
      const group=[...document.querySelectorAll(sel)].filter(visible);
      if(group.length<2){findings.push({type:'alignment-unverified',sel});continue}
      const val=e=>{const r=e.getBoundingClientRect();return edge==='cx'?r.x+r.width/2:edge==='cy'?r.y+r.height/2:r[edge]};
      for(const e of group.slice(1)){
        const delta=val(e)-val(group[0]);
        if(!Number.isFinite(delta))throw Error('invalid alignment edge');
        if(Math.abs(delta)>tol)add('misaligned',e,group[0],{edge,delta});
      }
    }
    for(const e of document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[tabindex]')){
      if(e.matches(':disabled,[disabled],[aria-disabled=true]')||!visible(e))continue;
      if(audit&&(audit.inHidden(e)||e.closest('[inert]')))continue;
      const r=e.getBoundingClientRect();
      if(!inside(r))continue;
      let count=0,blocked=0,cover;
      for(const [dx,dy] of [[.5,.5],[.25,.5],[.75,.5],[.5,.25],[.5,.75]]){
        const x=r.x+dx*r.width,y=r.y+dy*r.height;
        if(x<0||x>=innerWidth||y<0||y>=innerHeight)continue;
        count++;
        const top=document.elementFromPoint(x,y);
        if(!top||!e.contains(top)){blocked++;cover=top}
      }
      if(blocked)add(blocked===count?'blocked':'partial-cover',e,cover,{blocked,count});
    }
// Heuristics: review exceptions against screenshots and actual interaction.
    const ids=new Set();
    for(const e of document.querySelectorAll('[id]')){
      if(e.id&&ids.has(e.id))add('duplicate-id',e);
      ids.add(e.id);
    }
    for(const e of document.querySelectorAll('[aria-labelledby],[aria-describedby],[aria-controls],label[for]')){
      for(const key of ['aria-labelledby','aria-describedby','aria-controls','for']){
        if((e.getAttribute(key)||'').split(/\s+/).some(id=>id&&!ids.has(id)))add('missing-reference',e,null,{key});
      }
    }
    if(!document.documentElement.lang.trim()&&window===window.top)add('missing-language',document.documentElement);
    for(const e of document.querySelectorAll('img,video,button,[role=button],a,input,textarea,select,[tabindex],iframe')){
      const r=e.getBoundingClientRect();
      if(!visible(e)||!inside(r))continue;
      const named=[e.getAttribute('aria-label'),e.getAttribute('aria-labelledby'),e.getAttribute('title'),e.querySelector('img[alt]')?.alt,e.textContent].some(x=>x?.trim());
      if(e.tabIndex>0)add('positive-tabindex',e);
      if(e.tabIndex>=0&&e.closest('[aria-hidden=true]')&&!e.closest('[inert]'))add('hidden-focusable',e);
      if(e.localName==='img'){
        if(e.complete&&!e.naturalWidth&&(e.currentSrc||e.getAttribute('src')))add('broken-image',e);
        if(!e.hasAttribute('alt')&&!e.matches('[aria-hidden=true],[role=none],[role=presentation],[aria-label],[aria-labelledby]'))add('missing-alt',e);
        const st=getComputedStyle(e);
        const w=e.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight),h=e.clientHeight-parseFloat(st.paddingTop)-parseFloat(st.paddingBottom);
        if(st.objectFit==='fill'&&e.naturalWidth&&e.naturalHeight&&w>0&&h>0&&Math.abs(w/h*e.naturalHeight/e.naturalWidth-1)>.05)add('stretched-image',e);
      }
      if(e.matches('button,a[href],[role=button]')&&!named)add('unnamed-action',e);
      if(!audit&&e.matches('button,[role=button],input[type=checkbox],input[type=radio]')&&(r.width<24||r.height<24))add('small-target',e);
      if(e.matches('input:not([type=button],[type=submit],[type=reset],[type=image]),textarea,select')&&!e.labels?.length&&!e.matches('[aria-label],[aria-labelledby],[title]'))add('missing-label',e);
      if(e.matches('a[href^="#"]')&&e.hash.length>1){
        try{const id=decodeURIComponent(e.hash.slice(1));if(!ids.has(id)&&!document.getElementsByName(id).length)add('fragment-review',e)}
        catch{add('fragment-review',e)}
      }
      if(e.localName==='iframe'&&!e.title.trim()&&!e.hasAttribute('aria-label'))add('untitled-frame',e);
      if(e.localName==='video'&&e.error)add('video-error',e);
      if(e.matches('[role=button]')&&e.tabIndex<0&&!e.matches(':disabled,[aria-disabled=true]'))add('keyboard-review',e);
    }
    const walk=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT);
    const range=document.createRange();
    while(walk.nextNode()){
      const n=walk.currentNode,e=n.parentElement;
      if(!e||!n.data.trim()||!visible(e)||e.closest('script,style,noscript,svg,option')||audit?.inHidden(e))continue;
      range.selectNodeContents(n);
      for(const r of range.getClientRects()){
        if(!inside(r))continue;
        let l=r.left,t=r.top,b=r.bottom,u=r.right,cut=null;
        for(let p=e;p;p=p.parentElement){
          const s=getComputedStyle(p);
          if(s.display==='inline'||s.display==='contents'||(s.overflowX==='visible'&&s.overflowY==='visible'))continue;
          const box=p.getBoundingClientRect();
          const x=box.x+p.clientLeft,y=box.y+p.clientTop;
          if(s.overflowX!=='visible'){
            if(/hidden|clip/.test(s.overflowX)&&(l<x-1||u>x+p.clientWidth+1))cut=p;
            l=Math.max(l,x);u=Math.min(u,x+p.clientWidth);
          }
          if(s.overflowY!=='visible'){
            if(/hidden|clip/.test(s.overflowY)&&(t<y-1||b>y+p.clientHeight+1))cut=p;
            t=Math.max(t,y);b=Math.min(b,y+p.clientHeight);
          }
        }
        if(cut)add('clip-risk',e,cut);
        if(audit&&u>l&&b>t)audit.text(e,r);
        if(u>l&&b>t)lines.push({l,t,b,u,e});
      }
    }
    lines.sort((a,b)=>a.t-b.t);
    for(let i=0;i<lines.length;i++){
      const a=lines[i];
      for(let j=i+1;j<lines.length&&lines[j].t<a.b;j++){
        const b=lines[j],w=Math.min(a.u,b.u)-Math.max(a.l,b.l),h=Math.min(a.b,b.b)-b.t;
        if(w>2&&h>Math.max(2,.28*Math.min(a.b-a.t,b.b-b.t)))add('text-overlap',a.e,b.e);
      }
    }
    audit?.scan(visible,inside);
    return {frame,lines:lines.length,findings:[...new Map(findings.map(f=>[JSON.stringify(f),f])).values()]};
  },{align,timeout,audit});
  result.renderedFonts=[];
  if(Object.keys(fonts).length){
    let session;
    try{
      if(typeof target.context!=='function')throw Error('Font probe requires a top-level Page');
      session=await target.context().newCDPSession(target);
      await session.send('DOM.enable');await session.send('CSS.enable');
      const {root}=await session.send('DOM.getDocument');
      for(const [selector,allowed] of Object.entries(fonts)){
        const {nodeIds}=await session.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector});
        if(!nodeIds.length)result.findings.push({type:'font-unverified',selector});
        for(const [index,nodeId] of nodeIds.entries()){
          const {fonts:used}=await session.send('CSS.getPlatformFontsForNode',{nodeId});
          const names=used.filter(x=>x.glyphCount).map(x=>x.familyName);
          result.renderedFonts.push({selector,index,names});
          if(!names.length)result.findings.push({type:'font-unverified',selector,index});
          else if(names.some(f=>!allowed.includes(f)))result.findings.push({type:'unexpected-font',selector,index,names});
        }
      }
    }catch(e){result.findings.push({type:'font-unverified',reason:e.message.split('\n')[0].slice(0,150)})}
    finally{if(session)await session.detach()}
  }
  return result;
}

// Keep DOM references and snapshots in a page-local handle, never on window or in the DOM.
function createAudit({helpers:H,limits,keyboard,focus,evidence}){
  const actions='button,a[href],[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=radio],[role=switch],[role=option],input:not([type=hidden]),select,textarea,summary';
  const focusables='button,a[href],area[href],input:not([type=hidden]),select,textarea,summary,[tabindex],iframe,object,embed,audio[controls],video[controls],[contenteditable]:not([contenteditable=false])';
  const disabled=e=>H.inactive(e)||e.matches('[disabled]')||!!e.closest('[hidden]');
  const focusable=e=>e.matches(focusables)&&!e.matches(':disabled,[disabled]')&&!e.closest('[inert],[hidden]')&&
    e.checkVisibility({visibilityProperty:true});
  const style=e=>getComputedStyle(e);
  const hidden=e=>H.visuallyHidden(style(e));
  const inHidden=e=>H.inHidden(e,style);
  const texts=new Map(),reviews=new Map(),hiddenFocus=new Map(),low=[],unknown=[];
  const before=new Map(),seen=new Set(),scrolls=[];
  const name=H.selector;
  const {add,finish:collect}=H.collector(name,evidence);
  let visible,inside;
  // Ignore overflow caused solely by an off-screen clipped helper, without changing page styles.
  function overflow(root){
    const right=root.clientWidth+1;
    let masked=false;
    const range=document.createRange();
    for(const e of document.querySelectorAll('*')){
      if(e===root)continue;
      const box=e.getBoundingClientRect();
      let spills=box.right+scrollX>right;
      // scrollWidth propagates through wrappers. Only attribute their own text to them.
      if(!spills&&box.left+scrollX+e.scrollWidth>right&&style(e).overflowX==='visible'){
        for(const n of e.childNodes){
          if(n.nodeType!==3||!n.data.trim())continue;
          range.selectNodeContents(n);
          if(range.getBoundingClientRect().right+scrollX>right){spills=true;break}
        }
      }
      if(!spills)continue;
      if(inHidden(e)){masked=true;continue}
      let clipped=false;
      for(let p=e.parentElement;p&&p!==root;p=p.parentElement){
        if(/^(hidden|clip|auto|scroll)$/.test(style(p).overflowX)){clipped=true;break}
      }
      if(!clipped)return true;
    }
    return !masked;
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const colors=new Map();
  function color(css){
    if(colors.has(css))return colors.get(css);
    const direct=H.parse(css);
    if(direct){colors.set(css,direct);return direct}
    if(!ctx||!css)return null;
    // Invalid assignments retain the previous fill. Two sentinels disambiguate a valid match.
    ctx.fillStyle='#010203';ctx.fillStyle=css;
    const normalized=ctx.fillStyle;
    ctx.fillStyle='#040506';ctx.fillStyle=css;
    if(ctx.fillStyle!==normalized)return null;
    let rgba=H.parse(normalized);
    if(!rgba){
      // CSS Color 4 can serialize in its original colour space. Read one sRGB pixel.
      ctx.clearRect(0,0,1,1);ctx.fillRect(0,0,1,1);
      const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
      rgba=[r,g,b,a/255];
    }
    colors.set(css,rgba);
    return rgba;
  }
  function mediaBehind(e,r){
    const stack=document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2);
    const start=stack.indexOf(e);
    for(const item of stack.slice(start+1)){
      if(item.matches('img,video,canvas'))return item;
      if(color(style(item).backgroundColor)?.[3]===1&&style(item).opacity==='1')break;
    }
  }
  function pixels(e,ink,role,r){
    return H.pixels(e,ink,role,style,color,r&&(()=>mediaBehind(e,r)));
  }
  function checkContrast(e,ink,role,need,r){
    if(H.inactive(e)||inHidden(e))return;
    const result=H.classify(pixels(e,ink,role,r),need);
    if(!result)return;
    if(result.reason)unknown.push([e,result]);
    else low.push([e,{...result,role}]);
  }
  function text(e,r){
    if(!texts.has(e))texts.set(e,r);
  }
  // Only exempt inline links sharing a rendered line with other text.
  function running(e){
    const parent=e.parentElement;
    if(!parent||!e.matches('a[href]')||style(e).display!=='inline')return false;
    const lines=[...e.getClientRects()],range=document.createRange();
    const walk=document.createTreeWalker(parent,NodeFilter.SHOW_TEXT);
    while(walk.nextNode()){
      const n=walk.currentNode;
      if(!n.data.trim()||n.parentElement.closest(actions)||!visible(n.parentElement)||inHidden(n.parentElement))continue;
      range.selectNodeContents(n);
      for(const r of range.getClientRects())if(lines.some(l=>r.top<l.bottom&&r.bottom>l.top))return true;
    }
    return false;
  }
  function link(e,s){
    const p=style(e.parentElement);
    if(s.textDecorationLine!=='none'||parseFloat(s.borderBottomWidth)>0||
        s.boxShadow!=='none'||s.fontWeight!==p.fontWeight||s.fontStyle!==p.fontStyle||
        s.fontSize!==p.fontSize||s.transform!==p.transform||ring(s)||
        e.childElementCount||['::before','::after'].some(k=>!['none','normal'].includes(getComputedStyle(e,k).content)))return;
    const r=texts.get(e)||e.getBoundingClientRect();
    const a=pixels(e,s.color,'text',r),b=pixels(e.parentElement,p.color,'text',r);
    if(a.reason||b.reason)return;
    const adjacent=b.pairs.map(pair=>pair.bg);
    const backgroundColor=color(s.backgroundColor)?.[3]===0?'transparent':s.backgroundColor;
    const cue={color:s.color,backgroundColor,opacity:s.opacity,adjacent};
    if(!H.colorOnly(cue,{color:p.color,backgroundColor:'transparent',opacity:'1'},color))return;
    let ratio=Infinity;
    // A transparent inline link and its parent share the same gradient stops.
    if(a.pairs.length===b.pairs.length){
      for(const [i,x] of a.pairs.entries())ratio=Math.min(ratio,H.contrast(x.fg,b.pairs[i].fg));
    }else if(a.pairs.length===1||b.pairs.length===1){
      for(const x of a.pairs)for(const y of b.pairs)ratio=Math.min(ratio,H.contrast(x.fg,y.fg));
    }
    if(ratio<3)add('color-only-state',e,{role:'link',ratio:+ratio.toFixed(4),need:3});
  }
  const keys=['aria-selected','aria-current','aria-pressed','aria-checked','aria-invalid'];
  const properties=['color','backgroundColor','outlineColor','textDecorationColor','fill','stroke',
    'fontWeight','fontStyle','fontSize','textDecorationLine','textDecorationStyle','textDecorationThickness',
    'outlineWidth','outlineStyle','outlineOffset','boxShadow','textShadow','width','height','transform',
    'opacity','backgroundImage','padding','borderRadius','letterSpacing','display','visibility',
    ...H.sides.flatMap(side=>['Width','Style','Color'].map(k=>'border'+side+k))];
  function stateStyle(e){
    const s=style(e);
    const result=Object.fromEntries(properties.map(k=>[k,s[k]]));
    result.before=getComputedStyle(e,'::before').content;
    result.after=getComputedStyle(e,'::after').content;
    result.text=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.data.trim()).join(' ').trim();
    if(e.matches('input[type=submit],input[type=button],input[type=reset]'))result.text=e.value;
    return result;
  }
  function errorMessage(e){
    for(const attr of ['aria-describedby','aria-errormessage']){
      for(const id of (e.getAttribute(attr)||'').split(/\s+/)){
        const el=id&&document.getElementById(id);
        if(!el||inHidden(el))continue;
        const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),range=document.createRange();
        while(walk.nextNode()){
          const n=walk.currentNode;
          if(!n.data.trim()||!visible(n.parentElement)||inHidden(n.parentElement))continue;
          range.selectNodeContents(n);
          if([...range.getClientRects()].some(inside))return true;
        }
      }
    }
    return false;
  }
  function states(){
    const cache=new Map();
    const snapshot=e=>{
      if(!cache.has(e)){
        const nodes=[e,...e.querySelectorAll('*')].filter(n=>!inHidden(n));
        cache.set(e,nodes.map(n=>({node:n,values:stateStyle(n)})));
      }
      return cache.get(e);
    };
    function onlyColor(e,other){
      const a=snapshot(e),b=snapshot(other);
      if(a.length!==b.length)return false;
      let changed=false;
      for(let i=0;i<a.length;i++){
        const left=a[i],right=b[i];
        if(left.node.localName!==right.node.localName)return false;
        const x=left.values,y=right.values;
        if(!Object.keys(x).some(k=>k!=='adjacent'&&x[k]!==y[k]))continue;
        for(const item of [left,right]){
          const v=item.values;
          if(!v.adjacent)v.adjacent=pixels(item.node,'transparent','focus').pairs?.map(p=>p.bg)??[];
        }
        if(!H.colorOnly(x,y,color))return false;
        changed=true;
      }
      return changed;
    }
    for(const e of document.querySelectorAll(keys.map(k=>'['+k+']').join(','))){
      if(!e.parentElement||!visible(e)||inHidden(e)||!inside(e.getBoundingClientRect()))continue;
      const active=keys.filter(k=>e.hasAttribute(k)&&!['false',''].includes(e.getAttribute(k)));
      if(!active.length||active.includes('aria-invalid')&&errorMessage(e))continue;
      let paired=false;
      for(const other of e.parentElement.children){
        if(e===other||e.localName!==other.localName||e.getAttribute('role')!==other.getAttribute('role'))continue;
        const key=active.find(k=>e.getAttribute(k)!==other.getAttribute(k));
        if(!key||!visible(other)||inHidden(other)||!inside(other.getBoundingClientRect()))continue;
        if(limits.staticStates&&e.textContent.trim()===other.textContent.trim())paired=true;
        if(onlyColor(e,other)){
          add('color-only-state',e,{attribute:key,value:e.getAttribute(key),otherValue:other.getAttribute(key)},other);
          paired=true;
          break;
        }
      }
      // A separate action in the same group must not hide a genuine state pair.
      const siblings=e.localName==='button'?[...e.parentElement.children].filter(s=>
        s!==e&&s.localName===e.localName&&s.getAttribute('role')===e.getAttribute('role')):[];
      const unrelated=siblings.some(s=>!active.some(k=>s.hasAttribute(k)))&&
        !siblings.some(s=>active.some(k=>s.getAttribute(k)==='false'));
      // Opt in only on a disposable, static, offline copy. Never toggle live controls.
      if(!paired && limits.staticStates && location.protocol==='file:' && !unrelated &&
         !document.querySelector('script,iframe,object,embed') && !disabled(e) &&
         !e.childElementCount && e.matches('button,input,a[aria-current],[role=tab],[role=switch]')){
        for(const key of active){
          const value=e.getAttribute(key),on=stateStyle(e);
          let off;
          try{
            if(key==='aria-current')e.removeAttribute(key);
              else e.setAttribute(key,'false');
            off=stateStyle(e);
          }finally{e.setAttribute(key,value)}
          if(H.colorOnly(on,off,color)){
            add('color-only-state',e,{attribute:key,value,otherValue:key==='aria-current'?null:'false',method:'static-copy'});
            break;
          }
        }
      }
    }
  }
  function targets(){
    const boxes=[];
    for(const e of document.querySelectorAll(actions+',[tabindex]')){
      if((!e.matches(actions)&&e.tabIndex<0)||disabled(e)||!visible(e)||inHidden(e))continue;
      const r=e.getBoundingClientRect();
      if(r.width>0&&r.height>0)boxes.push({e,x:r.x,y:r.y,width:r.width,height:r.height});
    }
    for(const box of boxes){
      const {e,width,height}=box,s=style(e),size=limits.target;
      if(!inside(e.getBoundingClientRect()))continue;
      if(e.matches('input,select,textarea')){
        // Entered values are painted by the browser, not by DOM text nodes.
        if(e.matches('textarea,select,input:is(:not([type]),[type=text],[type=search],[type=email],[type=url],[type=number],[type=tel],[type=submit],[type=reset],[type=button])') &&
            e.value.trim() && !texts.has(e)){
          const size=parseFloat(s.fontSize);
          checkContrast(e,s.color,'text',H.large(size,+s.fontWeight)?limits.large:limits.text,e.getBoundingClientRect());
        }
        const side=['Top','Right','Bottom','Left'].find(k=>parseFloat(s['border'+k+'Width'])>0);
        const nativeMark=e.matches('input[type=checkbox],input[type=radio]')&&s.appearance!=='none';
        if(side||!nativeMark){
          checkContrast(e,side?s['border'+side+'Color']:'transparent','ui',3);
        }
      }
      if(running(e)){link(e,s);continue}
      if(width>=size&&height>=size)continue;
      if(e.matches('input[type=checkbox],input[type=radio]')){
        const label=e.closest('label')?.getBoundingClientRect();
        if(label&&label.width>=size&&label.height>=size)continue;
      }
      if(!H.spaced(box,boxes,size))add('small-target',e,{width,height,need:size});
    }
  }
  function scan(isVisible,inViewport){
    visible=isVisible;inside=inViewport;
    for(const [e,r] of texts){
      const s=style(e),size=parseFloat(s.fontSize);
      if(innerWidth<=limits.narrow&&size<limits.smallText){
        add('small-text',e,{size,need:limits.smallText,width:innerWidth});
      }
      checkContrast(e,s.color,'text',H.large(size,+s.fontWeight)?limits.large:limits.text,r);
    }
    targets();states();
    for(const e of document.querySelectorAll('*')){
      if(hidden(e)){
        const controls=[e,...e.querySelectorAll(focusables)].filter(focusable);
        if(controls.length){
          const r=e.getBoundingClientRect();
          reviews.set(e,{width:r.width,height:r.height});
          for(const control of controls)hiddenFocus.set(control,e);
        }
      }
      if(keyboard){
        if(focusable(e)){
          before.set(e,indicator(e));
          if(e.parentElement)before.set(e.parentElement,indicator(e.parentElement));
        }
        if(e!==document.scrollingElement&&(e.scrollHeight>e.clientHeight||e.scrollWidth>e.clientWidth)){
          scrolls.push([e,e.scrollLeft,e.scrollTop]);
        }
      }
    }
    if(keyboard)scrolls.push([window,scrollX,scrollY]);
    else if(focus)add('focus-unverified',null,{reason:'Page required'});
  }
  function ring(s){
    // Edge can compute 3px even when outline-style is none.
    return s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>0&&color(s.outlineColor)?.[3]!==0;
  }
  function indicator(e){
    if(!e)return '';
    const s=style(e);
    const border=['Top','Right','Bottom','Left'].map(k=>parseFloat(s['border'+k+'Width'])?s['border'+k]:'');
    return JSON.stringify([ring(s)?s.outline:'',
      s.boxShadow,...border,s.backgroundColor,s.color,s.textDecorationLine,s.opacity,s.transform]);
  }
  async function step(){
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    const e=document.activeElement;
    if(!e||e===document.body||e===document.documentElement||seen.has(e))return false;
    seen.add(e);
    const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    const hit=document.elementFromPoint(x,y);
    const shown=visible(e)&&inside(r)&&!inHidden(e);
    if(hiddenFocus.has(e)){
      reviews.delete(hiddenFocus.get(e));
      if(!shown)add('focus-invisible',e,{tab:seen.size});
      return true;
    }
    if(before.has(e)&&indicator(e)===before.get(e)&&indicator(e.parentElement)===before.get(e.parentElement)){
      add('focus-invisible',e,{tab:seen.size});
    }
    if(!shown||!hit||!e.contains(hit)){
      add('focus-obscured',e,{x,y,inViewport:inside(r)},hit);
    }
    const s=style(e);
    if(!H.nativeRing(s)&&ring(s)){
      checkContrast(e,s.outlineColor,'focus',3);
    }
    return true;
  }
  function restore(){
    document.activeElement?.blur?.();
    for(const [node,left,top] of scrolls)node.scrollTo({left,top,behavior:'instant'});
  }
  function finish(){
    for(const [e,detail] of low)add('low-contrast',e,detail);
    for(const [e,detail] of unknown)add('contrast-unknown',e,detail);
    for(const [e,detail] of reviews)add('hidden-focus-review',e,detail);
    return collect();
  }
  return {name,text,inHidden,overflow,scan,step,restore,finish};
}

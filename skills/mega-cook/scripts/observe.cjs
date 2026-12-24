'use strict';
// Runs inside each document, including before the first application script.
module.exports = function observe(hidden) {
  const css = e => getComputedStyle(e), rect = e => e.getBoundingClientRect();
  const all = (sel,root=document) => [...root.querySelectorAll(sel)];
  const box = r => [r.x,r.y,r.width,r.height].map(Math.round);
  const label = e => (e.id ? '#'+e.id : e.getAttribute('aria-label') || e.innerText?.trim() || e.localName).slice(0,68);
  let clean=[],asked=false;
  const targets=e=>clean.filter(sel=>document.querySelector(sel)===e);
  const reduced=q=>/prefers-reduced-motion\b/i.test(q);
  const media=window.matchMedia.bind(window);
  window.matchMedia=q=>{if(reduced(q))asked=true;return media(q)};
  function calm(){
    function branch(rule){
      if(reduced(rule.media?.mediaText))return true;
      try{return [...(rule.cssRules||[])].some(branch)}catch{return false}
    }
    return asked || [...document.styleSheets,...document.adoptedStyleSheets].some(branch);
  }
  const shown = e => e && e.checkVisibility({opacityProperty:true,visibilityProperty:true}) && !e.closest('[inert],[hidden]');
  const screen = r => r.width>0 && r.height>0 && r.left<innerWidth && r.top<innerHeight && r.bottom>0 && r.right>0;
  function hits(e,r=rect(e)) {
    if (!screen(r) || !shown(e)) return [];
    const x=Math.max(0,r.left), y=Math.max(0,r.top), w=Math.min(r.right,innerWidth)-x, h=Math.min(r.bottom,innerHeight)-y;
    return [[.5,.5],[.14,.5],[.86,.5],[.5,.18],[.5,.82]].map(([a,b])=>[x+w*a,y+h*b]).filter(p=>e.contains(document.elementFromPoint(...p)));
  }
  // Keep CSS/document time running in the background. Hold application rAF callbacks until reveal.
  const raf=requestAnimationFrame.bind(window), queued=new Map();
  if(hidden){
    let id=0;
    Object.defineProperties(document,{hidden:{configurable:true,get:()=>hidden},visibilityState:{configurable:true,get:()=>hidden?'hidden':'visible'}});
    const cancel=cancelAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>{if(!hidden)return raf(f);queued.set(--id,f);return id};
    window.cancelAnimationFrame=n=>n<0?queued.delete(n):cancel(n);
  }
  let frames=[],active=true,last=-200,records=new Map(),previous=new Map(),jsMoves=0,sampling=true,watch;
  function tick(t){
    if(active)frames.push(t);
    if(sampling && document.body && t-last>=100){
      last=t;
      const targets=new Set();
      for(const a of document.getAnimations()){
        const e=a.effect?.target, timing=a.effect?.getComputedTiming();
        if(!e || !timing || a.playState!=='running' || timing.duration<100)continue;
        const key=a.animationName||a.transitionProperty||'web animation';
        if(!records.has(a))records.set(a,{name:key,end:Number.isFinite(timing.endTime)?Math.round(t+timing.endTime-a.currentTime):null,on:0,out:0,covered:0});
        if(a.currentTime<timing.delay || targets.has(e))continue;
        targets.add(e);
        const m=records.get(a),r=rect(e);
        if(!r.width || !r.height || !shown(e))continue;
        const s=css(e),state=[...box(r),s.transform,s.opacity,s.rotate,s.translate,s.scale,s.filter,s.clipPath,s.strokeDashoffset,s.backgroundPosition,s.color].join('|');
        if(!screen(r))m.out++;
        else {
          let owner=e;
          while(owner.parentElement && css(owner).pointerEvents==='none')owner=owner.parentElement;
          if(hits(owner,r).length){
            m.on++;m.area=Math.max(m.area||0,Math.round(Math.min(r.width,innerWidth)*Math.min(r.height,innerHeight)));
            if(m.signature && m.signature!==state)m.changed=true;
          }else m.covered++;
        }
        m.signature=state;
      }
      for(const x of [.2,.5,.8])for(const y of [.2,.5,.8]){
        const e=document.elementFromPoint(x*innerWidth,y*innerHeight);
        if(!e || !shown(e))continue;
        const k=box(rect(e)).join(',')+css(e).opacity+css(e).transform;
        if(previous.has(e) && previous.get(e)!==k)jsMoves++;
        previous.set(e,k);
      }
    }
    if(watch)for(const [sel,seen] of watch){
      const e=document.querySelector(sel);
      if(e && hits(e).length)seen.add([ ...box(rect(e)),css(e).transform,css(e).opacity,css(e).rotate,css(e).translate ].join('|'));
    }
    raf(tick);
  }
  raf(tick);
  function motion(){
    sampling=false;
    const list=[...records.values()],moving=list.filter(m=>m.changed&&m.on>=2);
    const visible=[...new Set(moving.map(m=>m.name))];
    const outside=[...new Set(list.filter(m=>!m.on && m.out>=2 && !visible.includes(m.name)).map(m=>m.name))];
    return {visible,outside,jsMoves,moves:!!(visible.length||jsMoves>1),
      finite:[...new Set(moving.filter(m=>m.end && m.area>1000).map(m=>m.name))],
      end:Math.max(0,...list.map(m=>m.end||0)),samples:list.length};
  }
  function reveal(){
    hidden=false;records.clear();previous.clear();jsMoves=0;sampling=true;
    delete document.hidden;delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
    for(const f of queued.values())raf(f);
    queued.clear();
  }
  const fieldSel='textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=tel],[type=url],[type=password]),[contenteditable=true],[contenteditable=""]';
  const value=e=>e.isContentEditable?e.innerText:e.value;
  const fields=()=>all(fieldSel).filter(e=>!e.disabled && !e.readOnly && hits(e).length);
  function focusInfo(e){
    const s=css(e);
    function dark(c){
      const [r,g,b,a=1]=c.match(/[\d.]+/g)?.map(Number)||[];
      return Math.max(r,g,b)<88 && a>=.65;
    }
    const outline=parseFloat(s.outlineWidth)>=2 && s.outlineStyle!=='none' && dark(s.outlineColor);
    const border=['Top','Bottom','Left','Right'].every(side=>parseFloat(s['border'+side+'Width'])>=1 && dark(s['border'+side+'Color']));
    const shadow=[...s.boxShadow.matchAll(/(rgba?\([^)]+\))\s+([^,]+)/g)].some(([,c,v])=>{
      const [x,y,blur,spread]=v.split(/\s+/).map(parseFloat);
      return dark(c) && spread>=1 && Math.max(Math.abs(x),Math.abs(y),blur)<=spread;
    });
    return {box:box(rect(e)),place:label(e),targets:targets(e),dark:outline||border||shadow};
  }
  const focusState=()=>({at:document.activeElement,dark:new Set([...document.querySelectorAll(fieldSel)].filter(e=>focusInfo(e).dark))});
  function newDark(was){
    const e=document.activeElement,i=e && e!==was.at && e.matches(fieldSel) && !was.dark.has(e) && focusInfo(e);
    return i && i.dark?i:null;
  }
  const clear=c=>c==='transparent'||/^rgba\(.*?,\s*0\)$/.test(c);
  function ink(e){
    const r=rect(e),v=value(e),scope=e.parentElement, near=all('*',scope).filter(n=>n!==e && !n.contains(e) && shown(n) && rect(n).bottom>r.top && rect(n).top<r.bottom);
    const mirror=near.find(n=>v && n.textContent===v && ![...n.children].some(c=>c.textContent===v));
    const text=mirror||e,s=css(text), letters=mirror?[mirror,...all('*',mirror)]:[e];
    const background=letters.filter(n=>!clear(css(n).backgroundColor)).length;
    const line=near.find(n=>{const b=rect(n);return !n.textContent.trim() && b.width>0 && b.width<=3 && b.height>9 && b.left>=r.left-3 && b.left<r.right && (!clear(css(n).backgroundColor)||css(n).backgroundImage!=='none')});
    const glyphs=letters.filter(n=>n.childElementCount===0 && n.textContent.length===1);
    let caret=false,overhang=0;
    if(mirror && glyphs.length){
      const ctx=document.createElement('canvas').getContext('2d');
      const g=glyphs.at(-1),b=rect(g),gs=css(g);
      ctx.font=[gs.fontStyle,gs.fontWeight,gs.fontSize,gs.fontFamily].join(' ');
      const metrics=ctx.measureText(g.textContent),scale=b.width/(metrics.width||b.width||1);
      const x=line?rect(line).left:!clear(css(e).caretColor) && e.selectionEnd===v.length?b.right:Infinity;
      overhang=Math.round(b.left+metrics.actualBoundingBoxRight*scale-x);
      caret=Number.isFinite(x) && (line?x<b.left-1 || overhang>1 : overhang>=3);
    }
    const faded=letters.some(n=>{
      const style=css(n),fill=style.webkitTextFillColor;
      if(+style.opacity<.55 || (/^rgba/.test(fill) && !clear(fill) && parseFloat(fill.split(',').at(-1))<.45))return true;
      if(style.backgroundClip!=='text' || !clear(fill) || !/gradient/.test(style.backgroundImage))return false;
      const stops=[...style.backgroundImage.matchAll(/rgba?\((\d+), (\d+), (\d+)/g)].map(([,r,g,b])=>.21*r+.72*g+.07*b);
      return Math.max(...stops)-Math.min(...stops)>90;
    });
    const missing=!mirror && clear(s.webkitTextFillColor) && s.backgroundClip!=='text';
    const covered=!(mirror?hits(scope,rect(mirror)):hits(e)).length || !!(mirror && glyphs.some(n=>{const b=rect(n);return b.right<r.left-3||b.left>r.right+3}));
    return {background,fill:s.backgroundColor,caret,overhang,mirror:!!mirror,faded,missing,covered,box:box(r)};
  }
  const vi=/[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ\u1ea0-\u1ef9]/i;
  // Use actual glyph nodes where possible. Native input text lives in a closed UA shadow root.
  function fonts(e){
    const pairs=[],probes=[],nodes=[];
    function add(n,str,field){
      const s=css(n),letters=[...new Set([...str].filter(c=>vi.test(c)))];
      if(!letters.length)return;
      const sample=c=>{
        const actual=field && [...field.parentElement.querySelectorAll('*')].find(g=>g.childElementCount===0 && g.textContent===c && shown(g));
        if(actual){nodes.push(actual);return nodes.length-1}
        const span=document.createElement('span');
        span.style.cssText='all:initial;position:fixed;left:0;top:0;opacity:.001;pointer-events:none';
        for(const k of ['fontFamily','fontSize','fontWeight','fontStyle','fontStretch','fontVariationSettings'])span.style[k]=s[k];
        span.textContent=c;document.body.append(span);probes.push(span);nodes.push(span);return nodes.length-1;
      };
      const base=sample('a'),source=field?null:nodes.push(n)-1;
      for(const c of letters)pairs.push({base,source,accent:sample(c),letter:c,place:label(n),targets:targets(n),box:box(rect(n))});
    }
    if(e)add(e,value(e),e);
    else {
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      for(let n; n=walker.nextNode();)if(vi.test(n.data) && !n.parentElement.closest('script,style,template') && hits(n.parentElement).length)nodes.push(n.parentElement);
      for(const n of new Set(nodes.splice(0)))add(n,[...n.childNodes].filter(t=>t.nodeType===3).map(t=>t.data).join(''));
    }
    window.__tryout.nodes=nodes;window.__tryout.remove=()=>{probes.forEach(n=>n.remove());nodes.length=0};
    return pairs;
  }
  // real: behind a server a click may order, cancel or send something for good.
  function controls(real){
    const controls=all('button,a[href],[role=button],[role=tab],summary,input[type=button]').filter(e=>!e.disabled && e.getAttribute('aria-disabled')!=='true' && !e.closest('[download]'));
    return controls.flatMap(e=>{
      const point=hits(e)[0],name=label(e),hint=[name,e.title,e.getAttribute('aria-label'),e.innerText].join(' ').normalize();
      if(real && /hủy|huỷ|cancel|(?<!cài )đặt|mua|order|buy|\bpay|confirm|xác nhận|gửi|send|duyệt|approve|từ chối|reject|reset/i.test(hint))return [];
      if(!point || /delete|remove|logout|sign out|purchase|submit|sign in|xóa|xoá|đăng xuất|thanh toán/i.test(hint) || e.form && e.type==='submit')return [];
      if(e.href && (typeof e.href!=='string'||new URL(e.href).origin!==location.origin || e.target==='_blank'))return [];
      return [{name,point,score:/next|turn|contents|forward|tiếp|mục lục|sau|→|›/i.test(hint)?3:/page|trang|back|prev/i.test(hint)?2:1}];
    }).sort((a,b)=>b.score-a.score);
  }
  function wheel(){
    const roots=all('body *').filter(e=>e.scrollHeight>e.clientHeight+4 && /auto|scroll/.test(css(e).overflowY) && hits(e).length);
    const e=roots.sort((a,b)=>(b.scrollHeight-b.clientHeight)-(a.scrollHeight-a.clientHeight))[0];
    return {point:e?hits(e)[0]:[innerWidth/2,innerHeight/2],amount:e?e.scrollHeight:Math.max(innerHeight*.8,document.documentElement.scrollHeight)};
  }
  function inspect(targeted=false){
    const issues=new Map();
    const selected=targeted?clean.map(s=>document.querySelector(s)).filter(Boolean):null;
    function* textNodes(){
      if(selected){
        for(const e of selected)for(const n of e.childNodes)if(n.nodeType===3)yield n;
      }else{
        const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
        for(let n;n=w.nextNode();)yield n;
      }
    }
    let content=false;
    const flag=(kind,e,r,detail)=>{
      const key=kind+' '+label(e);
      if(!issues.has(key))issues.set(key,new Map());
      const group=issues.get(key);
      if(!group.has(e)){
        const place=label(e)+(group.size?' ('+(group.size+1)+')':'');
        group.set(e,{kind,place,targets:targets(e),box:box(r),detail});
      }
    };
    for(const n of textNodes()){
      const e=n.parentElement;
      if(n.data.trim().length<1 || e.closest('svg,script,style,noscript,template,[aria-hidden=true],option,textarea') || !shown(e) || css(e).pointerEvents==='none')continue;
      const range=document.createRange();range.selectNodeContents(n);
      for(const r of range.getClientRects()){
        if(!screen(r)||r.width<2||r.height<5)continue;
        let cut,clipped=false;
        for(let a=e;a && a!==document.body;a=a.parentElement){
          const s=css(a);
          if(s.overflowX==='visible' && s.overflowY==='visible')continue;
          const b=rect(a);
          if(r.bottom<=b.top || r.top>=b.bottom || r.left>=b.right || r.right<=b.left){clipped=true;break}
          if(s.textOverflow==='ellipsis' || s.webkitLineClamp!=='none')continue;
          if((/hidden|clip/.test(s.overflowX) && (r.right>b.right+4||r.left<b.left-4)) ||
             (/hidden|clip/.test(s.overflowY) && (r.bottom>b.bottom+Math.max(4,r.height*.28)||r.top<b.top-Math.max(4,r.height*.28))))cut=a;
        }
        if(clipped)continue;
        const points=hits(e,r);
        if(points.length)content=true;
        if(cut && points.length && r.width>14)flag('cut',e,r,label(cut));
        if(points.length>2 || r.width<14 || r.height<8)continue;
        const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(!top || e.contains(top) || top.contains(e) || top.closest('dialog,[aria-modal=true]'))continue;
        for(let a=top;a && !a.contains(e);a=a.parentElement){
          const s=css(a),b=rect(a);
          if(/fixed|sticky/.test(s.position) && b.height<innerHeight*.35){
            if(s.position==='fixed' || points.length)flag('header',e,r,label(a));
            break;
          }
          if(!points.length && !clear(s.backgroundColor) && +s.opacity>.85 && b.width<innerWidth*.94 && !e.closest('button,a,[role=button]') && r.top>=0 && r.bottom<=innerHeight){
            if(!a.closest('header,[role=banner]') && !/fixed|sticky/.test(css(a.parentElement).position))flag('covered',e,r,label(a));
          }
        }
      }
    }
    const lists='ul,ol,[role=list],[role=listbox],[role=menu]';
    for(const list of selected?selected.map(e=>e.parentElement).filter(e=>e?.matches(lists)):all(lists)){
      const item=list.lastElementChild;
      if(!item || !shown(item) || !hits(list).length)continue;
      const end=rect(item);
      for(let a=list;a && a!==document.body;a=a.parentElement){
        const s=css(a),b=rect(a);
        if(/hidden|clip/.test(s.overflowY) && end.bottom>b.bottom+6 && end.top>b.top && !hits(item).length && a.scrollTop===0){
          flag('last',item,b, label(a));break;
        }
        if(/scroll|auto/.test(s.overflowY)){
          if(a.scrollTop>0 && a.scrollTop+a.clientHeight>=a.scrollHeight-1 && !hits(item).length && screen(end) && end.bottom>b.top)
            flag('last',item,end,label(a));
          break;
        }
      }
    }
    if(!targeted && !content && !all('svg,img,canvas,video,button,a,input,textarea,iframe,[role=img]').some(e=>hits(e).length) &&
       !all('body,body *').some(e=>css(e).backgroundImage!=='none' && hits(e).length))flag('blank',document.body,rect(document.body));
    return [...issues.values()].flatMap(group=>[...group.values()]);
  }
  function expect(sel,parent){
    const e=document.querySelector(sel);
    if(!e)return {why:'không có trên trang'};
    if(!shown(e))return {box:box(rect(e)),why:'đang ẩn'};
    const r=rect(e),inside=r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
    let frame=true;
    if(parent){
      const b=document.querySelector(parent)?.getBoundingClientRect();
      frame=!!b && r.left>=b.left-1 && r.top>=b.top-1 && r.right<=b.right+1 && r.bottom<=b.bottom+1;
    }
    for(let a=e.parentElement;a;a=a.parentElement){
      const b=rect(a),s=css(a);
      if((s.overflowX!=='visible' && (r.left<b.left-1 || r.right>b.right+1)) || (s.overflowY!=='visible' && (r.top<b.top-1 || r.bottom>b.bottom+1)))frame=false;
    }
    const line=document.createRange();line.selectNodeContents(e);
    const words=rect(line),tight=words.width && words.width<r.width && screen(words)?box(words):undefined;
    const points=hits(e),why=points.length===5?undefined:!screen(r)?'nằm ngoài màn hình':!points.length?'bị lớp khác che':inside?'bị che một phần':'chỉ lộ một phần';
    return {why,point:points[0],visible:!!points.length,'not-covered':points.length===5,inside:inside&&frame,moves:watch?.get(sel)?.size>1,box:box(r),tight};
  }
  // What a person could notice on every element at rest, to compare two versions of one page.
  function looks(){
    const out={};
    for(const e of all('body *').slice(0,2000)){
      const r=rect(e);
      if(!r.width || !r.height || !shown(e))continue;
      const s=css(e),own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.data.trim()).join(' ').trim();
      let at='';for(let a=e;a!==document.body;a=a.parentElement)at='>'+a.localName+[...a.parentElement.children].filter(x=>x.localName===a.localName).indexOf(a)+at;
      // Still moving: no fair comparison, but it is not missing either.
      if(e.getAnimations().some(a=>a.playState==='running')){out[at]=null;continue}
      out[at]=[(e.id?'#'+e.id:own||e.localName+(e.classList[0]?'.'+e.classList[0]:'')).slice(0,28),
        [r.left+scrollX,r.top+scrollY].map(Math.round).join(),[r.width,r.height].map(Math.round).join(),own&&s.color,s.backgroundColor+s.backgroundImage.replaceAll(location.origin,''),
        ['Top','Right','Bottom','Left'].map(k=>parseFloat(s['border'+k+'Width'])?s['border'+k]:'').join()+s.borderRadius+s.boxShadow+(s.outlineStyle==='none'?'':s.outline),own&&s.fontFamily+s.fontSize+s.fontWeight,s.opacity+s.filter+s.transform,own];
    }
    return out;
  }
  // Above the keyboard: the field itself and the button its form is sent with, each brought into view the way a browser does it.
  function above(e){
    const send=(e.form||e.closest('dialog,[role=dialog],form'))?.querySelector('[type=submit],button:not([type=button])');
    return [e,send].filter(x=>x && shown(x)).flatMap(x=>{
      x.scrollIntoView({block:'nearest',behavior:'instant'});
      return hits(x).length?[]:[{place:label(x),box:box(rect(x))}];
    });
  }
  // A link to another page of this site, from as far down as there is one.
  function wayIn(){
    const links=all('a[href]').filter(a=>{
      if(typeof a.href!=='string' || a.target==='_blank' || a.hasAttribute('download') || !shown(a))return false;
      const u=new URL(a.href);
      return u.origin===location.origin && /^https?:$/.test(u.protocol) && (u.pathname+u.search!==location.pathname+location.search || /^#[!/]/.test(u.hash) && u.hash!==location.hash) &&
        !/logout|sign.?out|delete|remove|đăng xuất|xóa|xoá/i.test(a.href+a.innerText);
    }).sort((a,b)=>rect(b).top-rect(a).top);
    for(const a of links.slice(0,6))for(const block of ['center','start']){
      a.scrollIntoView({block,behavior:'instant'});
      const point=hits(a)[0];
      if(point)return {name:label(a),point};
    }
  }
  const scenes=[],context=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(kind,...more){
    const gl=context.call(this,kind,...more);
    if(gl && /webgl/.test(kind) && !scenes.some(s=>s.gl===gl))scenes.push({gl,e:this});
    return gl;
  };
  const current=()=>scenes.find(s=>{
    if(!s.e.isConnected || !shown(s.e))return false;
    if(!hits(s.e).length)s.e.scrollIntoView({block:'center',behavior:'instant'});
    return hits(s.e).length;
  });
  function scene(){
    const s=current();
    if(!s)return null;
    const r=rect(s.e);
    return {name:label(s.e),box:box(r),lost:s.gl.isContextLost(),stretch:+((s.e.width/s.e.height)/(r.width/r.height)).toFixed(3)};
  }
  async function colours(png){
    const pic=await createImageBitmap(new Blob([Uint8Array.from(atob(png),c=>c.charCodeAt(0))])),c=new OffscreenCanvas(80,60).getContext('2d');
    c.drawImage(pic,0,0,80,60);
    const d=c.getImageData(0,0,80,60).data,seen=new Set();
    for(let i=0;i<d.length;i+=4)seen.add((d[i]>>4)*256+(d[i+1]>>4)*16+(d[i+2]>>4));
    return seen.size;
  }
  let cutoff;
  function breakOff(again){
    const s=current(),state=v=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}))};
    if(again){state('visible');delete document.visibilityState;dispatchEvent(new Event('focus'));cutoff?.restoreContext();return}
    s.e.dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:1}));
    dispatchEvent(new Event('blur'));state('hidden');
    cutoff=s.gl.getExtension('WEBGL_lose_context');cutoff?.loseContext();
  }
  window.__tryout={above,wayIn,scene,colours,breakOff,looks,fields,focusInfo,focusState,newDark,ink,fonts,controls,wheel,inspect,expect,motion,reveal,value,calm,
    motionSetting:()=>media('(prefers-reduced-motion: reduce)').matches?'reduce':'no-preference',
    setClean(selectors){clean=selectors},
    start(sel){active=true;frames=[];watch=sel?.length?new Map(sel.map(s=>[s,new Set()])):null},
    stop(){active=false;return frames.slice(1).map((t,i)=>t-frames[i])},
    delay(){return Math.max(0,...document.getAnimations().map(a=>{const t=a.effect?.getComputedTiming();return t && isFinite(t.endTime) && a.playState==='running'?t.endTime-a.currentTime:0}))}};
};

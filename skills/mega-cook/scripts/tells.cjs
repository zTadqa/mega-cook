'use strict';
// Self-contained for page.evaluate. Report repeated structure before isolated styling.
module.exports=function tells(){
  const W=innerWidth,H=innerHeight,px=parseFloat,style=e=>getComputedStyle(e),boxes=new Map();
  const box=e=>boxes.get(e)||boxes.set(e,e.getBoundingClientRect()).get(e);
  const text=e=>(e?.innerText||'').trim().replace(/\s+/g,' '),font=e=>px(style(e).fontSize);
  const blocks=[...document.querySelectorAll('body,body *')].filter(e=>{
    const r=box(e);return r.width && r.height && r.right>0 && r.left<W && r.bottom>0 && e.checkVisibility({visibilityProperty:true});
  });
  const seen=new Set(blocks.filter(e=>e.checkVisibility({opacityProperty:true}))),all=[...seen],pick=q=>all.filter(e=>e.matches(q));
  const area=e=>{const r=box(e);return Math.max(0,Math.min(W,r.right)-Math.max(0,r.left))*Math.max(0,Math.min(H,r.bottom)-Math.max(0,r.top))/(W*H)};
  const own=e=>[...e.childNodes].some(n=>n.nodeType===3 && n.data.trim()),words=all.filter(e=>e instanceof HTMLElement && own(e));
  const headings=pick('h1,h2,h3,h4,h5,h6,[role=heading]').filter(text),title=headings.find(e=>e.matches('h1,[aria-level="1"]'));
  const inkBox=e=>{const range=document.createRange();range.selectNodeContents(e);return range.getBoundingClientRect()};
  const lines=words.filter(e=>text(e).length<=72 && !e.closest('table,form,pre,code') && !/\n/.test(e.innerText.trim()));
  const findings=[],strong=['split','crowd','stock','rhythm','cards','eyebrow','fade-up','echo','pair','glow','cream','accent word','backdrop'];
  const rank=f=>strong.includes(f.kind)?strong.indexOf(f.kind):strong.length;
  const ranked=()=>findings.sort((a,b)=>rank(a)-rank(b)||b.count-a.count);
  function add(kind,items,min,label,example=text(items[0])){
    if(items.length<min)return;
    const count=items.length,prefix=count+' '+label.replace('(s)',count===1?'':'s');
    const sample=(example.replace(/["\\\s]+/g,' ').trim()||items[0].localName).slice(0,Math.min(26,106-prefix.length)).replace(/[\uD800-\uDBFF]$/,'');
    findings.push({kind,count,sentence:prefix+' "'+sample+'".'});
  }
  // Only uninterrupted sibling runs count. Equal boxes scattered across the page do not.
  function runs(elements,key,min){
    const groups=[];let prev,last;
    for(const e of elements){
      const k=key(e);
      if(!k)continue;
      if(prev!==e.previousElementSibling || last!==k)groups.push([]);
      groups.at(-1).push(e);prev=e;last=k;
    }
    return groups.filter(g=>g.length>=min).flat();
  }
  const sections=pick('section'),parts=e=>[...e.children].filter(x=>seen.has(x));
  add('rhythm',runs(sections,e=>{
    const h=e.querySelector('h1,h2,h3,[role=heading]'),r=box(e);
    return seen.has(h) && [r.width,style(e).padding,Math.round(box(h).x-r.x),Math.round(box(h).y-r.y),style(h).textAlign,parts(e).map(x=>x.tagName)].join();
  },4),4,'sections repeat the layout of');
  const brows=[],numbers=new Map(),echo=new Map();
  for(const h of headings){
    const p=h.previousElementSibling,t=text(h),l=seen.has(p)?text(p):'',r=box(h);
    if(l && l.length<=60 && /\p{L}/u.test(l) && l===l.toUpperCase() && font(p)<=14 && font(p)<font(h) && px(style(p).letterSpacing)>=.06*font(p)
      && box(p).bottom<=r.y+2 && r.y-box(p).bottom<=48 && box(p).right>r.x && box(p).x<r.right)brows.push(p);
    const beside=l && r.top-box(p).bottom<48 && box(p).top-r.bottom<48 && r.left-box(p).right<64 && box(p).left-r.right<64;
    const n=(beside && l.match(/^\d{2}$/)?.[0])||t.match(/^(\d{2})(?=\D)/)?.[1];
    if(n && !h.closest('ol,nav,table,[role=list]') && !/\b(chapter|step)\b|chương|bước|phần |bài /i.test(t))numbers.set(+n,n+' '+t.replace(/^\d{2}\s*/,''));
    const section=h.closest('section,article,main');
    if(section)echo.set(t,(echo.get(t)||new Map()).set(section,h));
  }
  add('eyebrow',brows,3,'small spaced caps above headings like');
  const repeated=[...echo.values()].sort((a,b)=>b.size-a.size)[0];
  if(repeated)add('echo',[...repeated.values()],3,'sections repeat');
  const controls=new Set(pick('a,button,[role=button]')),round=e=>Math.min(...['TopLeft','TopRight','BottomLeft','BottomRight'].map(k=>{
    const v=style(e)['border'+k+'Radius'];return v.endsWith('%')?px(v)*box(e).height/100:px(v);
  }));
  const border=s=>px(s.borderTopWidth)>0 && !s.borderTopColor.endsWith(', 0)') && s.borderTop;
  add('cards',runs(all.filter(e=>box(e).width>=80 && box(e).height>=48 && round(e)>6 && !controls.has(e)),e=>{
    const s=style(e),edge=border(s)||(s.boxShadow!=='none' && s.boxShadow);
    return edge && [Math.round(box(e).width),Math.round(box(e).height),round(e),edge].join();
  },3),6,'matching rounded cards like');

  // Completed animations can vanish from getAnimations. Reduced motion can also erase their computed names.
  function matrix(f){
    try{
      const m=new DOMMatrix(f.transform==='none'?'':f.transform);
      return f.translate && f.translate!=='none'?m.translate(...f.translate.split(' ').map(px)):m;
    }catch{return null}
  }
  const shift=f=>matrix(f)?.m42;
  const starts=f=>f.opacity==='0' && shift(f)>=8 && shift(f)<=100;
  const ends=f=>+f.opacity===1 && matrix(f)?.isIdentity;
  const rise=frames=>frames.length>1 && starts(frames[0]) && ends(frames.at(-1));
  const moving=new Set(),names=new Set(),implicit=new Set(),rules=[];
  for(const a of document.getAnimations())if(a.effect?.getKeyframes && rise(a.effect.getKeyframes()))moving.add(a.effect.target);
  function read(sheet){
    let list;try{list=sheet.cssRules}catch{return}
    for(const r of list){
      if(r instanceof CSSKeyframesRule){
        const frames=[...r.cssRules];
        if(frames[0]?.keyText!=='0%' || !starts(frames[0].style))continue;
        if(frames.at(-1).keyText!=='100%')implicit.add(r.name);
        else if(ends(frames.at(-1).style))names.add(r.name);
      }else if(r.selectorText && (r.style.animationName || starts(r.style)))rules.push(r);
      else if(r.cssRules && (!r.media || matchMedia(r.conditionText.replace(/\(prefers-reduced-motion:\s*no-preference\)/g,'(min-width:0px)')).matches))read(r);
    }
  }
  for(const sheet of [...document.styleSheets,...document.adoptedStyleSheets])if(!sheet.disabled)read(sheet);
  const named=(s,e)=>s.animationName.split(', ').some(n=>names.has(n)||implicit.has(n) && ends(style(e)));
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  for(const r of rules)if(reduced && r.style.animationName || starts(r.style)){
    for(const e of document.querySelectorAll(r.selectorText)){
      const s=style(e),transition=px(r.style.transitionDuration||s.transitionDuration)>0 && /all|transform|translate/.test(r.style.transitionProperty||s.transitionProperty);
      if(named(r.style,e) || transition && starts(r.style) && ends(s))moving.add(e);
    }
  }
  add('fade-up',blocks.filter(e=>style(e).display!=='inline' && (moving.has(e)||named(style(e),e))),4,'blocks fade up like');
  const series=[...numbers.keys()].filter(n=>numbers.has(n-1)||numbers.has(n+1));
  add('numbers',series,3,'numbered headings, keep only if the order matters, e.g.',numbers.get(series[0]));
  add('dots',lines.filter(e=>/\p{L}.*(?:·| \/ ).+|.+(?:·| \/ ).*\p{L}/u.test(text(e)) && inkBox(e).height<font(e)*1.8),3,'short lines use separators like');
  const colors=v=>[...v.matchAll(/rgba?\(([^)]+)\)/g)].map(m=>m[1].split(',').map(Number)),alpha=s=>colors(s.backgroundColor)[0]?.[3]??1;
  add('glass',all.filter(e=>box(e).width>=80 && box(e).height>=48 && /blur\([1-9]/.test(style(e).backdropFilter) && alpha(style(e))>0 && alpha(style(e))<1),3,'frosted panels like');
  add('arrows',[...controls].filter(e=>/\p{L}.*[→↗]$/u.test(text(e))),3,'controls end in arrows like');
  add('pills',[...controls].filter(e=>text(e) && box(e).width>=1.8*box(e).height && round(e)>=box(e).height/2 && (border(style(e))||alpha(style(e))>0)),3,'pill buttons like');
  add('emoji',lines.filter(e=>/^(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*$/u.test(text(e))),1,'standalone emoji icon(s) like');
  add('scroll hint',lines.filter(e=>/^(cuộn xuống|scroll(?: down)?|kéo xuống)[ ↓⌄]*$/i.test(text(e)) ||
    /^[↓⇣⬇⌄]\uFE0F?$/.test(text(e)) && box(e).y>.78*H && area(e) && e.getAnimations().some(a=>a.effect.getKeyframes().some(f=>Math.abs(shift(f))>1))),1,'scroll prompt(s) like');
  add('counter',lines.filter(e=>{
    const m=text(e).match(/^(\d{2})\s*\/\s*(\d{2})$/),p=e.parentElement;
    const near=[e.previousElementSibling,e.nextElementSibling].filter(x=>seen.has(x));
    return m && +m[1]>0 && +m[1]<=+m[2] && (e.closest('li,[role=slider]') || near.some(x=>x.matches('ol,ul,[role=list],[role=slider]')) ||
      parts(p).length<=5 && parts(p).filter(x=>controls.has(x)).length>=2);
  }),1,'slider or list counter(s) like');

  const first=all.filter(area),hero=title && area(title),onTitle=e=>title?.contains(e),image=e=>e.matches('canvas,svg,img,video,picture')||style(e).backgroundImage.includes('url(');
  const hue=([r,g,b,a=1])=>{
    const m=Math.max(r,g,b),d=m-Math.min(r,g,b);
    return a<.08 || m<100 || d/m<.4 ? NaN : ((m===r?(g-b)/d:m===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
  };
  const gradients=all.filter(e=>style(e).backgroundImage.includes('gradient('));
  add('purple',gradients.filter(e=>{
    const hues=colors(style(e).backgroundImage).map(hue);
    return (onTitle(e)||area(e)>=.25) && hues.some(h=>h>=250 && h<=290) && hues.some(h=>h>=195 && h<245 || h>=305 && h<=350);
  }),1,'violet gradient(s) near',text(title)||'large panel');
  add('gradient text',gradients.filter(e=>onTitle(e) && style(e).backgroundClip==='text' && style(e).webkitTextFillColor.endsWith(', 0)')),1,'gradient title fill(s) like');
  const bg=e=>colors(style(e).backgroundColor)[0]||[],base=alpha(style(document.body))?document.body:document.documentElement;
  const [r,g,b]=bg(base),warm=c=>hue(c)>=5 && hue(c)<=51;
  if(title && r>210 && r>=g && g>b && r-b>=10 && b>=165 && /\b(serif|georgia|times|garamond)\b/i.test(style(title).fontFamily.replaceAll('sans-serif','')))
    add('cream',words.filter(e=>[...colors(style(e).color),bg(e)].some(warm)),1,'warm accent(s) on cream with a serif title, e.g.');
  const dark=e=>alpha(style(e))>.85 && bg(e).length>=3 && Math.max(...bg(e).slice(0,3))<=48;
  if(dark(base)||first.some(e=>area(e)>.7 && dark(e))){
    const glows=first.flatMap(e=>{
      const s=style(e),shadow=v=>px(v.match(/-?[\d.]+px/g)?.[2])>0?v:'';
      const v=[s.backgroundImage.includes('radial-gradient')?s.backgroundImage:'',shadow(s.boxShadow),shadow(s.textShadow),/blur\([1-9]/.test(s.filter)?s.backgroundColor:''];
      return colors(v.join(' ')).filter(c=>Number.isFinite(hue(c)));
    });
    if(glows.length && glows.every(c=>Math.abs(hue(c)-hue(glows[0]))<24))add('glow',[base],1,'glow color on near-black,','rgb('+glows[0].slice(0,3).join(',')+')');
  }
  if(!title)return ranked();
  // Ready-made letters are what every other page has. A name drawn as paths or in its own font file passes.
  const faces=[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family.replace(/["']/g,'')),own1=words.find(onTitle);
  if(own1 && !first.some(e=>e.matches('table,[role=grid]')) && box(own1).height>font(own1)*.7 && !faces.includes(style(own1).fontFamily.split(',')[0].replace(/["']/g,'').trim()))add('stock',[title],1,'name in a ready-made typeface, draw it or ship a face of its own:');
  const ink=words.filter(onTitle),tone=e=>style(e).color+style(e).fontStyle;
  if(new Set(ink.map(tone)).size>1)add('accent word',ink.filter(e=>tone(e)!==tone(title)),1,'title accent(s) like');
  if(!hero)return ranked();
  // What every model lays out first: words on one side, a picture on the other, a handful of small things around them.
  const T=box(title),between=(a,b,c,d)=>Math.min(b,d)-Math.max(a,c);
  if(!first.some(e=>e.matches('table,form,input,textarea,select,[role=grid]'))){
    if(first.some(e=>image(e) && !e.contains(title) && !onTitle(e) && area(e)>.08 && area(e)<.7 && between(box(e).x,box(e).right,T.x,T.right)<T.width*.15 && between(box(e).y,box(e).bottom,T.y,T.bottom)>T.height*.4))
      add('split',[title],1,'title with its picture standing beside it:',text(title)||title.getAttribute('aria-label')||document.title);
    add('crowd',first.filter(e=>own(e) && !onTitle(e) && font(e)<Math.max(24,T.height/4) && !e.parentElement.closest('a,button')),6,'small things around the title of the first screen, like');
  }
  const panel=first.find(e=>area(e)>=.9 && (image(e)||gradients.includes(e)) && !e.matches('canvas,svg,video') && style(e).backgroundClip!=='text' &&
    (e.contains(title) || style(e).pointerEvents==='none'||+style(e).zIndex<0) && !e.closest('a,button,[tabindex],[role=button]') && !e.onclick && style(e).cursor!=='pointer');
  if(panel && !first.some(e=>e.matches('canvas,video,svg') && area(e)>=1/3))add('backdrop',[panel],1,'full-screen backdrop behind',text(title));
  const main=first.filter(e=>!e.closest('nav,footer,[role=navigation]')),buttons=main.filter(e=>controls.has(e)),paras=main.filter(e=>e.matches('p'));
  const center=e=>Math.abs(inkBox(e).x+inkBox(e).right-W)<W*.08;
  const app=main.some(e=>e.matches('table,form,input,textarea,select,[role=grid]')),art=main.filter(image);
  const [a,c]=buttons.map(box);
  if(!app && center(title) && paras.length===1 && center(paras[0]) && buttons.length===2 && Math.abs(a.y-c.y)<10 && a.right<=c.x && Math.abs(a.x+c.right-W)<.1*W
    && box(paras[0]).top>=box(title).bottom-2 && a.y>=box(paras[0]).bottom-2 && !art.some(e=>area(e)>.05)
    && !main.some(e=>own(e) && font(e)>14 && !onTitle(e) && !e.closest('p,a,button,[role=button]')))
    add('pair',[title],1,'centred title, paragraph and button pair for');
  const largest=main.reduce((n,e)=>own(e)?Math.max(n,font(e)):n,0);
  if(W>=1000 && !app && paras.length && largest<5*font(paras[0]) && !art.some(e=>area(e)>=1/3))add('tame',[title],1,'quiet first screen, small type and no large image for');
  return ranked();
};

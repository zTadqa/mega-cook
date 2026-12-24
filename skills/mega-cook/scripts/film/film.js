(()=>{
  const doc=document, reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const scenes=[...doc.querySelectorAll('.scene')].map(el=>({el,stage:el.querySelector('.stage'),canvas:el.querySelector('canvas')}));
  let draw={}, motion=!reduce.matches, chosen=false, frame=0, dirty=true;
  doc.documentElement.classList.add('film');
  function wake() {
    if (!frame && !doc.hidden) frame=requestAnimationFrame(paint);
  }
  function refresh() { dirty=true; wake() }
  function paint(ms) {
    frame=0;
    if (doc.hidden) return;
    const force=dirty, ratio=Math.min(devicePixelRatio,2);
    dirty=false;
    for (const s of scenes) {
      const {el,stage,canvas}=s, r=el.getBoundingClientRect();
      if (r.bottom<=0 || r.top>=innerHeight || r.right<=0 || r.left>=innerWidth) { s.p=null; continue }
      const w=stage.clientWidth, h=stage.clientHeight;
      let p=Math.max(0,Math.min(1,-r.top/Math.max(1,r.height-h)));
      if (!motion) p=Math.round(p*2)/2;
      if (!force && !s.again && p===s.p) continue;
      s.p=p;
      el.style.setProperty('--p',p);
      const g=canvas?.getContext('2d');
      if (g) {
        const x=Math.round(w*ratio), y=Math.round(h*ratio);
        if (canvas.width!==x || canvas.height!==y) { canvas.width=x; canvas.height=y }
        g.setTransform(ratio,0,0,ratio,0,0);
      }
      const fn=Object.hasOwn(draw,el.id) && draw[el.id];
      s.again=!!fn && fn(p,{g,w,h,t:motion?ms/1000:0,el})===true && motion;
      if (s.again) wake();
    }
  }
  function sync() {
    for (const e of doc.querySelectorAll('[data-motion]')) {
      e.setAttribute('aria-pressed',motion);
      if (!e.matches('button')) { e.setAttribute('role','button'); e.tabIndex=0 }
    }
    refresh();
  }
  doc.addEventListener('click',e=>{
    if (!e.target.closest('[data-motion]')) return;
    e.preventDefault(); chosen=true; motion=!motion; sync();
  });
  doc.addEventListener('keydown',e=>{
    if (e.target.matches('[data-motion]:not(button)') && [' ','Enter'].includes(e.key)) { e.preventDefault(); e.target.click() }
  });
  doc.addEventListener('focusin',e=>{
    const stage=e.target.closest('.stage'), r=stage?.getBoundingClientRect();
    if (r && (r.top<0 || r.bottom>innerHeight)) stage.closest('.scene').scrollIntoView({behavior:'instant'});
  });
  reduce.addEventListener('change',()=>{ if (!chosen) { motion=!reduce.matches; sync() } });
  doc.addEventListener('visibilitychange',()=>{
    if (doc.hidden) { cancelAnimationFrame(frame); frame=0 } else refresh();
  });
  addEventListener('scroll',wake,{passive:true});
  addEventListener('resize',refresh);
  doc.fonts.ready.then(refresh);
  window.film=functions=>{ draw=functions; sync() };
  sync();
})();

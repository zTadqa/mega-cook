'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const t=require('../scripts/tryout.cjs'),edge=require('../scripts/edge.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mega-steps-')),page=path.join(dir,'form.html');
const size='420x900',step=(id,actions,sel='#mail')=>({id,because:id,size,do:actions,expect:['clean '+sel]});
fs.writeFileSync(page,`<!doctype html><meta charset=utf-8><style>
input{outline:none;border:2px solid silver}#mail:focus{border-color:#111}
#mail{opacity:.38}#mail.busy{background:#248}</style>
<input id=mail><button id=open onclick="mail.focus()">Open</button><input id=other onclick="extra.hidden=false"><div class=cut id=extra hidden>Unrelated transient</div><button id=late hidden>Wait</button><script>setTimeout(()=>late.hidden=false,650)</script>
<label><input id=mirror placeholder="Name" oninput="this.nextElementSibling.textContent=this.value"><output></output></label>
<style>#mirror:not(:placeholder-shown){opacity:0}output{margin-left:-170px;pointer-events:none}</style>
<style>.cut{height:16px;line-height:30px;overflow:hidden;margin:14px 0}</style>
${[1,2,3,4,5].map(i=>'<div class=cut'+(i===3||i===4?'':' id=c'+i)+'>A cut line</div>').join('')}<p id=events hidden>Đã gõ</p>
<div id=opening>Enter</div><style>#opening{position:absolute;top:500px;animation:enter .5s both}@keyframes enter{from{transform:translateX(100px)}}</style>
<script>
let erased=false;
mail.oninput=e=>{if(e.inputType==='deleteContentBackward')erased=true};
mail.addEventListener('compositionstart',()=>mail.className='busy');
mail.addEventListener('compositionend',()=>{mail.className='';if(erased&&mail.value==='ăế ngăn')events.hidden=false});
matchMedia('(prefers-reduced-motion: reduce)');
</script>`);
assert.deepEqual(t.openingKinds({moves:false,samples:0,finite:[],outside:[]}),[]);
assert.deepEqual(t.openingKinds({moves:false,samples:1,finite:[],outside:[]}),['still']);
const steps=[step('both',['click #mail','type ăế ','compose ngăn']),step('other',['click #other'],'#other'),
  step('again',[['compose','#mail','ngăn']]),step('focus',['click #mail']),step('absent',[],'#gone'),step('last',[],'#c5'),step('mirror',['click #mirror','type An'],'#mirror'),step('entry',['click #late'],'#late')];
steps[0].expect.push('visible #events');
steps.push({id:'opening',because:'Opening must move',size,do:['wait 650'],expect:['moves #opening']});
steps.push(step('tab',['click #other','key Shift+Tab','key Shift+Tab']),step('sent',['click #open']),step('plain',['click #mail','key Tab','key Tab'],'#other'));
// A control further down the page: a person scrolls to it. What cannot be reached must say why, in the one line an agent reads.
const far=path.join(dir,'far.html');
fs.writeFileSync(far,`<!doctype html><meta charset=utf-8><button id=lock onclick="document.documentElement.style.overflow='hidden'">Khóa</button><button id=gone hidden>Ẩn</button>
<div style="height:2400px"></div><button id=far onclick="done.hidden=false">Mua</button><p id=done hidden>Xong</p>
<div style="position:relative;width:200px"><button id=under>Gửi</button><div style="position:absolute;inset:0;background:#fff"></div></div><div style="height:900px"></div>`);
const go=(id,sel,first=[])=>({id,because:id,size,do:[...first,'click '+sel],expect:['visible #lock']});
const reach=[{id:'down',because:'down',size,do:['click #far'],expect:['visible #done']},go('covered','#under'),go('locked','#far',['click #lock']),go('missing','#none'),go('hidden','#gone')];
edge(t.playwright().chromium,async browser=>{
  const down=await t.run(browser,t.source(far),dir,['800x600'],reach,null,0,true),said=t.brief(down).broken.map(x=>x.sentence);
  assert.deepEqual(down.runs[0].steps[0].failed,[],'Scroll to the control like a person');
  assert.equal(said.length,4,said.join('\n'));
  for(const [i,why] of ['bị lớp khác che','nằm ngoài màn hình','không có trên trang','đang ẩn'].entries())assert.match(said[i],RegExp('không bấm được, '+why));
  const r=await t.run(browser,t.source(page),dir,['800x600'],steps,null,6,true);
  const failed=r.runs[0].steps.map(s=>s.failed);
  console.log(JSON.stringify(failed));
  assert.deepEqual(failed[0].map(x=>x.op),['clean']);
  for(const k of ['focus','faded','block'])assert.ok(failed[0][0].reasons.includes(k),k);
  assert.deepEqual(failed[1],[]);
  assert.ok(failed[2][0].reasons.includes('block'));
  assert.deepEqual(failed[3][0].reasons,['focus']);
  assert.equal(failed[4][0].op,'clean');
  assert.deepEqual(failed[5][0].reasons,['cut']);
  assert.deepEqual(failed[6],[],'Visible ink on a transparent input');
  assert.deepEqual(failed[7],[],'Wait for an opening to reveal the target');
  assert.deepEqual(failed[8],[],'Observe the opening before it settles');
  assert.deepEqual(failed[9][0]?.reasons,['focus'],'Keyboard focus shows the same dark frame');
  assert.deepEqual(failed[10][0]?.reasons,['focus'],'A button that sends the focus to a field');
  assert.deepEqual(failed[11],[],'Keyboard focus without a dark frame stays quiet');
  const cut=r.look.find(x=>x.kind==='cut');
  assert.deepEqual(cut.places,['#c1','#c2','A cut line']);
  assert.equal(cut.more,2);
  assert.deepEqual(r.runs.map(x=>x.size),[size]);
  assert.equal(t.brief({...r,skipped:Array(10).fill('skip')}).skipped.length,8);
  assert.equal(r.look.filter(x=>x.kind==='reduced').length,Number(r.runs[0].motion==='reduce'));
  assert.equal(t.brief(r).quick,true);
  assert.deepEqual(r.runs[0].actions,[]);
  assert.deepEqual(r.runs[0].fields,[]);
  assert.deepEqual(r.runs[0].timing,{});
}).then(()=>fs.rmSync(dir,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1});

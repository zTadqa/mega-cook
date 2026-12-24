'use strict';
// The full report is authoritative. Indexes below are zero-based references into findings.
module.exports=function summarize(report,most=10){
  const groups=new Map();
  report.findings.forEach((f,i)=>{
    const d=f.detail||{};
    const key=JSON.stringify([f.type,d.reason,d.role,d.source,d.need]);
    let g=groups.get(key);
    if(!g){
      g={type:f.type,reason:d.reason,role:d.role,source:d.source,need:d.need,n:0,first:i,example:f.at||f.selector};
      groups.set(key,g);
    }
    g.n++;
    if(Number.isFinite(d.ratio)&&(g.min===undefined||d.ratio<g.min)){g.min=d.ratio;g.worst=i}
  });
  const sorted=Array.from(groups.values()).sort((a,b)=>Number(a.type==='contrast-unknown')-Number(b.type==='contrast-unknown'));
  return {frame:report.frame,total:report.findings.length,groups:sorted.slice(0,most),
    omittedGroups:Math.max(0,sorted.length-most),reviewFull:!!report.findings.length};
};

// Wishes for every project. A note is our reading, never put it in their mouth.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),keep=require('./keep.cjs');
const dir=path.join(os.homedir(),'.mega-cook'),file=path.join(dir,'taste.jsonl'),off=path.join(dir,'taste.off');
const line=r=>`- ${r.note?r.words:JSON.stringify(r.words)} (${r.date})${r.means?': '+r.means:''}${r.own?' (only their own pages)':''}${r.note?' (not their words)':''}`;
// Their words stay as they are, but nobody's phone number or address goes into a file that OneDrive carries around.
const hide=s=>s?.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,'[ẩn]').replace(/(?<!\d)(?<!\d\.)(?!\d\d?[.-]\d\d?[.-]\d{4})\(?(?:\+84(?:[ ().-]{0,2}0)?|84(?= ?[35789])|0(?=[235789]))\)?(?:[ ().-]{0,2}2(?:[ ().-]{0,2}\d){7,9}|[ ().-]{0,2}[35789](?:[ ().-]{0,2}\d){7,8})(?!\d|\.\d{3})/g,'[ẩn]');
function read(){
  if(!fs.existsSync(file))return [];
  const rows=fs.readFileSync(file,'utf8').split(/\r?\n/).filter(Boolean).map(l=>JSON.parse(l));
  if(rows.some(r=>!r?.id || !r.date || typeof r.words!=='string'))throw Error();
  return rows;
}
function wishes(own=false){
  if(fs.existsSync(off))return '';
  try{
    const rows=read().filter(r=>!own || r.own).reverse().sort((a,b)=>b.date.localeCompare(a.date));
    return rows.slice(0,5).map(line).concat(rows.length>5?[`${rows.length-5} more: node S/scripts/taste.cjs list`]:[]).join('\n');
  }catch{return 'Could not read the wishes in taste.jsonl.'}
}
const usage='node taste.cjs add "their exact words" [--means "our reading"] [--own] [--note] [--date YYYY-MM-DD] | list | forget ID | pause | resume\nOne look they keep or drop, for this project only: python shelf.py add FOLDER/.mega --id NAME --img PICTURE --verdict liked|rejected --note "their exact words"';
function refuse(s){console.error(s);process.exitCode=2}
function main([cmd,words,...args]){
  if(cmd==='resume'){if(fs.existsSync(off))keep.drop(off);return console.log('Wishes resumed.')}
  if(fs.existsSync(off))return (cmd==='add'?refuse:console.log)('Wishes paused.');
  if(cmd==='pause'){keep.save(off,'');return console.log('Wishes paused. What they said about the looks of one project stays with that project.')}
  if(!['add','list','forget'].includes(cmd))return refuse(usage);
  words=hide(words);
  const rows=read();
  if(cmd==='list')return rows.forEach(r=>console.log(r.id,line(r)));
  if(cmd==='forget'){
    const i=rows.findIndex(r=>r.id===words);
    if(i<0)return refuse('No wish with that id.');
    rows.splice(i,1);
  }else{
    if(!words?.trim() || /[\r\n]/.test(words) || [...words].length>200)return refuse('Use one line of 1 to 200 characters.');
    if(rows.some(r=>r.words===words))return refuse('Already kept.');
    const now=new Date(),date=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    const row={id:require('node:crypto').randomBytes(4).toString('hex'),words,date};
    while(args.length){
      const flag=args.shift();
      if(flag==='--own' || flag==='--note')row[flag.slice(2)]=true;
      else if((flag==='--date' || flag==='--means') && args[0]?.trim() && !/^(--|.*[\r\n])/.test(args[0]))row[flag.slice(2)]=args.shift();
      else return refuse(usage);
    }
    if(!/^\d{4}-\d\d-\d\d$/.test(row.date) || !Number.isFinite(Date.parse(row.date)) || !new Date(row.date).toISOString().startsWith(row.date))return refuse(usage);
    rows.push(row);
  }
  keep.save(file,rows.map(r=>JSON.stringify(r)+'\n').join(''));
  console.log(cmd==='forget'?'Forgotten.':'Kept: '+rows.at(-1).id);
}
module.exports={wishes,hide};
if(require.main===module)try{main(process.argv.slice(2))}catch{refuse('Could not read or write the wishes in ~/.mega-cook.')}

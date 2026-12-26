// node look.cjs FOLDER [work design ...] : the project and the references you name, in one call. Small projects whole, big ones as a map.
// node look.cjs FOLDER --find "regex"    : every hit in the code (of numbered versions only the newest) and in all notes, then every line where the notes record a decision.
// Node, not Python: Codex runs commands as a sandbox user that has no python on its PATH.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const TEXT = new Set('.html .htm .css .scss .js .mjs .cjs .ts .tsx .jsx .vue .svelte .astro .py .md .txt'.split(' '));
const HEAVY = new Set(['node_modules', 'dist', 'build', 'coverage', 'vendor', '__pycache__']);
const SAID = /\buser\b|người dùng|chốt|\block(ed|s)?\b|approved|(?<![\p{L}\p{M}\d_])(?:(?<!tr[iì]nh )duy[eệ]t|gi[uữ]|y nguy[eê]n|khóa|khoá|đồng ý|dong y|ưng|không đổi|khong doi)(?![\p{L}\p{M}\d_])/iu;
const RULE = /unchanged|exactly|must (not|stay|keep)|do not|never|đừng|cấm|y như/i;
const WHOLE = 28000, HITS = 14000, SAYS = 7000, PROSE = 100000; // characters, one tool call shows about 30,000
const keep = require('./keep.cjs'), stops = require('./stops.cjs'), { hide } = require('./taste.cjs');
// The deep way for extra-high effort hands out one step at a time, last in the output, where it gets done.
const ways = require('./ways.cjs'), { LOT } = ways; // every word that steers a new design
if (require.main === module) look(process.argv.slice(2));
else module.exports = Object.assign(folder => look([folder, '--find', '.']), { LOT, filtered });
// A list of people is not printed: from three lines with a phone number or an address on, those lines stay empty.
function filtered(text, f) {
  if (!f.note) return text;
  const lines = text.split('\n'), named = lines.filter(l => hide(l) !== l);
  if (named.length < 3) return text;
  f.hid = named.length;
  return lines.map(l => named.includes(l) ? '' : l).join('\n');
}
// The last 4 MB, a long chat's log is far bigger and only its last turn counts.
function tail(file, most = 4 << 20) {
  const fd = fs.openSync(file, 'r');
  try { const { size } = fs.fstatSync(fd), some = Buffer.alloc(Math.min(size, most)); fs.readSync(fd, some, 0, some.length, size - some.length); return some.toString('latin1'); } finally { fs.closeSync(fd); }
}
// How hard this session thinks. Claude Code says it, Codex only notes it in the running session's own log: that one word is all that is taken.
function effort() {
  const { MEGA_EFFORT, CLAUDE_EFFORT, CODEX_THREAD_ID: id, CODEX_HOME } = process.env, home = CODEX_HOME || path.join(os.homedir(), '.codex'), logs = path.join(home, 'sessions');
  if (MEGA_EFFORT || !id) return MEGA_EFFORT || CLAUDE_EFFORT || '';
  try {
    const log = fs.readdirSync(logs, { recursive: true }).find(f => f.endsWith(id + '.jsonl')), text = log ? tail(path.join(logs, log)) : '', at = text.lastIndexOf('"type":"turn_context"');
    return (at < 0 ? null : /"effort":"(\w+)"/.exec(text.slice(at).split('\n', 1)[0]))?.[1] || /^model_reasoning_effort\s*=\s*"(\w+)"/m.exec(fs.readFileSync(path.join(home, 'config.toml'), 'utf8'))?.[1] || '';
  } catch { return '' }
}
function look([folder, ...names]) {
const action = names[0] === '--find' ? -1 : names.findIndex(n => ['--pitch','--ok','--no','--done'].includes(n));
const args = action < 0 ? [] : names.splice(action);
const alone = names[0] !== '--find' && names.includes('new') && names.at(-1) === '--alone';
if (alone) names.pop();
const over = names.includes('--fresh');
if (over) names = names.filter(n => n !== '--fresh');
const find = names[0] === '--find' && names[1];
const root = folder && keep.place(folder), refs = path.join(__dirname, '../references');
const wanted = find || args.length ? [] : names.map(n => n.replace(/\.md$/, '') + '.md'), known = fs.readdirSync(refs);
if (!root || !fs.statSync(root, { throwIfNoEntry: false })?.isDirectory() || names[0] === '--find' && !find || wanted.some(n => !known.includes(n))) {
  console.error(`node look.cjs FOLDER [${known.map(n => n.slice(0, -3)).join(' ')}]\nnode look.cjs FOLDER --find "regex"`);
  process.exit(2);
}
const texts = [], other = {}, left = [];
if (!args.length) (function walk(dir, mega) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const file = path.join(dir, e.name), rel = path.relative(root, file).replaceAll('\\', '/'), ext = path.extname(e.name).toLowerCase();
    if (e.isDirectory()) {
      if (mega) continue; // pictures, and the old version of the project
      if (HEAVY.has(e.name)) left.push(rel);
      else if (e.name === '.mega' || !e.name.startsWith('.')) walk(file, e.name === '.mega');
    } else if (['tryout.json', 'package.json'].includes(e.name) || (!mega && TEXT.has(ext) && !e.name.includes('.min.'))) {
      const s = fs.statSync(file);
      texts.push({ file, rel, name: e.name, note: ['.md', '.txt'].includes(ext), size: s.size, time: s.mtimeMs, top: rel.includes('/') ? rel.split('/')[0] + '/' : './' });
    } else if (!mega && !e.name.startsWith('.')) other[ext || e.name] = (other[ext || e.name] || 0) + 1;
  }
})(root, false);
const read = f => filtered(fs.readFileSync(f.file, 'utf8').trimEnd(), f);
const show = f => { const text = read(f); console.log(`\n=== ${f.rel}\n${f.hid ? `[${f.hid} dòng có số điện thoại hay mail không in ra, chỉ mở tệp khi việc cần tới]\n${text.replace(/\n{2,}/g, '\n').trim()}` : text}`); };
const kb = n => Math.round(n / 1024), sum = l => l.reduce((n, f) => n + f.size, 0);
const day = files => new Date(Math.max(...files.map(f => f.time))).toISOString().slice(0, 10);
const groupBy = Object.groupBy || ((items, key) => items.reduce((o, f) => { (o[key(f)] ??= []).push(f); return o; }, Object.create(null))); // Node 20
const groups = Object.entries(groupBy(texts, f => f.top)).sort(([a, x], [b, y]) => day(y).localeCompare(day(x)) || b.localeCompare(a, 'en', { numeric: true }));
// demo-v9/ and demo-v10/ are one thing twice, only the newest counts. src/ and server/ are two things.
const older = groups.map(g => g[0]).filter((name, i, all) => /\d/.test(name) && all.slice(0, i).some(n => n.replace(/\d+/g, '#') === name.replace(/\d+/g, '#')));

if (find) {
  const hit = new RegExp(find, 'i'), files = [...groups.flatMap(g => g[1].filter(f => f.note)), ...groups.filter(g => !older.includes(g[0])).flatMap(g => g[1].filter(f => !f.note))];
  if (require.main !== module) return files.map(f => f.rel);
  const list = (from, room, test) => from.forEach(f => {
    const lines = read(f).split('\n').flatMap((l, i) => {
      const at = test(l, f), start = Math.max(0, at - 120);
      return at < 0 ? [] : [`${i + 1}: ${start ? '…' : ''}${l.slice(start, start + 320).trim()}${l.length > start + 320 ? '…' : ''}`];
    }), fits = lines.filter(l => (room -= l.length) > 0);
    if (lines.length) console.log(`=== ${f.rel}\n${fits.join('\n')}${lines.length > fits.length ? `\n${lines.length - fits.length} more lines here, search narrower` : ''}`);
  });
  list(files, HITS, l => l.search(hit));
  console.log('\nDecisions recorded in the notes, besides the hits above:');
  list(files.filter(f => f.note), SAYS, (l, f) => {
    if (hit.test(l)) return -1;
    const at = l.normalize().search(SAID);
    return at >= 0 ? at : /spec|request/i.test(f.name) ? l.search(RULE) : -1;
  });
  if (older.length) console.log(`\nCode of older versions not searched: ${older.slice(0, 8).join(', ')}${older.length > 8 ? ` and ${older.length - 8} more` : ''}. They mean one of them → look FOLDER/NAME`);
  process.exit(0);
}
const lot = () => { const rows = LOT.map(l => l.toSorted(() => Math.random() - .5)); return [0, 1, 2].map(i => `- ${rows[0][i]}; ${rows[1][i]}; ${rows[2][i]}`).join('\n'); };
const bar = path.join(refs, 'bar.jpg').replaceAll('\\', '/');
// In Codex the guides name the Python that Codex brings along, with Pillow in it.
const own = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
const py = process.env.CODEX_THREAD_ID && fs.existsSync(own) ? own.replaceAll('\\', '/') : 'python';
const guide = list => list.filter(n => known.includes(n+'.md')).map(n => `\n=== ${n}.md\n${fs.readFileSync(path.join(refs, n+'.md'), 'utf8').trimEnd().replaceAll('python S/', py + ' S/')}`).join('\n')
  + (list.includes('delegation') && !list.includes('split') ? '\nTwo or more big separate parts → NOW `look FOLDER split`, and split without asking.' : '');
const {job, now} = args.length || wanted.includes('new.md') || wanted.includes('work.md')
  ? stops.page(root,wanted,over,args,{guide,lot,bar,effort,py,alone}) : {};
if (args.length) return console.log(now);
const rest = Object.entries(other).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${n} ${k}`).join(', ');
if (root !== root.normalize()) console.log('The name of this folder holds letters no tool types right: write here through mega.cjs, or with paths relative to it.');
console.log(`${texts.length} text files, ${kb(sum(texts))} KB` + (rest && `. Also ${rest}`) + (left.length ? `. Left out: ${left.slice(0, 6).join(', ')}` : ''));
const notebook = path.join(root, '.mega/shelf.json'), taste = !now && wanted.some(n => /^(new|design)\./.test(n)) && fs.existsSync(notebook) ? JSON.parse(fs.readFileSync(notebook, 'utf8')) : [];
const guides = now ? '' : guide(wanted.map(n => n.slice(0,-3)))
  + (taste.length ? `\n\nWhat they said about earlier looks of this project:\n${taste.slice(-12).map(r => `- ${r.verdict}: ${r.idea || r.id}, "${r.note}"`).join('\n')}
Before building a new look out: ${py} S/scripts/shelf.py compare .mega --img NEW.png --out SHEET.png
Read that sheet cold. If the main shape repeats a rejection (red) or a screen meant to differ, change the structure. Liked motifs may return.` : '')
  + (wanted.includes('motion.md') && !wanted.includes('new.md') ? '\n'+require('./taste.cjs').wishes(true) : '');
// A page begun earlier goes on where it stopped: its ideas, posters, rounds and their yes are paid for.
const notes = path.join(root, '.mega/IDEAS.md');
const begun = job && (job.ok || job.pushed || job.stage || job.posters || fs.existsSync(notes));
const said = begun && fs.existsSync(notes) ? fs.readFileSync(notes, 'utf8') : '', plan = ways.plan(said), ideas = (said.match(/^\d+(?:\.\d+)?%/gm) || []).length;
const deep = job && job.rounds > 1;
const open = !job ? '' : (!begun ? '' : `
=== A PAGE IS OPEN HERE, go on with it. Only for another page, or when they want to start over: look FOLDER new --fresh
- Their yes: ${job.ok ? `"${job.ok}"` : 'none on file yet'}
- Ideas: ${plan.locked ? `locked, stays as it is: ${plan.locked}` : ideas ? `${ideas} in .mega/IDEAS.md, read it first` : 'not on file'}${job.posters && !job.yes?.at(-1)?.posters ? `\n- Posters: ${job.posters.map(p => `${p.name} ${p.file}`).join(', ')}` : ''}
- Rounds done: ${job.pushed || 0} of ${job.rounds || 1}. What is built stands in the files.
`) + (job.yes?.at(-1)?.seen || job.have || begun && (ideas >= 6 || plan.locked) ? stops.building(job,plan,bar) : `
=== NOW, before any code${deep ? ', the deep way for extra-high effort' : ''} (concept already chosen or locked: only \`way:\` and \`locked: WHAT STAYS\` in IDEAS.md, then ${deep ? 'this command again' : 'only 5'})
${stops.draw(lot,true)}
${ways.begin(deep, plan, bar)}`);
const whole = sum(texts) <= WHOLE * 2 && texts.reduce((n, f) => n + read(f).length, 0);
if (whole !== false && whole <= WHOLE) {
  // What tells them how to work is never what gives way: the longest files do.
  let room = WHOLE - guides.length;
  const fits = new Set(texts.toSorted((a, b) => a.size - b.size).filter(f => (room -= read(f).length + f.rel.length + 6) >= 0));
  texts.filter(f => fits.has(f)).forEach(show);
  if (fits.size < texts.length) console.log(`\nNo room left here, read them now: ${texts.filter(f => !fits.has(f)).map(f => f.rel).join(', ')}`);
  console.log(guides);
} else {
  for (const [name, files] of groups.slice(0, 10)) {
    const big = files.toSorted((a, b) => b.size - a.size);
    console.log(`${name}  ${day(files)}  ${kb(sum(files))} KB: ${big.slice(0, 8).map(f => `${f.name} ${kb(f.size)}`).join(', ')}${big.length > 8 ? ` and ${big.length - 8} more` : ''}`);
  }
  groups.flatMap(g => g[1]).filter(f => /^request/i.test(f.name) && f.size < 3000).slice(0, 2).forEach(show);
  console.log(guides);
  console.log(`
Too big to read whole. Search it: node S/scripts/look.cjs FOLDER --find "their words|English code names|names seen above"
It shows every hit in the code and in all notes, then every line where the notes record a decision, so the notes need no reading whole. Then open, in one command, only the parts you will change or judge, and in full an approved SPEC you will build from.`);
  // Only Claude gains from a helper, and Codex started by Claude inherits CLAUDECODE.
  if (process.env.CLAUDECODE && !process.env.CODEX_THREAD_ID) for (const f of texts.filter(f => f.note && f.size > PROSE).slice(0, 3)) console.log(`
${f.rel} is ${kb(f.size)} KB of prose. If the job needs all of it, the user wants a cheap helper to read it, not you. Spawn it now: Agent tool, subagent_type Explore, model haiku, effort medium.
Tell it to read every part, and give it all your questions at once, numbered. Each answer with its line number and the exact words, "not found" rather than a guess. Then read yourself the passages you will build on.`);
}
const writer = keep.held(root), split = require('./parts.cjs').open(root);
if (writer) console.log(`\nANOTHER CHAT WRITES HERE: ${keep.naming(writer)}. Read only until then, or tell the user.`);
if (split) console.log(`\nTHIS JOB IS SPLIT OVER SEVERAL CHATS (${split} not done). Who is where, who was cut off: node S/scripts/parts.cjs FOLDER`);
if (now || open) console.log(now || open);
}

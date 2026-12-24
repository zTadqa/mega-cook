// preview.cjs FOLDER index.html OTHER_FILES : serve a static folder on this machine only, prove that the named
// files come back byte for byte, print the link. Node, because Codex on Windows has no Python.
const crypto = require('crypto'), fs = require('fs'), http = require('http'), path = require('path');
const { spawn } = require('child_process');

const TYPES = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', wasm: 'application/wasm',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  webp: 'image/webp', avif: 'image/avif', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', ico: 'image/x-icon', svg: 'image/svg+xml',
  mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', glb: 'model/gltf-binary', gltf: 'model/gltf+json',
  json: 'application/json; charset=utf-8', bin: 'application/octet-stream', hdr: 'image/vnd.radiance', exr: 'image/x-exr',
  ktx2: 'image/ktx2', basis: 'application/octet-stream', drc: 'application/octet-stream', vtt: 'text/vtt; charset=utf-8',
};
const kind = file => path.extname(file).slice(1).toLowerCase();

// Only web files inside the folder, judged on the real path: no hidden file, link or odd Windows name gets out.
function asset(root, name) {
  if (!name || name.endsWith('/')) name += 'index.html';
  const file = fs.realpathSync.native(path.join(root, name)), rel = path.relative(root, file);
  const privateData = kind(file) === 'json' && (/^(package|tsconfig)/i.test(path.basename(file)) || /secret|credential|service[-_. ]?account|(api|private|access|auth)[-_.]?(key|token)/i.test(rel));
  if (privateData || rel.includes(':') || rel.split(path.sep).some(p => !p || p.startsWith('.')) || !Object.hasOwn(TYPES, kind(file)) || !fs.statSync(file).isFile())
    throw Error('not a web file of this folder: ' + name);
  return file;
}

const digest = stream => new Promise((ok, no) => {
  const h = crypto.createHash('sha256');
  stream.on('data', d => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', no);
});
const idOf = root => crypto.createHash('sha256').update(root).digest('hex');

function serve(root, port) {
  const id = idOf(root);
  http.createServer((q, r) => {
    let file, size;
    try {
      if (!['GET', 'HEAD'].includes(q.method)) throw Error();
      file = asset(root, decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/^\//, ''));
      size = fs.statSync(file).size;
    } catch { r.writeHead(404).end(); return; }
    // Seeking in a video needs byte ranges. no-cache, so a reload always shows the latest edit.
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || ''), part = m && (m[1] || m[2]);
    const from = !part ? 0 : m[1] ? +m[1] : Math.max(0, size - m[2]), to = part && m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    if (part && from > to) { r.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; }
    r.writeHead(part ? 206 : 200, {
      'content-type': TYPES[kind(file)], 'content-length': to - from + 1, 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'x-folder': id,
      ...(part && { 'content-range': `bytes ${from}-${to}/${size}` }),
    });
    if (q.method === 'HEAD' || !size) { r.end(); return; }
    fs.createReadStream(file, { start: from, end: to }).on('error', () => r.destroy()).pipe(r);
  }).on('error', () => process.exit(1)).listen({ host: '127.0.0.1', port, exclusive: true });
}

const url = name => '/' + name.split('/').map(encodeURIComponent).join('/');
const get = (port, name) => new Promise((ok, no) => {
  const q = http.get({ host: '127.0.0.1', port, path: url(name), agent: false, timeout: 2000 }, ok);
  q.on('error', no).on('timeout', () => q.destroy(Error('timeout')));
});

// The same files from another folder do not count: v8 and v9 may share an index.html.
async function matches(port, files, id) {
  try {
    for (const [name, want] of files) {
      const r = await get(port, name);
      if (r.statusCode !== 200 || r.headers['x-folder'] !== id) { r.destroy(); return false; }
      if (await digest(r) !== want) return false;
    }
    return true;
  } catch { return false; }
}

async function preview(folder, names) {
  const root = require('./keep.cjs').place(folder), files = [];
  if (!root) throw Error('No such folder: ' + folder);
  for (const n of names) {
    const name = n.replace(/\\/g, '/').replace(/^\.\//, '');
    files.push([name, await digest(fs.createReadStream(asset(root, name)))]);
  }
  for (let port = 8099; port < 8140; port++) {
    let child = null;
    if (!await matches(port, files, idOf(root))) {
      child = spawn(process.execPath, [__filename, '--serve', String(port), root], { cwd: root, detached: true, stdio: 'ignore', windowsHide: true });
      let good = false;
      for (let i = 0; i < 40 && child.exitCode === null && !(good = await matches(port, files, idOf(root))); i++) await new Promise(ok => setTimeout(ok, 100));
      if (!good) { child.kill(); continue; }
      child.unref();
    }
    console.log(`http://127.0.0.1:${port}${url(files[0][0])}`, child ? child.pid : 'reused');
    return;
  }
  throw Error('no free port between 8099 and 8139');
}

const [first, ...rest] = process.argv.slice(2);
if (first === '--serve') serve(rest[1], +rest[0]);
else if (!rest.length) { console.error('node preview.cjs FOLDER index.html OTHER_FILES'); process.exit(2); }
else preview(first, rest).then(() => process.exit(0), e => { console.error(e.message); process.exit(2); });

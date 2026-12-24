// node tests/preview.test.cjs : the preview link, no browser needed.
const assert = require('assert'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

const box = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'mega-xem-'))), pids = [];
const put = (name, text) => { const f = path.join(box, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const run = (...args) => {
  const r = spawnSync('node', [path.join(__dirname, '../scripts/preview.cjs'), ...args], { encoding: 'utf8', timeout: 30000 });
  const [link, how] = r.stdout.trim().split(' ');
  if (+how) pids.push(+how);
  return { code: r.status, link, how, err: r.stderr };
};
const get = (link, headers = {}) => new Promise((ok, no) => {
  const u = new URL(link);
  http.get({ host: u.hostname, port: u.port, path: link.slice(u.origin.length), headers, agent: false }, r => {
    const got = []; r.on('data', d => got.push(d)).on('end', () => ok({ code: r.statusCode, head: r.headers, body: Buffer.concat(got).toString() }));
  }).on('error', no);
});

(async () => {
  try {
    for (const v of ['bản 8', 'bản 9']) { put(`${v}/index.html`, '<h1>Tiệm Bánh Mây</h1>'); put(`${v}/app.js`, `let v="${v}"`); }
    put('bản 9/ảnh/bìa 1.svg', '<svg/>'); put('bản 9/trang/index.html', 'trang con');
    put('bản 9/.env', 'BÍ MẬT'); put('bản 9/ghi chú.md', 'BÍ MẬT'); put('ngoài.html', 'BÍ MẬT');
    const nine = path.join(box, 'bản 9'), a = run(nine, 'index.html', 'app.js', 'ảnh/bìa 1.svg');
    assert(a.code === 0 && /^http:\/\/127\.0\.0\.1:\d+\/index\.html$/.test(a.link) && +a.how, 'không ra link: ' + JSON.stringify(a));
    const home = a.link.replace('index.html', '');
    for (const [ext, type] of Object.entries({ json:'application/json', bin:'application/octet-stream', hdr:'image/vnd.radiance', exr:'image/x-exr', ktx2:'image/ktx2', basis:'application/octet-stream', drc:'application/octet-stream', vtt:'text/vtt' })) {
      const name = 'data/page.' + ext;
      put('bản 9/' + name, 'abc');
      const asset = await get(home + name);
      assert.strictEqual(asset.code, 200, 'missing asset ' + name);
      assert(asset.head['content-type'].split(';')[0] === type && asset.body === 'abc', name);
    }
    for (const name of ['tokens.json','keyframes.json']) { put('bản 9/data/' + name, '{}'); assert.strictEqual((await get(home + 'data/' + name)).code, 200, 'a page asks for ' + name); }
    for (const name of ['package.json','package-lock.json','tsconfig.app.json','mySecret.json','credentials.json','auth-token.json','apiKey.JSON','.data.json','service-account.json','serviceAccount.JSON','service_account.json','Service.Account.json']) {
      put('bản 9/data/' + name, 'BÍ MẬT');
      assert.strictEqual((await get(home + 'data/' + name)).code, 404, name);
    }
    const page = await get(home), js = await get(home + 'app.js?v=2');
    assert(page.code === 200 && page.body.includes('Mây') && page.head['content-type'].includes('utf-8'), 'trang chính không lên');
    assert(js.body === 'let v="bản 9"' && js.head['content-type'].startsWith('text/javascript') && js.head['cache-control'] === 'no-cache', 'file mã sai');
    assert((await get(home + 'trang/')).body === 'trang con', 'trang con không lên');

    for (const bad of ['.env', 'ghi%20ch%C3%BA.md', '..%2Fngo%C3%A0i.html', '../ngo%C3%A0i.html', 'index.html:x', 'trang', 'khong-co.html', '%E0%A4%A'])
      assert.strictEqual((await get(home + bad)).code, 404, 'lộ hoặc sập ở ' + bad);

    const part = await get(home + 'app.js', { range: 'bytes=4-4' }), tail = await get(home + 'app.js', { range: 'bytes=-1' });
    assert(part.code === 206 && part.body === 'v' && tail.body === '"' && (await get(home + 'app.js', { range: 'bytes=999-' })).code === 416, 'không tua được video');

    put('bản 9/index.html', '<h1>vừa sửa</h1>');
    const again = run(nine, 'index.html', 'app.js');
    assert(again.how === 'reused' && again.link === a.link && (await get(a.link)).body.includes('vừa sửa'), 'sửa xong mà link cũ không ra bản mới');
    put('bản 9/index.html', '<h1>Tiệm Bánh Mây</h1>');
    const eight = run(path.join(box, 'bản 8'), 'index.html');
    assert(+eight.how && eight.link !== a.link && (await get(eight.link.replace('index.html', 'app.js'))).body.includes('bản 8'), 'mở nhầm bản khác vì trang chính giống nhau');

    for (const args of [[nine, 'thieu.html'], [nine, '.env'], [nine, '../ngoài.html'], [path.join(box, 'khong-co'), 'index.html'], [nine], []])
      assert.strictEqual(run(...args).code, 2, 'nhận bừa ' + args);
    console.log('xem demo đạt');
  } finally {
    pids.forEach(p => { try { process.kill(p); } catch {} });
    await new Promise(ok => setTimeout(ok, 300));
    fs.rmSync(box, { recursive: true, force: true, maxRetries: 5 });
  }
})().catch(e => { console.error('SAI: ' + e.message); process.exitCode = 1; });

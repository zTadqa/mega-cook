// await require(absolutePath)(require('playwright-core').chromium, async browser => { ... })
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), net = require('node:net'), {spawnSync} = require('node:child_process'), {grab, holder} = require('./keep.cjs');
const args = ['--disable-gpu','--disable-gpu-compositing','--disable-gpu-rasterization','--disable-accelerated-2d-canvas','--disable-accelerated-video-decode','--use-angle=swiftshader','--disable-features=Vulkan,CanvasOopRasterization'];
const pause = ms => new Promise(r => setTimeout(r,ms));
// One browser at a time: wait for a live one, clear what a killed run left behind.
async function take(lock, wait) {
  for (const end = Date.now()+wait; !grab(lock);) {
    if (Date.now() > end) throw Error('Một trình duyệt khác vẫn đang chạy: '+lock);
    await pause(100);
  }
}
// Claude and Codex may each have a temporary folder of their own, so the file is not enough. A pipe has one name for
// everybody on this PC and is gone the moment its owner is. Resolves to null while somebody else has it.
const PIPE = '\\\\.\\pipe\\mega-cook-edge';
function gate() {
  if (process.platform !== 'win32') return Promise.resolve({close: done => done()});
  return new Promise(done => {
    const server = net.createServer(c => c.destroy());
    server.once('error', () => {
      const c = net.connect(PIPE);
      c.once('connect', () => { c.destroy(); done(null); });
      c.once('error', e => done(e.code === 'ENOENT' ? {close: done => done()} : null)); // nobody has it and we may not make one
    });
    server.listen(PIPE,() => done(server));
  });
}
module.exports = async function withEdge(chromium, run, wait = 90000) {
  const lock = path.join(os.tmpdir(),'mega-cook-edge.lock');
  await take(lock,wait);
  let browser, pipe;
  try {
    for (const end = Date.now()+wait; !(pipe = await gate());) {
      if (Date.now() > end) throw Error('Một trình duyệt khác vẫn đang chạy.');
      await pause(100);
    }
    // One logical CPU. Edge inherits it, so nobody has to prefix the command.
    if (process.platform === 'win32') spawnSync('powershell',['-NoProfile','-Command',`(Get-Process -Id ${process.pid}).ProcessorAffinity=1`],{windowsHide:true});
    browser = await chromium.launch({channel:'msedge',headless:true,args:[...args]});
    return await run(browser);
  } finally {
    if (browser) await browser.close();
    if (pipe) await new Promise(done => pipe.close(done)); // really gone, the caller may block this process next
    if (holder(lock) === process.pid) fs.rmSync(lock,{force:true});
  }
};

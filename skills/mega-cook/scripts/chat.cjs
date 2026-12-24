// node chat.cjs FOLDER "first message" : the link that opens a new Codex chat in that folder with the message filled in. The user presses send.
const fs = require('node:fs'), { place } = require('./keep.cjs');
const [given, ...words] = process.argv.slice(2), folder = given && place(given), text = words.join(' ').trim();
if (!text || !folder || !fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
  console.error('node chat.cjs FOLDER "first message"');
  process.exit(2);
}
const safe = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()); // a bare ) would end the link early
console.log(`[Mở chat mới](codex://new?path=${safe(folder)}&prompt=${safe(text)})`);

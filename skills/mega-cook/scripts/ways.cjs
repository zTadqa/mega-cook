// How a page is built follows from what people come to do with it, not from what shows off best. .mega/IDEAS.md names the way on a line
// of its own (`way: shop`), and looks(), strip() and tryout read it there. All words that steer a new design stand in this file.
// picture: the first screen is made to be looked at. Only there it counts how much of it is drawn, and only a film is asked what the scroll does.
'use strict';
const WALL = 'what you would paste on a wall and know whose it is, no menu, button, label, tagline, date or text beside it';
const WAYS = {
  shop: { when: 'they compare, the idea is in the choosing', say: 'the shop where you…', into: 'the choosing', dare: 'nearer to the hand', first: 'the goods, their prices, the first choice', core: 'the choosing, with every item and price', weak: 'two parts, usually sold out, the form or the thank-you',
    hand: 'Taking one, putting it back, changing the number, the sent order, coming back a week later: the goods themselves answer, not a box that fades in.',
    build: `Goods, a price and the first choice stay on it, on the phone too.
Step 8. The goods are the picture. A line each in IDEAS.md: what people compare by here (weight, days, the hand, the price) and how they see it without reading | from seen to ordered in three steps at most | one left, sold out, basket empty, basket full, order sent, what each looks like | what of the idea the order form carries.
Step 9. The real list first, as data: every item, price, size and state. Then the one place where they choose, with the idea in it, then everything around it. Nothing pinned, no scene before the goods. Try the longest name and the fullest basket, then await strip().` },
  read: { when: 'the text is the design', say: 'the text you read by…', into: 'the reading', dare: 'quieter', first: 'the real opening at reading size', core: 'three real pages', weak: 'two parts, usually a note, a picture or the end',
    hand: 'Opening it, a note and back, turning the phone, leaving halfway, coming back at night: the text stands still and has kept their place.',
    build: `Its words are the real ones, at the size they are read.
Step 8. The text is the design. A line each in IDEAS.md: face, size, line length, spacing and ground for an hour of reading, the phone at night first | the one device this text has and no other (a margin that answers, a thread, a clock of its own) and when it keeps quiet | opening, middle, note, picture, end, coming back.
Step 9. Set three real pages of it and read them at 1:1, both sizes, before anything is drawn. Then the device, then opening and end. Nothing moves while they read, their place is kept. Then await strip().` },
  app: { when: 'opened daily, the first screen is the work', say: 'the tool that…', into: 'the main task', dare: 'in half the steps', first: 'the main task half done, with real data', core: 'the main task, with real data', weak: 'two states, usually empty, very full or wrong',
    hand: 'Press, undo, wrong, offline, open it again: each is answered at once and where the hand is, not in a box that fades in.',
    build: `It holds today's work, no welcome and no slogan.
Step 8. Opened every day. A line each in IDEAS.md: the task done most, its steps today and its steps with you | what the idea changes in how it gets done | empty, one thing, two hundred things, offline, wrong, undone, what each looks like | what you left out because nobody needs it daily.
Step 9. The main task first, whole, with real uneven data, by thumb and by keyboard. Then the other screens out of its parts. Movement only as an answer, under 200 ms. Then await strip().` },
  one: { picture: true, when: 'one act, one screen, it answers the hand', first: WALL, core: 'the thing, every state of it from the same mark', weak: 'two states, usually wrong and done',
    hand: 'The first three seconds, a touch, a wrong move, done, back again: each must change the thing itself, not fade a box.',
    build: `Nothing else stands on it but their name, one sentence and what they can touch.
Step 8. One screen, at no size does it scroll. A line in IDEAS.md for every state it can be in (waiting, touched, halfway, done, wrong, back again): what the thing looks like | its one sentence | what the hand did to bring it there.
Step 9. The thing first: one object that can stand in every one of these states, and the way from one to the next, led by the hand and never by a timer alone. Then keyboard, phone, error. Then await strip().` },
  film: { picture: true, when: 'a story or place met once, the scroll is the time', first: WALL, core: 'the drawing, every screen from the same mark', weak: 'two scenes, usually the form, the reading or the thank-you',
    hand: 'The first three seconds, the scroll, a touch, the sent form, the return: each must change the thing itself, not fade a box.',
    build: `Whose it is stands in it large, their name read from across the room and the person or thing it is about. One spot draws the eye, the rest is calm. Two small things may join (one sentence, one way in), set into the drawing as parts of it. No menu, no label, no column of text beside a picture.
Step 8. A film, not a document: the scroll is the time. Cut the brief into six to ten scenes, a line each in IDEAS.md: id | its own ground and light | the one thing that fills it | its one sentence, 25 words at most | what of the scene before turns into what | what the scroll does to the thing. One thing crosses every scene and is changed for good at the end. Facts, choosing, ordering and the thank-you are scenes too. A passage they came to read is one <article>, alone on a quiet ground. The last scene answers the first.
Step 9. film("id id id") lays the pinned scenes and says how to use them. Engine first: one function that draws any shape the way this subject leaves its marks (engraved, light is thicker or closer lines, woven, it is thread). Draw every scene without words, then await strip(). Only then set the words into the quiet parts of the drawings, upright and sharp, nothing shrinks for them, and await strip() again. Buttons and fields belong to that world, words stay real text. Skip film() for one endless drawing.` },
  cover: { picture: true, when: 'a still', first: WALL, core: 'the one picture, at its final size', weak: 'two parts, usually spine, back or the small print',
    hand: 'On a shelf, in the hand, as a thumb on a phone: each time one thing shows that the other two do not.',
    build: `Nothing stands on it that is not going to be printed.
Step 8. One still. A line each in IDEAS.md: exact size, bleed, spine, back if asked for | what is read first, second and third at thumb size | what is found only when it lies in the hand.
Step 9. Draw it at its final size, then looks() at that size and 160 pixels wide, in colour and in grey. Until the title reads at both it is not done. No strip(). Then look FOLDER --done FILE.` },
};
const NAMES = Object.keys(WAYS), ASK = 'Write `way: ' + NAMES.join('|') + '` with one of them on a line of its own in .mega/IDEAS.md, by what people come to do there.';
const MENU = 'way: ' + NAMES.map(n => `${n} (${WAYS[n].when})`).join(' | ');
// What IDEAS.md has decided. A copied menu is no choice. Without one a page is judged as a film, as before there were ways.
function plan(notes = '') {
  const line = key => notes.match(new RegExp(`^${key}:[ \\t]*(.+?)[ \\t]*$`, 'm'))?.[1], word = line('way')?.replace(/`/g, '').toLowerCase();
  const way = word?.includes('|') ? undefined : NAMES.find(n => n === word?.split(/[\s,.(]/)[0]), use = way && !WAYS[way].picture;
  // Marks of the usual page that are no fault here: goods and tools do stand beside their title, a text to read is quiet.
  return { way, picture: !use, poster: line('poster'), locked: line('locked'), mutes: kind => !!use && ['split', 'crowd', 'stock', 'tame'].includes(kind) };
}

// Left alone, a model gives its likeliest page every time. Traits drawn by lot nearly doubled the variety of generated pages (arXiv 2610.21185).
// What it is made of; how it goes on; what the visitor does or leaves. Some for pages that scroll, some for things that get used.
const LOT = ['the name\'s letters are the image|everything drawn with the one mark|only type, one letter room-high|one object at true size, too close|flat cut shapes with hard edges|only shadows, the things missing|a plan seen from straight above|a cross-section, all of it cut open|a page full of corrections|a pattern that breaks in one place|two materials that fight|an instrument to be read|soft light and depth, no outline|nearly nothing, one thing just right|true sizes side by side|a ledger set like fine print|worn where hands touch it most|small type in one long line',
  'one phrase, taken literally, crosses all|a level rises or drains as they read|every screen a world, one thing crosses|the same view, one thing gone each time|down is in: older, colder|a day passes by their own clock|one object turned once around|two stories side by side, touching once|the end comes first, is understood last|it wears out as it is read|it starts empty and they fill it|one single line from top to bottom|nothing scrolls, one thing changes state|they choose by hand, two side by side|what is done leaves for good|today on top, the rest underneath|the margin answers the text|it sorts itself by what comes next',
  'the last screen is made of their name|what they touched stays changed|it opens only while they hold it|waiting is the action|they put in the missing piece|they choose a side and can cross|their speed is the weather|they carry one thing to the end|they undo it and it remembers|they weigh, tune or measure it right|they wake it and it looks back|they change it for the next one|it opens where they left it|their usual is already laid out|one wet hand is enough|two people see each other\'s mark'].map(l => l.split('|'));

// Before anything is built. With the way chosen only its own part is said.
const each = (way, key) => way ? WAYS[way][key] : ['film, one, cover', 'shop', 'read', 'app'].map(n => `${n}: ${WAYS[n.split(',')[0]][key]}`).join('. ');
const apart = 'told apart with the words blurred. A view where nothing happens is the usual mistake, a riddle the next: two seconds, phone too, show whose it is and please.', quiet = 'of a restrained one, little on it and all of it exactly right';
const five = way => `Build first what it lives on: ${each(way, 'core')}. It is the longest file. Push the one moment past comfortable: larger, slower, closer or emptier than you first dared. The rest stays quiet.`;
// Sketched at the sizes it is met at: a page on a desk and on a phone, a cover in the hand and as a thumb.
const sheet = (p, web, what = 'a:"<!doctype html>…",b:…') => `looks({${what}},{sizes:"${p.way === 'cover' ? '874x1240,160x227"}) (148 x 210 mm, yours in its own shape)' : web + '"})'}`;
function posters(p, bar, which) {
  return (p.picture ? `4. Open ${bar}: six first screens and one whole page. That is the bar. Take the courage, never a look, a letter or a colour set of it. All six cut the name out of a flat ground by hand, one way of many. Let one of yours live by light and depth, a thing in it far bigger than it ever is, somebody small to show it.\n5. Posters, not pages. ` : '5. ')
    + `${which}. ${p.way ? 'Each is ' : ''}${each(p.way, 'first')}. No two made of the same stuff, and that comes from the subject: light and depth, grain, thread, ink, type alone, emptiness, cut letters. await ${sheet(p, '1440x900,420x900')} in a program lays them side by side, measures them and prints the next step. Go on with what the tools print, step by step, until one prints tell.`;
}
// They have chosen the idea in words and have seen nothing yet.
const sketch = (deep, p, bar) => deep ? posters(p, bar, `Of the idea they chose draw four ways, one of them restrained, little on it and all of it exactly right`)
  : `Draw it three ways, one of them restrained: ${sheet(p, '420x900,1440x900')}. ${p.way ? 'Each is ' : ''}${each(p.way, 'first')}. ${apart[0].toUpperCase() + apart.slice(1)} Then do what it prints.`;
// What is approved needs no sketches, only its measure.
const kept = p => `NEXT: await ${sheet(p, '1440x900,420x900', 'NAME:"<!doctype html>…"')} in a program, with the approved first screen alone, as it is. It gets measured and the next step printed.`;
const begin = (deep, p, bar) => p.locked ? deep ? kept(p) : five(p.way) : deep ? posters(p, bar, `Draw the first screens of the three strangest ideas under 10%, and ${quiet}`)
  : `4. Take the three strangest under 10% that still let people do what they came for. Sketch them and a restrained one together, ${sheet(p, '420x900,1440x900')}: first screens with real content, ${apart}\n5. ${five(p.way)}`;

// Steps 6 to 9, handed out one at a time by looks(), last in the output, where they get done.
const SMALL = 'NEXT: all of these are small things on an empty ground. Emptiness may be the idea, here it is only left over. The same ideas again, each ruling its whole screen in its own way. looks() again.';
function stage(n, { way = 'film', picture, locked, chosen, seen }) {
  if (!n) return `NEXT, step 6. Squint at the sheet${picture ? ', the bar is its last part. Which of yours would be stolen off a wall, and shows within two seconds, unread, whose it is?' : `. With which of yours is ${WAYS[way].into} a pleasure, and easier than anywhere else?`} None: ${chosen ? 'four new ways of the idea they chose' : 'four new ones from other lines of IDEAS.md'}. One: the same idea three more times, each going further its own way, for example ${picture
    ? 'larger and closer | fewer things, finer made | words and thing no longer two things | another light, another material' : `the idea deeper in ${WAYS[way].into} | half the things, twice the care | the real content, long and uneven | another thing first`}. looks() again, then go on with what it prints.`;
  return `NEXT, step 7. ${seen ? `They chose the sketch ${seen}. It IS the first screen` : locked ? `Locked: ${locked}. Write \`poster: NAME\` into IDEAS.md. That screen stays as it was approved` : `Choose ${picture ? 'the one that pleases within two seconds and shows whose it is, never a riddle' : 'the one you would come back to'}. Write \`poster: NAME\` and one line why into IDEAS.md. That poster IS the first screen`}: same crop, same size of everything. ${WAYS[way].build}`;
}

// What tryout asks of a page that works: once, or in three rounds at extra-high effort.
const say = ({ way, picture }) => picture ? 'As small as a thumb, finish the sentence: the page where… If it ends in a nice view with a title, in a mood or in a riddle,' : `Finish the sentence: ${WAYS[way].say} If it ends in a style or a mood,`;
const keeps = locked => locked ? `Locked, leave it as it is: ${locked}. ` : '';
const CARRY = 'Every part still open must carry that idea as strongly as the locked one: make the weakest again.';
function push(p) {
  return 'It works, now make it unforgettable. ' + keeps(p.locked) + 'Look at the sheet. ' + (p.locked ? CARRY : say(p) + (p.picture ? ' the idea is not on the screen yet: redraw the first screen from your lists (words, mark, use).' : ` the idea is only painted on: put it into ${WAYS[p.way].into} itself and redraw the first screen around it.`)
    + ` If it is there, set it ${p.picture ? 'twice as bold' : `once more, ${WAYS[p.way].dare},`} beside the present one with looks(), keep the better.`) + ` Redo the most ordinary part, clear \`plain\` unless the subject itself asks for it, then run in full once more.`;
}
const ONCE = 'Round 1 once more: the first screen is still laid out like every other page, see `plain`. Moving things about does not help. Throw it away and draw it again as one picture (name and thing one drawing, or the thing alone, or their name alone, never another word), two small things on it at most. Then run in full.';
function round(n, p) {
  const { way = 'film', picture, locked } = p, still = way === 'cover', see = still ? 'looks()' : 'await strip()';
  return [
    'Round 1 of 3, the idea. ' + keeps(locked) + 'Open ' + see + (still ? ', final size beside 160 pixels. ' : picture ? ', your screens above the bar. ' : '. ')
      + (locked ? CARRY : say(p) + (picture ? ' throw the first screen away and draw it again from your lists (words, mark, use): one picture that rules the whole screen, their name large in it, two small things at most.' : ` the idea is only painted on: put it into ${WAYS[way].into} itself, from your lists (words, mark, use), and make the first screen again around it.`))
      + ' Everything in `plain` goes, unless the subject itself asks for it. Then run in full.',
    'Round 2 of 3, every screen. ' + keeps(locked) + `Start with what ${still ? 'nobody can read at 160 pixels' : 'strip() still names, phone too'}. Tear down ${WAYS[way].weak}, and make them again as strong as the first screen, out of the same idea, the words inside it instead of beside it, upright and sharp all the same: only their name may bend with the drawing. Nothing stays that could stand on another site: a label above a heading, a pill with an icon, a card, a bar nobody needs to find the way. Then run in full.`,
    'Round 3 of 3, the hand. ' + keeps(locked) + `${WAYS[way].hand} Set the one moment ${picture ? 'twice as bold' : `once more, ${WAYS[way].dare},`} beside the present one with looks(), keep the better. Then at 1:1: letters that touch, rough joins, loud colours that flicker side by side, the smallest text${still ? '' : ' at 420'}. Take one thing away, ${see} a last time, then run in full once more.`][n];
}
module.exports = { WAYS, ASK, MENU, LOT, SMALL, ONCE, plan, sketch, begin, stage, push, round };
if (require.main === module) { console.error('ways.cjs only holds words for look, mega and tryout: node look.cjs FOLDER new'); process.exitCode = 2; }

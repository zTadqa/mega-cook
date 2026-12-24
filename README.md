# MEGA COOK

A design skill for Claude Code and Codex. It tells you its idea first, draws one sketch when you say yes, builds when you say yes again, then opens the page and uses it before calling it done.

![Book cover made with the skill](docs/cover.jpg)

![Web page made with the skill](docs/page.jpg)

Both are trial pieces for made-up clients.

**Shown for reading only.** See [the notice](NOTICE.md) before you copy anything.

## What it does

- **New pages, covers and pictures:** idea in words, one sketch, then the real thing. Say "just do it" (or "làm luôn") to skip both questions.
- **Small fixes:** done straight away, without questions.
- **Checking:** scripts open the page in a real browser at desktop and phone size, click through it, compare it with the old version and refuse a "done" that is not true.
- **Your taste:** "remember…" and "forget…" keep what you like in `~/.mega-cook` on your own machine.
- **Interrupted work:** if the app closes in the middle, the next chat finds where it stopped.

It understands English and everyday Vietnamese.

## Install (for the owner)

```
git clone https://github.com/zTadqa/mega-cook.git
cd mega-cook
python install.py
```

It copies the skill into `~/.claude/skills` and `~/.codex/skills`, whichever you have. An older `mega-cook` is kept, and `python install.py rollback` brings it back.

Or copy `skills/mega-cook` into your skills folder yourself.

**You need** Node, Python 3, Microsoft Edge, and `playwright-core`:

```
npm install -g playwright-core
```

Codex is optional. With it, big drawing jobs can go to Codex. Without it, Claude draws.

## Use

Just ask: "make a page for a small bakery", "this looks cheap", "the menu lags on my phone". Or call it with `/mega-cook` in Claude Code and `$mega-cook` in Codex.

## Good to know

- Built and tested on Windows 11. macOS and Linux are untested.
- Drawing a new page is heavy work and uses a lot of your plan. It tells you the expected size first.
- Our own tests are small: a handful of tasks, few runs each.

## Tests

```
python skills/mega-cook/tests/package.py
node skills/mega-cook/tests/mega.test.cjs
```

The `mega` test opens a browser.

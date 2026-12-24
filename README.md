<div align="center">

# MEGA COOK

**Your AI tells you the idea first, draws one sketch, builds it, then opens the page and uses it before saying "done".**

A design skill for Claude Code and Codex

![Version 11](https://img.shields.io/badge/version-11-d9361f)
![Claude Code](https://img.shields.io/badge/Claude_Code-works-1f3fbf)
![Codex](https://img.shields.io/badge/Codex-works-1f3fbf)
![Windows 11](https://img.shields.io/badge/tested_on-Windows_11-f2a516)
![Read only](https://img.shields.io/badge/licence-read_only-444)

[Tiếng Việt](README.vi.md) · [How it works](#how-it-works) · [What to say](#what-to-say) · [Numbers](#numbers) · [Weak spots](#weak-spots)

<img src="docs/salt-page.jpg" alt="Web page for a salt maker: a laughing old woman in a cone hat holds up a grain of salt" width="100%">

<table><tr>
<td width="33%"><img src="docs/cover-bowls.jpg" alt="Book cover: a rooster drawn across a stack of bowls"></td>
<td width="33%"><img src="docs/cover-people.jpg" alt="Book cover: people with rooster bowls for heads"></td>
<td width="33%"><img src="docs/cover-rice.jpg" alt="Book cover: the title scraped into the bottom of a burnt pan"></td>
</tr></table>

<sub>Made with this skill for invented clients.</sub>

</div>

## Why

Ask an AI for a web page and you often get the same one: dark background, one glow, three cards. Then it says "done" without ever opening it.

MEGA COOK changes two things. You agree on the idea before anything is built, and the result is tried in a real browser before you see it.

## How it works

| | Step | You |
|---|---|---|
| 1 | It tells you the idea in a few plain sentences | say yes, or what is off |
| 2 | It draws one sketch | say yes, or what is off |
| 3 | It builds the real thing | wait |
| 4 | It opens the page on desktop and phone size, clicks, types, goes back | wait |
| 5 | It sends the link and names what it saw but left alone | look |

In a hurry? "Just do it" skips steps 1 and 2. Small fixes never ask.

## What to say

You don't need commands. Everyday English or Vietnamese is enough.

| You say | It does |
|---|---|
| "Make a page for a small bakery" | idea, sketch, page |
| "This looks cheap" | finds the weakest spot and fixes it |
| "The menu lags on my phone" | repeats the problem, fixes it, tries it again |
| "Keep everything else" | compares the old and new page, pixel by pixel |
| "Remember: I hate gradients" | writes it down for next time, on your machine only |

`/mega-cook` in Claude Code and `$mega-cook` in Codex call it by hand.

## Numbers

From our own tests in December 2026. They are small, so read them as a hint.

| Job | Version 11 | Version 8.1 |
|---|---|---|
| Seven small fixes, same model | 7 right, about 5 credits each | 1 right, about 6 credits each |
| Blind choice between book covers | chosen | not chosen |

Of the six that 8.1 missed, two were broken work and four were a last message without a link or in jargon.

| Job | Time | Cost |
|---|---|---|
| A book cover, idea to print file | 18 min | about 2.5% of a Codex week |
| A whole web page, drawn by Codex | 55 min | about 6.6% of a Codex week |
| A whole web page, drawn by Claude | 70 min | about 0.8% of a Claude week |

The shares are from our plans, yours will differ. We never measured against using no skill at all.

## Weak spots

- **A new page is slow and heavy.** For a quick throwaway page, skip this skill.
- **It asks twice** before a new design, unless you tell it not to.
- **Claude alone is less steady at new pages.** One lost a blind vote to our older version. A second try with new instructions won.
- **Only tried on Windows 11.** macOS and Linux may break.
- **Some things need your eyes:** a real phone, a real keyboard, video and 3D.

## Install

You need Node, Python 3, Microsoft Edge and `playwright-core`. Codex is optional.

```
npm install -g playwright-core
git clone https://github.com/zTadqa/mega-cook.git
cd mega-cook
python install.py
```

It goes into `~/.claude/skills` and `~/.codex/skills`, whichever you have. Your older `mega-cook` is kept: `python install.py rollback` brings it back.

## Licence

Public to read, not free to use. Ask the owner before you install, copy or change it. Details in [NOTICE.md](NOTICE.md).

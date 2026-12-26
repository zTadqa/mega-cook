<div align="center">

# MEGA COOK

**Pages, covers and pictures that don't look AI-made.<br>You say yes to the idea first. It checks its own work last.**

![Claude Code](https://img.shields.io/badge/Claude_Code-1f3fbf)
![Codex](https://img.shields.io/badge/Codex-1f3fbf)
[![Version 1.3.0](https://img.shields.io/badge/version-1.3.0-d9361f)](CHANGELOG.md)

[Tiếng Việt](README.vi.md) · [What changed](CHANGELOG.md)

<img src="docs/salt-page.jpg" alt="Web page for a salt maker: a laughing old woman in a cone hat holds up a grain of salt" width="100%">

<table><tr>
<td width="33%"><img src="docs/cover-bowls.jpg" alt="Book cover: a rooster drawn across a stack of bowls"></td>
<td width="33%"><img src="docs/cover-people.jpg" alt="Book cover: people with rooster bowls for heads"></td>
<td width="33%"><img src="docs/cover-rice.jpg" alt="Book cover: the title scraped into the bottom of a burnt pan"></td>
</tr></table>

<sub>Made with this skill for invented clients.</sub>

</div>

## What you get

💡 **Idea first.** It pitches in words, then one sketch. Nothing is built before your yes.

🖱️ **Really tested.** It opens the page, clicks and types, on desktop and phone size.

🔒 **Nothing else moves.** Say "keep the rest" and it compares old and new, pixel by pixel.

🧠 **Knows your taste.** "Remember, I hate gradients." Kept on your machine only.

🧹 **Tidy with big jobs.** It splits them over several chats by itself, talks to you in one, and archives the rest when they are done. "One chat only" turns that off.

## Just talk

> "Make a page for a small bakery"
>
> "This looks cheap"
>
> "The menu lags on my phone"
>
> "Just do it" (skips the questions)

## Install

You need Node, Python 3, Microsoft Edge and `playwright-core`. Codex is optional.

```
npm install -g playwright-core
git clone https://github.com/zTadqa/mega-cook.git
cd mega-cook
python install.py
```

It goes into Claude Code, Codex, Antigravity and Copilot, whichever you have. OpenCode reads the copy of Claude Code. Your older `mega-cook` is kept: `python install.py rollback` brings it back.

To update: `git pull`, then `python install.py` again.

<details>
<summary><b>Time and cost</b></summary>
<br>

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

</details>

<details>
<summary><b>Weak spots</b></summary>
<br>

- **A new page is slow and heavy.** For a quick throwaway page, skip this skill.
- **It asks twice** before a new design, unless you tell it not to.
- **Claude alone is less steady at new pages.** One lost a blind vote to our older version. A second try with new instructions won.
- **Only tried on Windows 11.** macOS and Linux may break.
- **Some things need your eyes:** a real phone, a real keyboard, video and 3D.

</details>

<sub>Public to read, not free to use. Ask the owner before you install, copy or change it. Details in [NOTICE.md](NOTICE.md).</sub>

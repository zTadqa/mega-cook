# Helpers

You keep the idea, decisions, final try-out and every word to the user, at full model and effort, look, motion and code too where the table does not name Astra. “No agents” means none, Astra included.

**Ask for help by yourself**, once per job, with the first question you have anyway, never for a small fix. One line: who does what, at which effort, what stays with you. Codex has its own limit, so it spares Claude's most: name it first for heavy code. Not installed or nearly used up → only the small reader. Their yes is their word for Astra and Agent helpers in the whole job, its split chats too: note it in PROGRESS or QUAN-LY.md, ask no more. No → alone. They already said "dùng sub" or "đừng dùng" → no question.

**Errands go to the cheapest thing that does them**, without asking:
1. A script. `look.cjs --find` for project files, a few lines of your own for pictures, data or one edit across many files.
2. A tool with a small model inside: WebFetch on Claude, web search on Codex. Every question about a page at once.
3. On Claude a small helper, only for ten calls or more, or over 100 KB that must be read whole: Agent `Explore`, model `haiku`, effort `medium`. Without WebFetch: `web-fetch`, same model and effort. Below that the brief, the wait and the checking cost more. On Codex none: slower and dearer.

One helper per place, numbered questions, each answer with its line or link and the exact words, “not found” rather than a guess, 200 words at most. Failed → do it yourself, never a stronger helper. Check the words you build on. Pictures, taste, code and fixes never go out.

**Model and effort**, never below this, a chore that fails its test is redone one level higher:

| Work | Who, effort |
|---|---|
| a script can do it | no model |
| reading files, pages, long logs | Haiku or Luna, medium |
| small clear edit with a test | Astra low, medium when in doubt, Claude high. Rests on three tasks, one run each: a hint, no proof, so always run the test, one miss → a level up |
| normal building | Astra or Claude, high |
| new web page | Astra xhigh, the user's choice of 24/12. One contest. `look` hands it over after their yes |
| cover, poster, any still picture | Astra xhigh, the same way. They liked Claude Opus xhigh just as much: it draws when Codex is short or a second version is wanted. One contest |
| design, hard bug, final check | xhigh |
| research, comparing, root cause | max |

Never `ultra` (it starts helpers of its own, 3 to 24 times the price, no better), not yet `persistent`. Research has its own guide and readers: research.md.

**Forecast before heavy work** (new page, film, research, review, several parts), never before a small fix: `python S/scripts/cost.py before KIND --agent claude --model M --effort E` (or codex, antigravity). Tell them range, share, minutes and what it rests on in one line, then start. `OVER` → ask, with the smaller way and what is lost by it. Done → `cost.py after KIND`, same flags, `--result ok`: the real number beside it. Astra and research do both alone.

**Heavy work only on the user's word**, that yes included. Use the exact number, model and effort they named, else the table. Unavailable → say so, go on alone.
- Astra from Claude: `bash S/scripts/astra.sh PROMPT.md OUT.txt DIR -s workspace-write` (Codex gpt-6.3-astra, xhigh, fast). Another level: `ASTRA_EFFORT=high` in front. One job at a time, no browser of ours meanwhile. Cut off → `astra.sh --resume OUT.txt`, never anew.
- The brief: goal in the user's words, approved SPEC and IDs, locks, files it may write (one writer each), what done looks like, how it is tried, the browser rules of work.md word for word, when to stop. Under 2,500 tokens, no private data or chat history. Helpers start no helpers. Several big parts: split.md.
- A judge sees the request and result before the reasons. A report is not proof: open the result and try it.

# Several chats

Small fixes, advice, previews and tightly joined work stay in one chat: every new chat costs its whole start again. Two or more big parts that finish apart get their own, in any project and any app. Using this skill is the user's word for that: say in one line which chats come, then open them, no "shall I?". "Một chat thôi" keeps it here.
- You become the manager: write QUAN-LY.md in the project folder and a card per part (goal in their words, files it owns, what done looks like, where the report goes), then open the chats.
- One manager, `QUẢN LÝ · project`, owns brief, locks, decisions, progress and acceptance in QUAN-LY.md. One labelled chat per part reads its card, owns its files, answers in five lines: evidence, what is open.
- **The user hears only the manager.** Results, news and questions of all parts come from there, in one voice. A part writes no summary and asks the user nothing: a question goes to the manager (Claude `SendMessage`, Codex as `P wait` with the question). Only if they write to a part themselves does it answer there.
- Claude: `start_session` (`user_asked`, refused → `offer` once), all of them while the user's word is fresh, the app refuses it in an automatic turn. Still no → no way round it, do the cards here in order.
- Codex: `node S/scripts/chat.cjs FOLDER "Read CARD.md, do it"` prints a link, they click, pick model and effort, send.
- Worked: all opened at once, each says one line and waits. A message wakes the next once the report file of the one before is checked.
- Any other app (Antigravity, OpenCode, Copilot, Cursor …): its own tool that opens a chat or agent in this folder, one per card. None → one block per card to paste into a new chat: `Read CARD.md in this folder and do only that card.` They would rather not → the cards here, in order. Chats that cannot write to each other speak through files: the report beside the card, and `P`, which you run at every message.
- Checked, report in a file → clear that chat away yourself, unasked: Claude `archive_session`, Codex `codex archive ID` (both can be brought back), then `P away NAME "where the result is"`: the lasting index of who did what. The job ends with no part's chat left open and one line on it to the user. Refused → title it `XONG · …`, no way round it, try again in the next turn the user speaks in. Never a chat that works, waits for the user or was opened by them for something else. Deleting for good only when they ask for exactly that.
- Hand over at 180k tokens, 150k where a chat opens near 60k: state and next step into QUAN-LY.md first.

**The app may close at any moment.** P = `node S/scripts/parts.cjs FOLDER`.
- Manager, for each part: `P add NAME "CARD.md" --chat ID`. Put into its card: at the start and after every finished step `P step NAME "what is finished" --next "what comes"` (with `--job OUT.txt` before a Codex job), `P wait NAME "why" --until 14:30` for a pause, last `P done NAME "evidence"`.
- First message after a break, whatever it says: run `P` before answering. Wake only what it calls CUT OFF, with the words it prints. Each goes on from its last step. A Codex job goes on by `astra.sh --resume OUT.txt`, never from the start.
- To the user one line: what goes on again. They never name a part. Say it honestly: while the app is closed nothing runs, they have to open it and write one word.

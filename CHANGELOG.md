# Changelog

Versions follow [semantic versioning](https://semver.org): the first number for a skill that works differently, the second for something new, the third for repairs.

## [1.3.0] - 2026-12-26

### Added
- Before anything bigger than a small fix it asks once whether helpers may join: Codex for heavy code, a small model for reading. The idea and the final check stay with the main model. One yes holds for the whole job.

## [1.2.1] - 2026-12-26

### Changed
- Every chat of a split job gets the effort its work needs, from medium for reading to max for research, instead of the manager's.
- Chats report to the manager in three lines at most, and the manager tells you only what is done and what you must decide.

## [1.2.0] - 2026-12-26

The numbering starts afresh here: 1.2.0 is newer than 11.1.0.

### Added
- Installs into Antigravity and Copilot too, when they are on the machine. OpenCode reads the copy of Claude Code.
- Splitting works in apps that cannot open chats by themselves: you get one line per part to paste into a new chat.

### Changed
- A big job of several separate parts is split over chats without being asked, in every project, design or not. Say "một chat thôi" (one chat only) to keep it in one.

## [11.1.0] - 2026-12-26

### Added
- Jobs split over several chats now tidy up after themselves. Once a part is checked, the manager chat is told to archive that part's chat.
- `parts.cjs FOLDER away PART "where the result is"` keeps a line for every archived chat: what it did and where the result is.

### Changed
- Only the manager chat talks to you. The other chats send their results and questions there.
- The installer says which version it installs.

### Fixed
- On a busy Windows machine a chat that was cut off could pass for one still at work, when Windows had given its process number to a short-lived program.

## [11.0.0] - 2026-12-24

First public version.

- Idea in words, then one sketch, then the build. Nothing is built before your yes.
- Opens the finished page and uses it, on desktop and phone size, before calling it done.
- Compares old and new pixel by pixel when the rest must stay as it is.
- Remembers your taste, on your machine only.
- Splits big jobs over several chats and goes on after the app was closed.
- Works in Claude Code and Codex, with `install.py rollback` to go back.

[1.3.0]: https://github.com/zTadqa/mega-cook/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/zTadqa/mega-cook/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/zTadqa/mega-cook/compare/v11.1.0...v1.2.0
[11.1.0]: https://github.com/zTadqa/mega-cook/compare/v11.0.0...v11.1.0
[11.0.0]: https://github.com/zTadqa/mega-cook/releases/tag/v11.0.0

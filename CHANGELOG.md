# Changelog

Versions follow [semantic versioning](https://semver.org): the first number for a skill that works differently, the second for something new, the third for repairs.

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

[11.1.0]: https://github.com/zTadqa/mega-cook/compare/v11.0.0...v11.1.0
[11.0.0]: https://github.com/zTadqa/mega-cook/releases/tag/v11.0.0

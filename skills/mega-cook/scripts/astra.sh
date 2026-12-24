#!/usr/bin/env bash
# astra.sh PROMPT.md OUT.txt DIR [codex flags, e.g. -s workspace-write]
# astra.sh --resume OUT.txt : goes on with a job that was cut off, in the same thread. Pays nothing for one that is finished or still at work.
# One Astra job without the MCP servers, skill list, hooks and memories it does not need. ~/.codex/config.toml is not changed.
# Optional: ASTRA_EFFORT (xhigh), ASTRA_TIER (priority), ASTRA_MODEL, ASTRA_KIND (name in cost.py), ASTRA_COMPACT=1 (squeeze the chat at 130,000 tokens).
# Leaves OUT.txt.job (what was asked, written first), OUT.txt.log (events, one JSON a line), OUT.txt.thread (shell PID, then thread id) and OUT.txt.end (exit code, no such file = cut off).
# Exit 3 = the quota says no (COST_OK=1 in front: the user said yes to a job that may cross the line), 4 = this job was begun before, use --resume, 5 = it is still at work, 6 = cut off.
set -u
here=$(dirname "$0")
usage() { echo "usage: astra.sh PROMPT.md OUT.txt DIR [codex flags] | astra.sh --resume OUT.txt"; exit 2; }
raw() { cygpath -am "$1" 2>/dev/null || realpath -m "$1"; }
# However its letters were typed: Windows keeps one accent written in two ways as two names, keep.cjs finds the one that is there.
full() { node -p 'require(process.argv[1]).room(process.argv[2]).split(path.sep).join("/")' "$(raw "$here/keep.cjs")" "$(raw "$1")"; }
thread() { [ -e "$O.log" ] && sed -n 's/.*"thread_id":"\([^"]*\)".*/\1/p;T;q' "$O.log"; }
# Killed in the middle of its last write it leaves half an answer behind. parts.cjs asks the same.
whole() { node -e 'process.exit(require(process.argv[1]).whole(process.argv[2]) ? 0 : 1)' "$(full "$here/parts.cjs")" "$O"; }
finished() { echo "finished before, nothing to pay: $O"; exit 0; }
busy() {
  node -e 'process.exit(require(process.argv[1]).running(process.argv[2]) ? 0 : 1)' "$(full "$here/parts.cjs")" "$O" && { echo "still at work, wait for $O"; exit 5; }
}
if [ "${1:-}" = --resume ]; then
  [ $# = 2 ] || usage
  O=$(full "$2")
  whole && finished
  [ -s "$O.job" ] || { echo "no job on file: $O.job"; exit 2; }
  busy
  mapfile -t job < "$O.job"
  P=${job[0]} D=${job[1]} E=${job[2]} T=${job[3]} M=${job[4]} K=${job[5]} C=${job[6]}
  set -- "${job[@]:7}"
  id=$(thread)
else
  [ $# -ge 3 ] || usage
  P=$(full "$1") O=$(full "$2") D=$(full "$3"); shift 3
  [ -r "$P" ] && [ -d "$D" ] || { echo "not there: $([ -r "$P" ] && echo "$D" || echo "$P")"; exit 2; }
  E=${ASTRA_EFFORT:-xhigh} T=${ASTRA_TIER:-priority} M=${ASTRA_MODEL:-gpt-6.3-astra} K=${ASTRA_KIND:-astra} C=${ASTRA_COMPACT:-}
  if whole && [ -s "$O" ]; then
    was=$O; [ -s "$O.log" ] && was=$O.log # whole may have written OUT just now, out of the log
    [ "$P" -nt "$was" ] || finished
    mv -f "$O" "$O.old"
  elif [ -s "$O.job" ]; then
    busy
    if [ -n "$(thread)" ]; then echo "begun before and not finished, do not pay twice: astra.sh --resume \"$O\". Another job needs another OUT."; exit 4; fi
  fi
  rm -f "$O.log" "$O.thread" "$O.end"
  printf '%s\n' "$P" "$D" "$E" "$T" "$M" "$K" "$C" "$@" > "$O.job"
  id=
fi
# Some Windows sandboxes hide the command line. This shell waits for the job.
echo "pid $(cat /proc/$$/winpid 2>/dev/null || echo $$)" > "$O.thread"
if [ -z "${ASTRA_ASKED:-}" ]; then
  python -I -B -X utf8 "$here/cost.py" before "$K" --model "$M" --effort "$E" || { echo "Not started. What was asked is kept, later: astra.sh --resume \"$O\""; exit 3; }
fi
rm -f "$O.end"
off=()
while read -r s; do [ -n "$s" ] && off+=(-c "mcp_servers.$s.enabled=false"); done < <(python -I -X utf8 -c '
import os, tomllib
f = os.path.expanduser("~/.codex/config.toml")
print("\n".join(tomllib.load(open(f, "rb")).get("mcp_servers", {})) if os.path.exists(f) else "")' | tr -d '\r')
[ -n "$C" ] && off+=(-c model_auto_compact_token_limit=130000)
go=(-)
[ -n "$id" ] && go=(resume "$id" -)
say() { if [ -n "$id" ]; then echo "You were cut off in the middle of this job. Go on where you stopped: look first at what is already there, repeat nothing that is finished, keep to the brief above. Your last message is the whole answer the brief asks for."; else cat "$P"; fi; }
from=$(( $(cat "$O.log" 2>/dev/null | wc -l) + 1 )) # only what this start says counts
say | codex exec --skip-git-repo-check --color never --json -m "$M" -c "model_reasoning_effort=\"$E\"" -c "service_tier=\"$T\"" \
  -c skills.include_instructions=false -c features.hooks=false -c features.memories=false "${off[@]}" \
  -C "$D" -o "$O" "$@" "${go[@]}" >> "$O.log" 2>&1
code=${PIPESTATUS[1]}
thread > "$O.thread"
# Codex says itself when a turn ended. Without that word it was killed, though it may leave an empty OUT and exit 0: no .end, so it counts as cut off.
if [ -n "$id$(cat "$O.thread")" ] && ! tail -n +"$from" "$O.log" | grep -Eq '"type": ?"(turn\.(completed|failed)|error)"'; then
  [ -s "$O" ] || rm -f "$O"
  echo "CUT OFF. Goes on with: astra.sh --resume \"$O\""; exit 6
fi
python -I -B -X utf8 "$here/cost.py" after "$K" --log "$O.log" --model "$M" --effort "$E" --tier "$T" --seconds $SECONDS --result "$([ $code = 0 ] && echo ok || echo fail)"
echo $code > "$O.end"
[ -s "$O" ] || whole
echo "exit $code"; exit $code

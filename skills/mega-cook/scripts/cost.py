"""cost.py: what heavy jobs cost here, told before and booked after. Numbers only, in ~/.mega-cook/cost.jsonl
before KIND : forecast in tokens, share of the week, minutes, and what it rests on. Quota left. Exit 3 = do not start
able        : can a Codex job run at all now? Exit 3 = no, and who does it instead
after KIND  : book one finished job and put the real numbers beside the forecast, astra.sh does it by itself
Any agent: --agent codex (as it is), claude, antigravity or another name. COST_OK=1 in front = the user said yes to a job that may cross the line"""
import argparse
import datetime as dt
import json
import math
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from contextlib import suppress
from pathlib import Path

BOOK = Path.home() / ".mega-cook/cost.jsonl"
PRICE = {"gpt-6.3-astra": (200, 10, 1000), "gpt-6.2-sol": (50, 2.5, 250), "gpt-6.1-terra": (25, 1.25, 125), "gpt-6-luna": (2.5, .25, 12.5)}  # credits per million: new, cached, out (23/12/2026)
FULL = 90  # percent of the week
WEEK = 44  # credits that are about 1% of the Codex week (23/12/2026)
LINE = {"codex": {"week": FULL}, "claude": {"five": FULL, "week": 60}}  # nothing is started that may go past it


def raised(stop):
    """COST_LINE: they raised the line of the week for everything. The last three points stay for a report."""
    with suppress(ValueError):
        line = float(os.environ.get("COST_LINE") or 0)
        if 0 <= line <= 97:
            return max(stop, line)
    return stop


OPEN = BOOK.with_name("cost-open.json")  # what "before" said, until "after" comes
CHAT = os.environ.get("CLAUDE_CODE_SESSION_ID") or os.environ.get("CODEX_THREAD_ID") or ""


def quota():
    """Codex tells its own limits through its app-server. Only the percentages are taken."""
    exe = shutil.which("codex")
    if not exe:
        return {}
    p = subprocess.Popen([exe, "app-server"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8")

    def stop():  # codex.cmd starts a child of its own, killing only the first would leave it running
        if os.name == "nt":
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)
        else:
            p.kill()

    timer = threading.Timer(30, stop)
    timer.start()
    try:
        def ask(o):
            p.stdin.write(json.dumps(o) + "\n")
            p.stdin.flush()
        ask({"id": 1, "method": "initialize", "params": {"clientInfo": {"name": "mega-cook", "version": "1"}}})
        for line in p.stdout:
            with suppress(ValueError):
                d = json.loads(line)
                if d.get("id") == 1:
                    ask({"method": "initialized"})
                    ask({"id": 2, "method": "account/rateLimits/read"})
                elif d.get("id") == 2:
                    limits = (d.get("result") or {}).get("rateLimits") or {}
                    return {w["windowDurationMins"]: w["usedPercent"] for w in (limits.get("primary"), limits.get("secondary")) if w}
    except OSError:
        pass
    finally:
        timer.cancel()
        stop()
    return {}


def gone(left):
    """Why no Codex job can work now, or nothing. Asked before anything is started that could only fail."""
    if left.get("week", 0) >= raised(FULL):
        return f"{raised(FULL):g}% of the Codex week is used"
    if any(n >= 100 for k, n in left.items() if k != "week"):
        return "its five hours are used up"
    if left or os.environ.get("CODEX_THREAD_ID"):
        return ""
    exe = shutil.which("codex")
    if not exe:
        return "it is not installed"
    with suppress(OSError, subprocess.TimeoutExpired):
        if subprocess.run([exe, "login", "status"], stdin=subprocess.DEVNULL, capture_output=True, timeout=30).returncode:
            return "it is signed out"
    return ""


def windows():
    return {"week" if m >= 10000 else f"{m // 60} hours": n for m, n in sorted(quota().items())}


def able(a, why=None):
    if why := why or gone(windows()):
        if os.environ.get("CODEX_THREAD_ID"):
            print(f"STOP: {why}. Do not start, write down where you are, tell the user.")
            return 3
        print(f"NO CODEX: {why}. Do not wait for it, do not start it. You do the job yourself, at the effort the table in delegation.md names. A review: a fresh chat or one helper that sees only request and result. Tell the user in one line.")
        return 3


def label(text):
    """A short name like research-read. No room for a sentence about somebody's project."""
    if not re.fullmatch(r"[A-Za-z0-9][\w.-]{0,39}", text):
        raise argparse.ArgumentTypeError("one short name, letters, digits, dot and dash only")
    return text


def num(row, key):
    v = row.get(key) if isinstance(row, dict) else None
    return v if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v < math.inf else None


def rows():
    """Every earlier job. A broken line is skipped, a wrong field in a good one counts as not known."""
    out = []
    for line in BOOK.read_text("utf-8", "replace").splitlines() if BOOK.exists() else []:
        with suppress(ValueError):
            r = json.loads(line)
            if isinstance(r, dict) and r.get("kind"):
                parts = [num(r, k) for k in ("new", "cached", "out")]
                out.append({**r, "agent": r.get("agent") or "codex", "tokens": None if None in parts else sum(parts)})  # only Codex was booked before 24/12
    return out


def span(a, key):
    """Lowest and highest so far, and what that rests on. Under three jobs of exactly this sort it is a guess and is called one."""
    def like(*same):
        return [num(r, key) for r in a.old if r.get("result") == "ok" and num(r, key) is not None and all(r.get(k) == getattr(a, k) for k in same)]
    got = like("kind", "agent", "model", "effort")
    if len(got) >= 3:
        return min(got), max(got), f"from {len(got)} earlier jobs like it"
    if got:
        return min(got) / 2, max(got) * 2, f"a rough guess, only {len(got)} like it so far"
    if key == "tokens" and a.guess:
        return *sorted(a.guess), "your own guess, never measured"
    got = like("kind", "agent", "model")
    if got:
        return min(got) / 2, max(got) * 2, f"a rough guess, from {len(got)} at another effort"
    got = like("agent", "model", "effort")
    if len(got) >= 3:
        return min(got), max(got), f"a rough guess, from {len(got)} jobs of other kinds"


def short(n):
    size, name = next((s for s in ((1e6, "M"), (1e3, "k")) if n >= s[0]), (1, ""))
    return f"{float(f'{n / size:.2g}'):g}{name}"  # two digits: more would look exact


def between(low, high, unit):
    if unit[0] == "%" and high < .1:
        return "under 0.1" + unit
    low, high = short(low), short(high)
    return (f"about {low}" if low == high else f"{low} to {high}") + unit


def forecast(a):
    """The line for the user, and the share of each window at worst."""
    said, high = {}, {}

    def tell(got, text):
        said.setdefault(got[2], []).append(text)

    for key, unit in (("tokens", " tokens"), ("credits", " credits")):
        if got := span(a, key):
            tell(got, between(got[0] * a.jobs, got[1] * a.jobs, unit))
            if key == "credits":
                tell(got, between(got[0] * a.jobs / WEEK, got[1] * a.jobs / WEEK, "% of the Codex week"))
                high["week"] = got[1] * a.jobs / WEEK
    for key, name in (("five", "five hours"), ("week", "week")):
        if a.agent != "codex" and (got := span(a, key)):
            tell(got, between(got[0] * a.jobs, got[1] * a.jobs, f"% of the {name}"))
            high[key] = got[1] * a.jobs
    if got := span(a, "seconds"):  # side by side, so not times the jobs
        low, up = max(1, round(got[0] / 60)), max(1, math.ceil(got[1] / 60))
        tell(got, f"{low} min" if low == up else f"{low} to {up} min")
    return "; ".join(f"{', '.join(texts)} ({why})" for why, texts in said.items()) + (". Tokens: not booked yet, say so" if said and not span(a, "tokens") else ""), high


def locked(do):
    BOOK.parent.mkdir(exist_ok=True)
    lock = BOOK.with_suffix(".lock")  # readers side by side end at the same moment
    for n in range(100):
        try:
            os.close(os.open(lock, os.O_CREAT | os.O_EXCL))
            break
        except FileExistsError:
            pass
        except PermissionError:  # just being deleted on Windows, or never writable: a sandbox
            if n > 9 and not lock.exists():
                raise
        time.sleep(.05)  # after 5 s its owner is dead: go on
    try:
        return do()
    finally:
        with suppress(OSError):
            lock.unlink()


def pending():
    with suppress(OSError, ValueError):
        d = json.loads(OPEN.read_text("utf-8"))
        return {k: v for k, v in d.items() if (num(v, "at") or 0) > time.time() - 2 * 86400}
    return {}


def before(a):
    a.old = rows()
    last = next((r for r in reversed(a.old) if (r["kind"], r["agent"]) == (a.kind, a.agent)), {"model": "gpt-6.3-astra", "effort": "xhigh"} if a.agent == "codex" else {})
    a.model, a.effort = a.model or last.get("model"), a.effort or last.get("effort")
    line, high = forecast(a)
    failed = sum(r.get("result") == "fail" for r in a.old if (r["kind"], r["agent"]) == (a.kind, a.agent))
    print(f"{a.kind}: {a.agent} {a.model or '?'} {a.effort or '?'}" + (f", {a.jobs} side by side" if a.jobs > 1 else "") + (f", {failed} failed so far" if failed else ""))
    print(f"FORECAST: {line}" if line else "FORECAST: never measured here. Give your own rough range in tokens, --guess LOW HIGH, and call it a guess")
    used = {}
    if a.agent == "codex":
        left = windows()
        print("Codex used: " + ", ".join(f"{k} {n:g}% ({100 - n:g}% left)" for k, n in left.items()) if left else "Codex quota unknown")
        used = {k: n for k, n in left.items() if k == "week"}
        if why := gone(left):
            return able(a, why)
    elif a.used:
        used = dict(zip(("five", "week"), a.used))
        print(f"{a.agent} used: 5 hours {a.used[0]:g}% ({100 - a.used[0]:g}% left), week {a.used[1]:g}% ({100 - a.used[1]:g}% left)")
    elif a.agent == "antigravity":
        print("Antigravity quota: ask `agy usage` (it says what is LEFT) or its settings page, then once more with --used FIVE WEEK. Neither there: say the quota is unknown. Not tried by us.")
    elif a.agent == "claude":
        print("Gọi get_usage trước, rồi chạy lại lệnh này với --used FIVE WEEK.")
        return
    else:
        print(f"{a.agent}: quota unknown here, say so")
    low, up = (span(a, "tokens") or (None, None))[:2]
    note = {"at": time.time(), "low": low, "high": up, **used}
    try:
        locked(lambda: OPEN.write_text(json.dumps({**pending(), f"{a.agent} {a.kind} {CHAT}": note}), "utf-8"))
    except OSError:
        print(f"{BOOK.parent} is not writable from here (a sandbox): run the line below outside it, with --seconds, once the user allows it.")
    print(f"When it is done: cost.py after {a.kind} --agent {a.agent} --model {a.model or 'M'} --effort {a.effort or 'E'} --result ok (or fail)")
    over = [f"{used[k] + high.get(k, 0):.0f}% of the {'week' if k == 'week' else 'five hours'}, the line is {stop:g}%" for k, stop in ((k, raised(n) if k == "week" else n) for k, n in LINE.get(a.agent, {"five": FULL, "week": FULL}).items()) if k in used and used[k] + high.get(k, 0) > stop]
    if over and not os.environ.get("COST_OK"):
        print(f"OVER: this may end at {' and '.join(over)}. Not started. Ask the user: a smaller way (fewer screens, lower effort, in parts), with what is lost by it, or wait. Only their yes to this very job: COST_OK=1 in front. They let the whole week be used up (“sài hết đi”): COST_LINE=97 in front of every job, no more questions.")
        return 3
    print("NOW one line of the forecast to the user, in their words: tokens, share, minutes, what it rests on. No question, just start. Not for a small fix.")


def count(use):
    """New, cached and out. Codex and Antigravity count the cached ones into the input, Claude beside it."""
    n = lambda k: num(use, k) or 0
    if "cache_read_input_tokens" in use:
        return n("input_tokens") + n("cache_creation_input_tokens"), n("cache_read_input_tokens"), n("output_tokens")
    hit = n("cached_input_tokens") or n("cache_read_tokens")
    return max(0, n("input_tokens") - hit), hit, n("output_tokens")


def logged(log):
    """The last usage block of a log: codex exec --json, claude -p or agy -p with --output-format json or stream-json."""
    text, use = Path(log).read_text("utf-8", "replace"), None
    for part in (text, *text.splitlines()):
        with suppress(ValueError):
            d = json.loads(part)
            for d in (d, d.get("result")) if isinstance(d, dict) else ():
                if isinstance(d, dict) and isinstance(d.get("usage"), dict) and num(d["usage"], "input_tokens") is not None:
                    use = d["usage"]
    return count(use) if use else None


def own(agent, since):
    """What this very chat used since then, from its own record on this disk. Only the usage numbers are taken, no text."""
    if not CHAT or not since:
        return None
    home, turns, first, last = Path.home(), {}, (0, 0, 0), None
    place = home / ".codex/sessions" if agent == "codex" else Path(os.environ.get("CLAUDE_CONFIG_DIR") or home / ".claude") / "projects"
    for file in place.glob(f"**/*{CHAT}.jsonl" if agent == "codex" else f"*/{CHAT}.jsonl"):
        with file.open(encoding="utf-8", errors="replace") as f:
            for line in f:
                if '_tokens"' not in line:
                    continue
                with suppress(ValueError, KeyError, TypeError, AttributeError):
                    d = json.loads(line)
                    late = dt.datetime.fromisoformat(d["timestamp"].replace("Z", "+00:00")).timestamp() >= since
                    if agent == "codex":  # one running total
                        now = count(d["payload"]["info"]["total_token_usage"])
                        if late:
                            last = now
                        else:
                            first = now
                    elif late:  # one answer stands there several times
                        turns[d["message"]["id"]] = count(d["message"]["usage"])
    if agent == "codex":
        return tuple(max(0, b - a) for a, b in zip(first, last)) if last else None
    return tuple(map(sum, zip(*turns.values()))) or None


def credits(use, model, tier):
    if not use or model not in PRICE:
        return None
    n = sum(a * b for a, b in zip(use, PRICE[model])) / 1e6
    # Fast counts as Standard on our plan until the end of 2026, then double
    return round(n * (2 if tier == "priority" and dt.date.today() >= dt.date(2027, 1, 1) else 1), 3)


def after(a):
    note = pending().get(f"{a.agent} {a.kind} {CHAT}", {})
    use = logged(a.log) if a.log else own(a.agent, num(note, "at")) if a.credits is None and a.agent in ("codex", "claude") else None
    n = a.credits if a.credits is not None else credits(use, a.model, a.tier) if a.agent == "codex" else None
    if a.seconds is None:
        a.seconds = round(time.time() - note["at"]) if num(note, "at") else None
    row = dict(date=str(dt.date.today()), kind=a.kind, agent=a.agent, model=a.model, effort=a.effort, credits=n, seconds=a.seconds, result=a.result)
    row.update(zip(("new", "cached", "out"), use or ()))
    for k, now in zip(("five", "week"), a.used or ()):  # a window that began anew meanwhile says nothing
        if num(note, k) is not None and now >= note[k]:
            row[k] = round(now - note[k], 2)

    def add():
        whole = not BOOK.exists() or BOOK.read_bytes()[-1:] in (b"", b"\n")  # a line that was cut off must not swallow this one
        with BOOK.open("a", encoding="utf-8") as f:
            f.write(("" if whole else "\n") + json.dumps(row) + "\n")
    try:
        locked(add)
        shut = ""
    except OSError:
        shut = f"NOT BOOKED: {BOOK.parent} is not writable from here (a sandbox). Run this very line outside it once the user allows it."
    told = [f"{short(sum(use))} tokens, {short(use[1])} of them only read again" if use else "tokens unknown"]
    told += [f"{n:g} credits, {short(n / WEEK)}% of the Codex week"] if n is not None else ["? credits"] if a.agent == "codex" else []
    told += [f"{row[k]:g}% of the {name}" for k, name in (("five", "five hours"), ("week", "week")) if k in row]
    told += [f"{a.seconds:g} s"] if a.seconds is not None else []
    print(f"{a.kind}: {a.agent} {a.model} {a.effort}, {', '.join(told)}, {a.result}")
    low, high = num(note, "low"), num(note, "high")
    if use and high is not None:
        print(f"Forecast was {between(low, high, ' tokens')}: {'below' if sum(use) < low else 'above' if sum(use) > high else 'inside'}. To the user in one line, the real number beside the forecast.")
    if shut:
        print(shut)
        return 1


def main():
    cli = argparse.ArgumentParser(prog="cost.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    todo = cli.add_subparsers(required=True)
    p = todo.add_parser("before")
    p.add_argument("kind", type=label)
    p.add_argument("--agent", type=label, default="codex")
    p.add_argument("--model", type=label)
    p.add_argument("--effort", type=label)
    p.add_argument("--jobs", type=int, default=1, help="so many of them side by side")
    p.add_argument("--guess", type=float, nargs=2, metavar=("LOW", "HIGH"), help="tokens, used only while nothing is measured")
    p.add_argument("--used", type=float, nargs=2, metavar=("FIVE", "WEEK"), help="percent used now, from get_usage or the app")
    p.set_defaults(run=before)
    todo.add_parser("able").set_defaults(run=able)
    p = todo.add_parser("after")
    p.add_argument("kind", type=label)
    p.add_argument("--agent", type=label, default="codex")
    p.add_argument("--model", type=label, required=True)
    p.add_argument("--effort", type=label, required=True)
    p.add_argument("--seconds", type=float, help="without it: since before")
    p.add_argument("--result", choices=("ok", "fail"), required=True)
    p.add_argument("--log", help="OUT.txt.log of astra.sh, or what claude -p or agy -p printed as JSON. Without it: this chat's own numbers since before")
    p.add_argument("--credits", type=float)
    p.add_argument("--used", type=float, nargs=2, metavar=("FIVE", "WEEK"))
    p.add_argument("--tier", default="priority")
    p.set_defaults(run=after)
    a = cli.parse_args()
    sys.exit(a.run(a))


if __name__ == "__main__":
    main()

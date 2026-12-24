"""ledger.py: what was read once, asked again without the web. One file for all projects: ~/.mega-cook/ledger.jsonl"""
import argparse
import datetime as dt
import hashlib
import html
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager, suppress
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

try:
    import msvcrt
except ImportError:  # not Windows
    import fcntl

BOOK = Path.home() / ".mega-cook/ledger.jsonl"
NEEDED = ("url", "claim", "how", "read")
FIELDS = (*NEEDED, "title", "date", "quote", "measured_by", "trust", "used_in", "verdict", "check_again")
HOW = {"page": "whole page read", "abstract": "abstract only", "snippet": "search snippet only"}
STOP = set("a an and are as at be by did do does for from how in is it many much of on or that the this to was were what when which who why with "
           "ai bao cai co gi khi khong la nao nhieu the thi va".split())
TODAY = dt.date.today()
PDF = shutil.which("pdftotext") or next((p for p in ("C:/Program Files/Git/ucrt64/bin/pdftotext.exe", "C:/Program Files/Git/mingw64/bin/pdftotext.exe") if os.path.exists(p)), "")  # Git brings one along


def fold(text):
    text = unicodedata.normalize("NFKD", text.lower().replace("đ", "d"))
    return "".join(c for c in text if not unicodedata.combining(c))


def words(text):
    return re.findall(r"\w+(?:\.\d+)*", fold(text))


def load():
    """Rows as dicts. A line that cannot be read stays as text, so saving never throws it away."""
    out = []
    for line in BOOK.read_text("utf-8-sig").split("\n") if BOOK.exists() else []:
        row = None
        with suppress(ValueError):
            row = json.loads(line)
        if line.strip():
            out.append(row if isinstance(row, dict) and {"id", *NEEDED} <= row.keys() else line)
    return out


def good(book):
    return [r for r in book if isinstance(r, dict)]


@contextmanager
def writing():
    """Load, change, save as one step: Claude and Codex may write at the same moment."""
    BOOK.parent.mkdir(exist_ok=True)
    lock, end = BOOK.with_suffix(".lock"), time.time() + 20
    try:
        held = lock.open("a+")  # the system lets go when the owner ends, so a writer that only slept is never overtaken
    except OSError:
        sys.exit(f"ledger.py: {BOOK.parent} is not writable from here (a sandbox), nothing stored. Run this very line outside it once the user allows it.")
    while True:
        try:
            held.seek(0)
            msvcrt.locking(held.fileno(), msvcrt.LK_NBLCK, 1) if os.name == "nt" else fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
            break
        except OSError:
            if time.time() > end:
                held.close()
                sys.exit(f"ledger.py: another program holds {lock}, nothing written")
            time.sleep(.05)
    try:
        book = load()
        yield book
        new = BOOK.with_suffix(".new")
        new.write_text("".join((r if isinstance(r, str) else json.dumps(r, ensure_ascii=False)) + "\n" for r in book), "utf-8")
        for left in range(40, -1, -1):
            try:
                os.replace(new, BOOK)
                break
            except PermissionError:  # Windows: someone is reading it right now
                if not left:
                    raise
                time.sleep(.05)
    finally:
        held.seek(0)
        if os.name == "nt":
            msvcrt.locking(held.fileno(), msvcrt.LK_UNLCK, 1)
        held.close()


def fault(row):
    if not isinstance(row, dict):
        return "not a JSON object"
    if lost := [f for f in NEEDED if not str(row.get(f) or "").strip()]:
        return "no " + ", ".join(lost)
    if odd := sorted(row.keys() - {*FIELDS, "id", "seen"}):
        return f"unknown field {', '.join(odd)} (known: {', '.join(FIELDS)})"
    if odd := [f for f, v in row.items() if v is not None and not isinstance(v, str)]:
        return f"{', '.join(odd)} must be text"
    if not re.match(r"(https?|file)://", row["url"]):
        return "url must start with http://, https:// or file://"
    if re.search(r"^\w+://[^/?#]*@|[?&#](?:[^=&]*(?:signature|token|secret|passw|credential|api_?key|session)[^=&]*|sig|key|auth)=", row["url"], re.I):
        return "the link carries a password or a private key, give the public one"
    if row["how"] not in HOW:
        return "how must be page, abstract or snippet"
    try:
        dt.date.fromisoformat(row["read"])
    except ValueError:
        return "read must be a day like 2026-12-23"
    if len((row.get("quote") or "").split()) > 15:
        return "quote is over 15 words"
    if not re.fullmatch(r"never|when used|\d+ days", row.get("check_again") or "never"):
        return "check_again must be never, when used, or like 30 days"


def recheck(url):
    if re.search(r"arxiv|\.pdf|/pdf/|doi\.org", url):
        return "never"
    return "when used" if re.match(r"https?://github\.com/", url) else "30 days"


def add(args):
    try:
        text = Path(args.file).read_text("utf-8-sig") if args.file else sys.stdin.read().lstrip("\ufeff")
    except (OSError, UnicodeDecodeError) as e:
        sys.exit(f"ledger.py: {e}")
    fresh, refused = [], 0
    for n, line in enumerate(text.split("\n"), 1):
        if not line.strip():
            continue
        try:
            row = json.loads(line)
            why = fault(row)
        except ValueError:
            why = "not JSON"
        if why:
            refused += 1
            print(f"REFUSED line {n}: {why}")
            continue
        row = {k: row[k].strip() for k in FIELDS if row.get(k)}  # id and seen are ours to write
        key = row["url"].rstrip("/") + "\n" + " ".join(row["claim"].lower().split())
        row.setdefault("check_again", recheck(row["url"]))
        fresh.append({"id": hashlib.sha256(key.encode()).hexdigest()[:8], **row})
    if not fresh and not refused:
        sys.exit("ledger.py: nothing to add")
    stored = 0
    if fresh:
        with writing() as book:
            known = {r["id"]: r for r in good(book)}
            for i in args.replaces + args.against:
                if i not in known:
                    sys.exit(f"ledger.py: no row {i}, nothing written")
            for row in fresh:
                if row["id"] not in known:
                    book.append(row)
                    known[row["id"]] = row
                    stored += 1
                old = known[row["id"]]
                if row.get("quote") and row["quote"] != old.get("quote") and not old.get("seen", "").startswith("ok"):
                    old.update({k: v for k, v in row.items() if k in ("quote", "title", "date", "how", "measured_by")})  # a better proof for a claim that had none, check looks again
                    old.pop("seen", None)
                row = old
                for field, ids in (("replaces", args.replaces), ("against", args.against)):
                    if ids:
                        row[field] = sorted({*row.get(field, []), *ids} - {row["id"]})
                if args.replaces:  # the newest word wins, else both would hide each other
                    for r in known.values():
                        if row["id"] in r.get("replaces", []):
                            r["replaces"].remove(row["id"])
    print(f"stored {stored}, already there {len(fresh) - stored}, refused {refused}"
          + (f": {' '.join(r['id'] for r in fresh)}" if 0 < len(fresh) <= 8 else ""))
    return refused > 0


def hidden(rows):
    return {i: r["id"] for r in rows for i in r.get("replaces", [])}


def due(row):
    """Read or last seen too long ago. A repo is checked when used, a paper never."""
    limit = re.match(r"\d+", row.get("check_again", ""))
    last = max([row["read"], *re.findall(r"^ok (\S+)", row.get("seen", ""))])
    return bool(limit) and dt.date.fromisoformat(last) + dt.timedelta(int(limit[0])) < TODAY


def same(a, b):
    return a == b or (min(len(a), len(b)) >= 4 and abs(len(a) - len(b)) <= 3 and (a.startswith(b) or b.startswith(a)))


def find(args):
    rows = good(load())
    gone = hidden(rows)
    asked = set(words(args.words))
    asked = asked - STOP or asked
    inside = {r["id"]: set(words(" ".join(r.get(f) or "" for f in ("claim", "title", "quote", "url", "used_in")))) for r in rows}
    has = {i: {q for q in asked if any(same(q, w) for w in own)} for i, own in inside.items()}
    count = Counter(q for got in has.values() for q in got)
    worth = {q: math.log(1 + len(rows) / (1 + count[q])) for q in asked}
    full = sum(worth.values())
    score = {i: sum(worth[q] for q in got) / full for i, got in has.items()} if full else {}
    best = sorted((r for r in rows if score.get(r["id"], 0) >= .5), key=lambda r: (-round(score[r["id"]], 2), r.get("seen", "").startswith(("no", "dead")), r["id"]))
    shown = [r for r in best if args.all or r["id"] not in gone]
    foes = {r["id"]: set(r.get("against", [])) for r in rows}
    order = []
    for r in shown:
        order += [x for x in [r, *(f for f in rows if (f["id"] in foes[r["id"]] or r["id"] in foes[f["id"]]) and (args.all or f["id"] not in gone))] if x not in order]
    first = {r["id"] for r in order[:8]}  # what speaks against a row shown is shown too, limit or not
    show = [r for n, r in enumerate(order) if n < 8 or foes[r["id"]] & first or any(r["id"] in foes[i] for i in first)]
    for r in show:
        print(f"[{r['id']}] {r['claim']}")
        if r.get("quote"):
            print(f'  "{r["quote"]}"')
        seen = {"ok": "quote seen on the page", "no": "QUOTE NOT ON THE PAGE", "dead": "DEAD LINK"}.get(r.get("seen", "").split(" ")[0])
        foe = [f for f in foes if f in foes[r["id"]] or r["id"] in foes[f]]
        print("  " + " | ".join(filter(None, [r["url"], r.get("date"), f"read {r['read']}, {HOW[r['how']]}", seen, r.get("measured_by") and f"measured by {r['measured_by']}",
              r.get("trust") and f"trust {r['trust']}", foe and "SPEAKS AGAINST " + " ".join(foe), r["id"] in gone and f"REPLACED by {gone[r['id']]}",
              (due(r) or r.get("check_again") == "when used") and "check before use"])))
        if r.get("verdict"):
            print(f"  verdict: {r['verdict']}")
    if not order:  # never pass a half match off as an answer
        near = sorted((r for r in rows if score.get(r["id"], 0) >= .25 and r["id"] not in gone), key=lambda r: -score[r["id"]])[:3]
        for r in near:
            print(f"not a clear match: [{r['id']}] {r['claim'][:120]} | {r['url']}")
    old = len(best) - len(shown)
    print(f"{len(show)} of {len(order)} rows" + (f", {old} replaced hidden (--all)" if old else "") if order else
          "nothing about that" + (f", but {old} replaced (--all)" if old else "") + ". Try other words, English and Vietnamese, before the web")


def norm(text):
    text = html.unescape(re.sub(r"<(?:/?[a-zA-Z]|!)[^<>]*>", " ", re.sub(r"(?s)<(script|style)[^>]*>.*?</\1>", " ", text)))
    text = fold(text.replace("\\times", " ").replace("≠", "!="))
    # Keep the sign of a number even when the page puts a space between them.
    text = re.sub(r"<\s*=", "≤", re.sub(r">\s*=", "≥", text)).replace("−", "-").replace("–", "-")
    money = "".join(c for c in set(text) if unicodedata.category(c) == "Sc")
    text = re.sub(rf"!(?!\s*=)|-(?!\s*[{money}$]?\s*\d)", " ", text)  # “99.000₫!” and “99.000₫ - mua ngay” are that price
    signs = r"[!<>=≤≥+~\-" + money + "]"
    run = rf"{signs}(?:\s*{signs})*"
    text = re.sub(rf"(?<=\d)\s*{run}|{run}(?=\s*\d)", lambda m: " " + "".join(f"sign{ord(c)}" for c in m[0] if not c.isspace()) + " ", text)
    return " ".join(re.sub(r"[^\w%.]+|\.(?!\d)|_", " ", text).split())


def places(url):
    """The page itself, then where the same text is easier to read."""
    yield url
    if m := re.match(r"https?://github\.com/([^/]+/[^/#?]+)/?$", url):
        yield f"https://raw.githubusercontent.com/{m[1]}/HEAD/README.md"
    if m := re.match(r"https?://github\.com/([^/]+/[^/]+)/blob/([^?#]+)", url):
        yield f"https://raw.githubusercontent.com/{m[1]}/{m[2]}"
    if m := re.search(r"/(?:abs|pdf)/(\d{4}\.\d{5})", url):
        yield f"https://arxiv.org/html/{m[1]}"
        yield f"https://arxiv.org/abs/{m[1]}"
    if re.match(r"https://(code\.claude|platform\.claude|developers\.openai)\.com/", url):
        yield url.split("#")[0].rstrip("/") + ".md"


def visit(url):
    """(texts, state): state is dead only when the page itself is gone, not when it is slow or refuses us."""
    texts, state = [], ""
    for n, u in enumerate(places(url)):
        try:
            with urlopen(Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=25) as r:
                body = r.read(6_000_000)
            if not body.startswith(b"%PDF"):
                texts.append(norm(body.decode("utf-8", "replace")))
            elif PDF:  # words cut at the end of a line are joined again
                with tempfile.TemporaryDirectory() as box:
                    Path(box, "a.pdf").write_bytes(body)
                    env = {k: v for k, v in os.environ.items() if k not in ("HOME", "USERPROFILE")}  # it crashes when they name a folder that is not a real home
                    out = subprocess.run([PDF, "-enc", "UTF-8", str(Path(box, "a.pdf")), "-"], capture_output=True, timeout=60, env=env).stdout
                if out.strip():
                    texts.append(norm(re.sub(r"-\r?\n", "", out.decode("utf-8", "replace"))))
        except Exception as e:  # one bad page must not stop the others
            if not n:
                lost = isinstance(e, HTTPError) and e.code in (404, 410) or isinstance(e, URLError) and isinstance(e.reason, FileNotFoundError)
                state = "dead" if lost else str(e)[:60] or type(e).__name__
    return texts, state


def repo(name):
    try:
        with urlopen(Request("https://api.github.com/repos/" + name, headers={"User-Agent": "Mozilla/5.0"}), timeout=20) as r:
            d = json.load(r)
        return f"repo {name}: licence {(d.get('license') or {}).get('spdx_id') or 'NONE'}, last push {d['pushed_at'][:10]}" + (", ARCHIVED" if d["archived"] else "")
    except Exception as e:
        return f"repo {name}: GitHub says {str(e)[:60]}"


def check(args):
    rows = good(load())
    if lost := set(args.ids) - {r["id"] for r in rows}:
        sys.exit(f"ledger.py: no row {' '.join(sorted(lost))}")
    gone = hidden(rows)
    rows = [r for r in rows if (r["id"] in args.ids if args.ids else r["id"] not in gone)]
    urls = sorted({r["url"] for r in rows})
    repos = {m[1].removesuffix(".git").lower(): m[1].removesuffix(".git") for u in urls if (m := re.match(r"https?://github\.com/((?!orgs/|topics/)[\w.-]+/[\w.-]+)", u))}
    with ThreadPoolExecutor(8) as pool:
        pages = dict(zip(urls, pool.map(visit, urls)))
        facts = list(pool.map(repo, repos.values()))
    seen, count = {}, Counter()
    for r in rows:
        texts, state = pages[r["url"]]
        quote = norm(r.get("quote", ""))
        if state == "dead":  # a copy elsewhere does not help whoever opens this link
            now = "dead"
        elif quote and any(f" {quote} " in f" {t} " for t in texts):
            now = "ok"
        elif state or not texts:
            now = ""  # not judged, what was seen earlier stays
        else:
            now = "no" if quote else "open"
        count[now or "not opened"] += 1
        if now:
            seen[r["id"]] = r.get("quote"), f"{now} {TODAY}"
        if now in ("no", "dead", "") or args.ids:
            said = {"no": f'quote not on the page: "{r.get("quote")}"', "": "not opened now, " + (state or "PDF, cannot be read here"), "open": "page opens, the row has no quote"}
            print(f"[{r['id']}] {said.get(now, now)} | {r['url']}")
    if seen:
        with writing() as book:
            for r in good(book):
                if r["id"] in seen and seen[r["id"]][0] == r.get("quote"):  # not when the quote was replaced meanwhile
                    r["seen"] = seen[r["id"]][1]
    print(*facts, ", ".join(f"{k} {n}" for k, n in count.most_common()) or "nothing to check", sep="\n")
    return bool(count["no"] or count["dead"])


def stats(args):
    book = load()
    rows, gone = good(book), hidden(good(book))
    print(f"{len(rows)} rows, {len(gone)} replaced" + (f", {len(book) - len(rows)} broken lines" if len(book) > len(rows) else "") + f" | {BOOK}")
    for name, kind in (("how", lambda r: r["how"]), ("trust", lambda r: r.get("trust", "not judged")), ("seen", lambda r: r.get("seen", "unchecked").split()[0])):
        print(f"{name}: " + ", ".join(f"{k} {n}" for k, n in Counter(map(kind, rows)).most_common()))
    late = [r for r in rows if r["id"] not in gone and due(r)]
    print(f"due for a new check: {len(late)}", *(f"[{r['id']}] {r['claim'][:80]}" for r in late), sep="\n")


def main():
    for stream in (sys.stdin, sys.stdout):
        stream.reconfigure(encoding="utf-8")
    cli = argparse.ArgumentParser(prog="ledger.py", description=__doc__)
    todo = cli.add_subparsers(required=True)
    p = todo.add_parser("add", help="store rows, one JSON object a line, from FILE or stdin. Needed: " + ", ".join(NEEDED) + ". Also: " + ", ".join(FIELDS[4:]))
    p.add_argument("file", nargs="?")
    p.add_argument("--replaces", metavar="ID", action="append", default=[], help="hide this older row")
    p.add_argument("--against", metavar="ID", action="append", default=[], help="this row says the opposite, show both")
    p.set_defaults(run=add)
    p = todo.add_parser("find", help="at most 8 rows about these words")
    p.add_argument("words")
    p.add_argument("--all", action="store_true", help="replaced rows too")
    p.set_defaults(run=find)
    p = todo.add_parser("check", help="open the pages again, look for the quotes, licence and last push of repos")
    p.add_argument("ids", nargs="*", metavar="ID")
    p.set_defaults(run=check)
    todo.add_parser("stats", help="how the rows were read, how far they are trusted, what is due").set_defaults(run=stats)
    args = cli.parse_args()
    sys.exit(bool(args.run(args)))


if __name__ == "__main__":
    main()

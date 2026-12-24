"""Check scripts/ledger.py on a throwaway home and a local page, no web: python tests/ledger.py"""
import json, os, shutil, subprocess, sys, tempfile, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

TOOL = Path(__file__).resolve().parents[1] / "scripts/ledger.py"
PAGE = "<p>Reading side by side was <b>34</b>–53% faster.</p><p>Growth was -15% that year.</p><p>Đọc song song thì nhanh hơn.</p>"
PAGE += "<p>p95 &lt;200 ms, p99 ≥ 300 ms. Price $5 or 7 €. Up + 5. About ~20. From 10 &lt; x &lt;= 30. Bánh chỉ 99.000₫! Mua ngay. Trà chỉ 88.000₫ - còn hàng.</p>"
PAGE += "<p>Profit -$5. x &lt; -5. y ≠ 5. z != 5.</p>"
bad = []


def need(ok, why):
    if not ok:
        bad.append(why)


def paper():
    """The smallest PDF with one sentence, cut at the end of a line."""
    text = b"BT /F1 12 Tf 50 700 Td (Spot checks missed twenty chan-) Tj 0 -14 Td (ges in the layout) Tj ET"
    parts = [b"<</Type/Catalog/Pages 2 0 R>>", b"<</Type/Pages/Kids[3 0 R]/Count 1>>", b"<</Type/Page/Parent 2 0 R/MediaBox[0 0 600 800]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
             b"<</Length %d>>stream\n%s\nendstream" % (len(text), text), b"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"]
    out, at = b"%PDF-1.4\n", []
    for n, p in enumerate(parts, 1):
        at.append(len(out))
        out += b"%d 0 obj%s endobj\n" % (n, p)
    return out + b"xref\n0 6\n0000000000 65535 f \n" + b"".join(b"%010d 00000 n \n" % a for a in at) + b"trailer<</Size 6/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF" % len(out)


class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response({"/gone": 404, "/busy": 503}.get(self.path, 200))
        self.end_headers()
        self.wfile.write(paper() if self.path == "/paper" else PAGE.encode())

    def log_message(self, *a):
        pass


web = ThreadingHTTPServer(("127.0.0.1", 0), Site)
threading.Thread(target=web.serve_forever, daemon=True).start()
site = f"http://127.0.0.1:{web.server_port}"

with tempfile.TemporaryDirectory() as home:
    env = {**os.environ, "HOME": home, "USERPROFILE": home}
    book = Path(home, ".mega-cook/ledger.jsonl")
    cmd = lambda *a: [sys.executable, "-I", "-B", "-X", "utf8", str(TOOL), *a]

    def run(*a, put=None):
        got = subprocess.run(cmd(*a), input=put, env=env, capture_output=True, encoding="utf-8", timeout=60)
        return got.returncode, got.stdout + got.stderr

    def add(text, *more, **fields):
        row = {"url": site + "/", "claim": text, "how": "page", "read": "2026-12-23", **fields}
        return run("add", *more, put=json.dumps({k: v for k, v in row.items() if v}, ensure_ascii=False))

    rows = lambda: [json.loads(x) for x in book.read_text(encoding="utf-8").split("\n") if x.startswith("{")]
    ident = lambda claim: next(r["id"] for r in rows() if r["claim"] == claim)

    need(run("find", "anything")[0] == 0, "an empty ledger is an error")
    for field in ("url", "claim", "how", "read"):
        code, text = add("x", **{field: None})
        need(code and "REFUSED" in text and field in text and not book.exists(), f"a row without {field} is stored")
    need(add("x", how="heard")[0] and add("x", read="yesterday")[0] and add("x", quote="a " * 16)[0], "a wrong how, date or a long quote is stored")

    fast = "Side by side reading is 34 to 53% faster than one by one"
    add(fast, quote="side was 34-53% faster")
    need(add(fast)[0] == 0 and len(rows()) == 1, "a double row is stored twice or called an error")
    need(run("add", "no-such.jsonl")[0], "a missing file passes as done")

    add("Astra thinks deepest at level high")
    old = ident("Astra thinks deepest at level high")
    need(add("Astra thinks deepest at max", "--replaces", "ffffffff")[0] and len(rows()) == 2, "an unknown id is replaced")
    add("Astra thinks deepest at max", "--replaces", old)
    text = run("find", "Astra deepest")[1]
    need("at max" in text and "level high" not in text, "a replaced row is not hidden")
    need("level high" in run("find", "Astra deepest", "--all")[1], "--all does not show the replaced row")
    add("Astra thinks deepest at level high", "--replaces", ident("Astra thinks deepest at max"))
    text = run("find", "Astra deepest")[1]
    need("level high" in text and "at max" not in text, "two rows that replace each other are both hidden")

    add("Tiếng Việt tốn gấp 1,44 lần tiếng Anh")
    need(all("1,44" in run("find", q)[1] for q in ("tiếng Việt", "tieng viet", "TIẾNG VIỆT")), "Vietnamese is not found with and without marks")
    need("1,44" not in run("find", "quantum chemistry")[1], "a question nobody answered gets an answer")

    text = run("find", "Astra soufflé")[1]
    need("not a clear match" in text and "\n[" not in "\n" + text, "a half match looks like an answer, or is not mentioned")

    add("Teams of helpers beat one strong agent")
    add("At equal cost nothing is won", "--against", ident("Teams of helpers beat one strong agent"))
    text = run("find", "teams of helpers")[1]
    need("nothing is won" in text, "the opposing row is left out")
    for i in range(12):
        add(f"Crowded topic number {i}")
    need(run("find", "crowded topic")[1].count("Crowded topic") == 8, "find does not stop at 8 rows")

    wrong, gone, busy, viet = "wrong quote", "gone page", "busy page", "vietnamese quote"
    add(wrong, quote="side was 99% faster")
    add(gone, url=site + "/gone", quote="34")
    add(busy, url=site + "/busy", quote="34")
    add(viet, quote="đọc song song thì nhanh hơn")
    add("pdf page", url=site + "/paper", quote="missed twenty changes in the layout")
    before = rows()
    code, text = run("check")
    seen = {r["claim"]: r.get("seen", "").split(" ")[0] for r in rows()}
    need(code == 1 and ident(wrong) in text and seen[wrong] == "no", "a wrong quote is not reported")
    need(seen[fast] == seen[viet] == "ok" and ident(fast) not in text, "a right quote is not found")
    need(seen["pdf page"] == ("ok" if shutil.which("pdftotext") or list(Path("C:/Program Files/Git").glob("*64/bin/pdftotext.exe")) else ""), "a quote in a PDF is not found")
    need(seen[gone] == "dead" and ident(gone) in text, "a dead link is not reported")
    need(seen[busy] == "" and ident(busy) in text, "a page that did not answer now is judged")
    add(wrong, quote="side was 34")
    add(fast, quote="something else")
    need(run("check", ident(wrong), ident(fast))[0] == 0, "a claim cannot get a better quote, or a proven one loses its own")
    add(wrong, quote="side was 34")
    before = [{**r, "quote": "side was 34"} if r["claim"] == wrong else r for r in before]
    plain = lambda rs: [{k: v for k, v in r.items() if k != "seen"} for r in rs]
    need(plain(before) == plain(rows()), "check changes more than seen")
    need(run("check", ident(fast))[0] == 0 and run("check", "ffffffff")[0], "check does not keep to the ids it was given")

    add("growth up", quote="growth was +15%")
    add("growth down", quote="growth was -15%")
    run("check", ident("growth up"), ident("growth down"))
    seen = {r["claim"]: r.get("seen", "").split(" ")[0] for r in rows()}
    need((seen["growth up"], seen["growth down"]) == ("no", "ok"), "a quote with the opposite sign passes")

    right = ["p95 < 200 ms", "p99 >=300 ms", "Price $ 5", "7€", "Up +5", "About ~ 20", "10 < x ≤ 30"]
    wrong_sign = ["p95 > 200 ms", "p99 > 300 ms", "Price €5", "7₫", "Up 5", "About 20", "10 > x <= 30"]
    right += ["profit - $ 5", "x <-5", "y ≠5", "z ! =5", "Bánh chỉ 99.000₫", "Trà chỉ 88.000₫"]
    wrong_sign += ["profit +$5", "x > -5", "y = 5", "z = 5", "= 5"]
    for i, quote in enumerate(right + wrong_sign):
        add(f"sign {i}", quote=quote)
    run("check", *(ident(f"sign {i}") for i in range(len(right + wrong_sign))))
    for r in rows():
        if r["claim"].startswith("sign "):
            need(r["seen"].split()[0] == ("ok" if r["quote"] in right else "no"), f'wrong sign verdict for {r["quote"]}')

    count = len(rows())
    add("one line\u2028still the same claim")
    add("the next row")
    need(len(rows()) == count + 2 and "still the same" in run("find", "same claim still")[1], "a line separator inside a claim breaks its row")
    for private in ("https://a.example/x?signature=abc", "https://me:secret@a.example/x", "https://a.example/x?access_token=abc"):
        need(add("private link", url=private)[0], f"a private link is stored: {private}")

    last = [add(f"Packed shelf number {i}") for i in range(8)] and sorted(r["id"] for r in rows() if r["claim"].startswith("Packed"))[-1]
    add("Nothing of the kind", "--against", last)
    text = run("find", "packed shelf")[1]
    need(f"[{last}]" not in text or "Nothing of the kind" in text, "the limit of 8 hides what speaks against a row it shows")

    slow = subprocess.Popen([sys.executable, "-X", "utf8", "-c", "import sys, time; sys.path.insert(0, sys.argv[1]); import ledger\nwith ledger.writing() as b: print('in', flush=True); time.sleep(3); b.append('from the slow one')", str(TOOL.parent)], env=env, stdout=subprocess.PIPE)
    slow.stdout.readline()
    os.utime(book.with_suffix(".lock"), (1, 1))  # as if it had been asleep for a long time
    add("written meanwhile")
    slow.wait(30)
    need("from the slow one" in book.read_text("utf-8") and any(r["claim"] == "written meanwhile" for r in rows()), "a writer that slept loses another one's row")

    add("Price of Fast is 2x", read="2020-01-01")
    add("An old paper", url="https://arxiv.org/abs/2001.00001", read="2020-01-01")
    text = run("stats")[1]
    need(ident("Price of Fast is 2x") in text and ident("An old paper") not in text, "stats does not know what is due")

    with book.open("a", encoding="utf-8") as f:
        f.write('half a li')
    many = [subprocess.Popen(cmd("add"), stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, env=env) for _ in range(6)]
    count = len(rows())
    for i, p in enumerate(many):
        p.stdin.write(json.dumps({"url": site, "claim": f"at once {i}", "how": "page", "read": "2026-12-23"}).encode())
        p.stdin.close()
    need(not any([p.wait(60) for p in many]) and len(rows()) == count + 6, "rows written at the same time are lost")
    need("half a li" in book.read_text(encoding="utf-8").splitlines(), "a broken line is thrown away")

web.shutdown()
print("\n".join("SAI: " + b for b in bad) or "sổ nguồn đạt")
sys.exit(bool(bad))

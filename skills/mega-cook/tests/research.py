"""Check research.cjs, astra.sh and cost.py with a made-up codex and a local page, no web, no quota: python tests/research.py"""
import json, os, shutil, subprocess, sys, tempfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASH = next((p for p in ("C:/Program Files/Git/bin/bash.exe",) if os.path.exists(p)), shutil.which("bash") or "bash")
NODE = shutil.which("node")
bad = []


def need(ok, why):
    if not ok:
        bad.append(why)


class Site(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"<p>Only the changed parts were checked again, 40% faster.</p>")

    def log_message(self, *a):
        pass


web = ThreadingHTTPServer(("127.0.0.1", 0), Site)
threading.Thread(target=web.serve_forever, daemon=True).start()
site = f"http://127.0.0.1:{web.server_port}/"

FAKE = r'''
import json, os, re, sys, time
from pathlib import Path
args, home, site = sys.argv[1:], Path(os.environ["FAKE"]), os.environ["SITE"]
if args[:2] == ["login", "status"]: sys.exit(bool(os.environ.get("OUT")))
if os.environ.get("OUT") and args[:1] == ["app-server"]:  # signed out: no limits, only an error
    for line in sys.stdin:
        d = json.loads(line)
        if d.get("id"): print(json.dumps({"id": d["id"], "result": {}} if d["id"] == 1 else {"id": 2, "error": {"code": -32600, "message": "authentication required"}}), flush=True)
    sys.exit()
if args[:1] == ["app-server"]:
    for line in sys.stdin:
        d = json.loads(line)
        if d.get("id") == 1: print('{"id":1,"result":{}}', flush=True)
        if d.get("id") == 2: print(json.dumps({"id": 2, "result": {"accountId": "secret-account", "rateLimits": {"primary": {"usedPercent": float(os.environ.get("FIVE", 12)), "windowDurationMins": 300}, "secondary": {"usedPercent": float(os.environ.get("WEEK", 50)), "windowDurationMins": 10080}}}}), flush=True)
    sys.exit()
said = sys.stdin.buffer.read().decode("utf-8")
out_file = args[args.index("-o") + 1]
def note(name, line):  # three readers write at the same moment, and Windows loses lines when nobody waits
    for _ in range(1000):
        try: os.close(os.open(home / "lock", os.O_CREAT | os.O_EXCL)); break
        except OSError: time.sleep(.01)
    with open(home / name, "a", encoding="utf-8") as f: f.write(line + "\n")
    os.remove(home / "lock")
note("calls.jsonl", json.dumps({"args": args, "said": said}))
if "resume" in args:  # the thread remembers its brief
    said = next(c["said"] for c in map(json.loads, open(home / "calls.jsonl", encoding="utf-8")) if out_file in c["args"])
print('{"type":"thread.started","thread_id":"01a2-thread"}', flush=True)
if os.environ.get("HALF"):  # killed in the middle of its last write
    Path(out_file).write_text(os.environ["HALF"], "utf-8")
    sys.exit(1)
if os.environ.get("HANG"):
    note("pid", str(os.getpid()))
    Path(out_file).write_text("")  # the real one does this when it is stopped
    time.sleep(60)
row = lambda q, **more: {"q": q, "url": site, "title": "T", "date": "not stated", "how": "page", "claim": f"answer to {q}", "quote": "changed parts were checked again", "measured_by": "maker", **more}
if "--output-schema" in args:
    asked, high = [int(n) for n in re.findall(r"^(\d+)\. ", said, re.M)], any('"high"' in a for a in args)
    plan = {1: [row(1)], 2: [row(2)] if high else [row(2, quote="")], 3: [row(3, quote="made up by the reader")], 5: [row(5)]}
    out = json.dumps({"answers": [r for q in asked for r in plan.get(q, [])], "not_found": []})
else:
    ident = (re.findall(r"\[([0-9a-f]{8})\]", said) or [""])[0]
    out = f"# Answer\n## Proposal 1: check less\nBecause [{ident}].\n## Proposal 2: trust me\nEverybody knows it.\n\n" + json.dumps(row(0, claim="found by the thinker", quote="40% faster"))
Path(out_file).write_text(out, "utf-8")
print('{"type":"turn.completed","usage":{"input_tokens":1000000,"cached_input_tokens":900000,"output_tokens":10000}}')
sys.exit(int(os.environ.get("CODE", 0)))
'''

with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as box:
    box = Path(box)
    home, fake, run = box / "home", box / "fake", box / "run"
    for d in (home, fake):
        d.mkdir()
    (fake / "fake.py").write_text(FAKE, "utf-8")
    (fake / "codex").write_text(f'#!/usr/bin/env bash\nexec "{Path(sys.executable).as_posix()}" "{(fake / "fake.py").as_posix()}" "$@"\n', "utf-8", newline="\n")
    (fake / "codex").chmod(0o755)
    (fake / "codex.cmd").write_text(f'@"{sys.executable}" "{fake / "fake.py"}" %*\r\n', "utf-8")
    plain = {k: v for k, v in os.environ.items() if not k.startswith(("ASTRA_", "CODEX_", "CLAUDE", "COST_"))}
    env = {**plain, "HOME": str(home), "USERPROFILE": str(home), "FAKE": str(fake), "SITE": site, "PATH": f"{fake}{os.pathsep}{os.environ['PATH']}"}
    calls = lambda: [json.loads(x) for x in (fake / "calls.jsonl").read_text("utf-8").splitlines()] if (fake / "calls.jsonl").exists() else []
    lines = lambda name: [json.loads(x) for x in (home / ".mega-cook" / name).read_text("utf-8").splitlines()] if (home / ".mega-cook" / name).exists() else []

    def go(*cmd, **more):
        got = subprocess.run([str(c) for c in cmd], env={**env, **more}, capture_output=True, encoding="utf-8", errors="replace", timeout=300, cwd=box)
        return got.returncode, got.stdout + got.stderr

    # A word on the button is not an instruction.
    labels = ["Máy khoan", "Nội dung", "Gói 5 kg", "Mẫu K", "Không đổi trả", "Đừng có bấm", "Dừng đổi vé", "Khoi sua", "Hong Kong", "K"]
    scene = {"scope": "shop", "nodes": [{"id": "buy", "name": "nút", "aliases": ["nut", *labels], "box": [10, 10, 80, 50]}]}
    no = ["ko", "k", "kg", "hông", "hong", "hem", "hok", "khong", "dừng", "dung", "khỏi", "khoi", "khoan", "đừng có", "dung co"]
    stop = [f"{word} {task}" for word in no for task in ("đổi màu nút bên phải", "sửa nút bên phải", "chỉnh nút bên phải", "doi mau nut ben phai", "sua nut")]
    edits = [f"{task} {name}" for task in ("đổi màu", "chỉnh", "sửa", "tăng cỡ", "giảm bóng", "dịch", "kéo", "doi mau", "sua") for name in ["nút bên phải", *labels]] + ["đổi giá 45 k thành 50 k nút bên phải", "sửa 5 kg thành 10 kg nút bên phải"]
    stop += ["dung tu y sua nut", "đừng tự ý sửa nút", "chi hoi co nen sua nut", "chỉ hỏi có nên sửa nút không", "chua sua nut", "chưa sửa nút", "chưa cần sửa nút", "chưa được sửa nút", "chua can sua nut", "chưa nên sửa nút, để coi đã"]
    edits += ["chỗ này chưa thẳng, chỉnh lại nút bên phải", "nut nay chua deu, sua lai", "nút này chưa được, sửa lại"]
    (box / "map.json").write_text(json.dumps(scene))
    (box / "ask.json").write_text(json.dumps([{"q": q} for q in stop + edits]))
    code, text = go(sys.executable, "-B", "-X", "utf8", ROOT / "scripts/aim.py", "map.json", "--batch", "ask.json")
    results = json.loads(text)
    for q, result in zip(stop + edits, results, strict=True):
        need((result["action"] == "edit") == (q in edits), f'{q} returned {result["action"]}')

    from PIL import Image
    Image.new("RGB", (1200, 2400)).save(box / "front.png")
    Image.new("RGB", (240, 2400)).save(box / "spine.png")
    code, text = go(sys.executable, "-B", "-X", "utf8", ROOT / "scripts/tools.py", "cover", "missing.png", "front.png", "--mm", 100, 200, "--spine-mm", 12)
    need(code and "--spine-mm" in text and "--spine " in text, "spine width accepted without --spine")
    shelf = lambda img: go(sys.executable, "-B", "-X", "utf8", ROOT / "scripts/shelf.py", "add", "pics", "--id", "a", "--img", img, "--verdict", "liked", "--note", "Lan,0901234567 1.084.500.000 07.12.2026 09:30")
    shelf("front.png")
    kept = lambda: json.loads((box / "pics/shelf.json").read_text("utf-8"))[0]
    need(kept()["note"] == "Lan,[ẩn] 1.084.500.000 07.12.2026 09:30", "shelf kept a phone or hid a price")
    pic, part = box / "pics" / kept()["img"], box / "pics/shelf.part"
    before = pic.read_bytes()
    part.mkdir()
    need(shelf("spine.png")[0] and pic.read_bytes() == before, "interrupted replacement changed the old picture")
    part.rmdir()
    need(not shelf("spine.png")[0] and not pic.exists() and (box / "pics" / kept()["img"]).is_file(), "old picture not retired")
    cover = lambda name, *more: go(sys.executable, "-B", "-X", "utf8", ROOT / "scripts/tools.py", "cover", name, "front.png", "--mm", 100, 200, "--spine", "spine.png", *more)
    code, text = cover("unknown.png")
    need(code == 0 and "20.0 mm" in text and "chưa đối chiếu" in text and "xem trước" in text and "bản in" in text, "unchecked spine presented as print-ready")
    need("sizes fit" not in text.splitlines(), "unqualified sizes fit for an unchecked spine")
    for width, expected in [(12, 1), (19.69, 1), (19.7, 0), (20.3, 0), (20.31, 1)]:
        code, text = cover(f"{width}.png", "--spine-mm", width)
        need(code == expected and ("sizes fit" in text) == (not expected) and "20.0 mm" in text and (not expected or str(width) in text), f"20 mm spine checked wrongly against {width} mm")

    code, text = go(sys.executable, "-B", "-X", "utf8", ROOT / "scripts/cost.py", "before", "phim", "--agent", "claude")
    need(code == 0 and "just start" not in text and text.strip().splitlines()[-1] == "Gọi get_usage trước, rồi chạy lại lệnh này với --used FIVE WEEK.", "Claude told to start before get_usage")
    # astra.sh: nothing set = the settings of before, plus the log
    (box / "p.md").write_text("Làm đi", "utf-8")
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "out.txt", box, "-s", "workspace-write")
    args = calls()[-1]["args"]
    want = ["exec", "--skip-git-repo-check", "--color", "never", "-m", "gpt-6.3-astra", "-c", 'model_reasoning_effort="xhigh"', "-c", 'service_tier="priority"',
            "-c", "skills.include_instructions=false", "-c", "features.hooks=false", "-c", "features.memories=false", "-C"]
    need(code == 0 and "exit 0" in text and [a for a in args if a != "--json"][:len(want)] == want and args[-3:] == ["-s", "workspace-write", "-"] and "--json" in args, f"astra.sh with nothing set changed: {args}")
    need(calls()[-1]["said"] == "Làm đi", "astra.sh spoils the brief")
    need((box / "out.txt.thread").read_text().strip() == "01a2-thread" and "turn.completed" in (box / "out.txt.log").read_text("utf-8"), "astra.sh keeps no log or thread id")
    old = len(calls())
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "out.txt", box)
    need(code == 0 and "finished before" in text and len(calls()) == old, "same prompt paid twice")
    (box / "early.txt.job").write_text("job")
    (box / "early.txt.thread").write_text(f"pid {os.getpid()}")
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "early.txt", box)
    need(code == 5 and "still at work" in text and len(calls()) == old, "live job restarted before thread id")
    (box / "p.md").write_text("Làm đi", "utf-8")
    code, _ = go(BASH, ROOT / "scripts/astra.sh", "p.md", "out.txt", box, ASTRA_EFFORT="max", ASTRA_TIER="default", ASTRA_COMPACT="1", ASTRA_KIND="try", CODE="7")
    args = calls()[-1]["args"]
    need(code == 7 and all(a in args for a in ('model_reasoning_effort="max"', 'service_tier="default"', "model_auto_compact_token_limit=130000")), "astra.sh ignores its settings or hides a failure")

    # A job that is cut off goes on in its thread and is paid for once
    def cut(*cmd, jobs=1, **more):  # start it, kill it as soon as it is at work, only by the ids we were given
        (fake / "pid").unlink(missing_ok=True)
        p = subprocess.Popen([str(c) for c in cmd], env={**env, "HANG": "1", **more}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, cwd=box)
        for _ in range(1800):  # a busy machine is slow, so only the end of the job ends the wait early
            pids = (fake / "pid").read_text().split() if (fake / "pid").exists() else []
            if len(pids) == jobs or p.poll() is not None:
                break
            time.sleep(.1)
        need(len(pids) == jobs, "nothing to cut off")
        yield
        for pid in (p.pid, *pids):
            if os.name == "nt" and not subprocess.run(["taskkill", "/T", "/F", "/PID", str(pid)], capture_output=True).returncode:
                continue
            # A sandbox can deny taskkill the process tree but still let us stop our own children.
            try:
                os.kill(int(pid), 9)
            except OSError:
                pass
        p.wait(20)
    ran, old = lines("cost.jsonl"), len(calls())
    alive = cut(BASH, ROOT / "scripts/astra.sh", "p.md", "cat dở.txt", box, "-s", "workspace-write", ASTRA_EFFORT="low", ASTRA_KIND="try")
    next(alive)
    resume = lambda **m: go(BASH, ROOT / "scripts/astra.sh", "--resume", "cat dở.txt", **m)
    code, text = resume()
    need(code == 5 and len(calls()) == old + 1, f"a job still at work is started a second time: {code} {text}")
    list(alive)
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "cat dở.txt", box)
    need(code == 4 and "--resume" in text and len(calls()) == old + 1, f"a cut job is bought again from the start: {code} {text}")
    code, text = resume(WEEK="93")
    need(code == 3 and len(calls()) == old + 1, f"a cut job goes on with the week used up: {code} {text}")
    code, text = resume()
    last = calls()[-1]
    need(code == 0 and len(calls()) == old + 2 and last["args"][-3:] == ["resume", "01a2-thread", "-"] and 'model_reasoning_effort="low"' in last["args"] and "workspace-write" in last["args"], f"a cut job does not go on in its thread as it was: {code} {text} {last['args']}")
    need("cut off" in last["said"] and "Làm đi" not in last["said"] and (box / "cat dở.txt").stat().st_size > 0, "a cut job gets its brief a second time")
    need(resume()[0] == 0 and len(calls()) == old + 2, "a finished job is paid for again")
    (box / "cat dở.txt").write_text("")
    (box / "cat dở.txt.log").write_text('{"type":"turn.started"}\n{"type":"item.completed","item":{"type":"agent_message","text":"đã xong"}}\n{"type":"turn.completed"}\n', "utf-8")
    need(resume()[0] == 0 and (box / "cat dở.txt").read_text("utf-8").strip() == "đã xong" and len(calls()) == old + 2, "resume paid again for an answer in the log")
    # The words of the brief changed after that job ended: its answer is no answer to them
    (box / "cat dở.txt").write_text("")
    os.utime(box / "cat dở.txt.log", (1e9, 1e9))
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "cat dở.txt", box)
    need(code == 0 and len(calls()) == old + 3 and "finished before" not in text, f"a newer brief gets the answer to the old one: {code} {text}")
    # Half an answer is none: it is neither read as the whole one nor bought anew
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "nua.txt", box, HALF="# Ans", ASTRA_KIND="try")
    old = len(calls())
    need(code == 6 and (box / "nua.txt").read_text("utf-8") == "# Ans", f"nothing was cut in half: {code} {text}")
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "nua.txt", box)
    need(code == 4 and len(calls()) == old, f"a job with half an answer is bought again: {code} {text}")
    code, text = go(BASH, ROOT / "scripts/astra.sh", "--resume", "nua.txt")
    need(code == 0 and len(calls()) == old + 1 and "resume" in calls()[-1]["args"] and "Proposal 1" in (box / "nua.txt").read_text("utf-8"), f"half an answer passes for the whole one: {code} {text}")
    old -= 1
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "sau.txt", box, WEEK="93")
    need(code == 3 and len(calls()) == old + 2 and (box / "sau.txt.job").exists() and "--resume" in text, f"astra.sh starts with the week used up or forgets the job: {code} {text}")
    code, _ = go(BASH, ROOT / "scripts/astra.sh", "--resume", "sau.txt")
    need(code == 0 and calls()[-1]["said"] == "Làm đi" and "resume" not in calls()[-1]["args"], "a job stopped by the quota does not start later")
    # As on this PC: the disk holds an accent in two pieces, a chat types it in one. Both lead to one place and no twin folder appears.
    real, typed = box / "Ta\u0300i li\xea\u0323u", box / "T\xe0i li\u1ec7u"
    (real / "a").mkdir(parents=True)
    (real / "a/p.md").write_text("Làm đi", "utf-8")
    (real / "a/map.json").write_text(json.dumps(scene))
    shutil.copy(box / "front.png", real / "a")
    code, text = go(BASH, ROOT / "scripts/astra.sh", typed / "a/p.md", typed / "a/out.txt", typed / "a")
    need(code == 0 and (real / "a/out.txt").exists(), f"astra.sh does not find a typed folder: {text}")
    need("finished before" in go(BASH, ROOT / "scripts/astra.sh", "--resume", typed / "a/out.txt")[1], "a typed folder cannot be gone on with")
    code, text = go(BASH, ROOT / "scripts/astra.sh", "weg.md", "weg.txt", box)
    need(code == 2 and "weg.md" in text, f"nobody says which brief is missing: {text}")
    for flags in (["-B"], ["-I", "-B"]):
        for tool, *more in (("tools.py", "crop", typed / f"a/{len(flags)}.png", typed / "a/front.png", 0, 0, 9, 9), ("aim.py", typed / "a/map.json", "--query", "sửa nút"),
                            ("shelf.py", "add", typed / "a/.mega", "--id", "x", "--img", typed / "a/front.png", "--verdict", "rejected", "--note", "xấu")):
            code, text = go(sys.executable, *flags, "-X", "utf8", ROOT / "scripts" / tool, *more)
            need(code == 0, f"{tool} does not find a typed folder: {text[-200:]}")
    need((real / "a/1.png").exists() and (real / "a/.mega/shelf.json").exists() and not typed.exists(), "a typed name made a twin folder")
    book = home / ".mega-cook/cost.jsonl"
    book.write_text("".join(json.dumps(r) + "\n" for r in ran), "utf-8")

    # cost.py: 100k fresh, 900k cached, 10k out on Astra = 20 + 9 + 10
    book = lines("cost.jsonl")
    need([r["credits"] for r in book] == [39, 39] and [r["result"] for r in book] == ["ok", "fail"] and book[1]["kind"] == "try" and book[1]["effort"] == "max", f"astra.sh does not note what a job cost: {book}")
    cost = lambda *a, **m: go(sys.executable, "-I", "-B", "-X", "utf8", ROOT / "scripts/cost.py", *a, **m)
    for n in (10, 30, 80):
        cost("after", "sum", "--model", "gpt-6-luna", "--effort", "medium", "--credits", n, "--seconds", n * 2, "--result", "ok")
    code, text = cost("before", "sum")
    need(code == 0 and "10 to 80 credits, 0.23 to 1.8% of the Codex week, 1 to 3 min (from 3 earlier jobs like it)" in text and "not booked yet" in text and "50%" in text and "secret-account" not in text, f"cost.py before: {text}")
    need("get_usage" not in text, "Codex told to call get_usage")
    need(cost("before", "sum", WEEK="93")[0] == 3, "cost.py lets a heavy job start with the week nearly used up")
    need(all(isinstance(v, (int, float)) or k in ("date", "kind", "agent", "model", "effort", "result") for r in lines("cost.jsonl") for k, v in r.items()), "cost.jsonl holds more than numbers")

    need("50% left" in text, "cost.py does not say how much is left")
    # Codex signed out, not there, or used up: nobody waits for it, and nothing is started that can only fail
    nocodex = os.pathsep.join(p for p in os.environ["PATH"].split(os.pathsep) if not any(Path(p, n).exists() for n in ("codex", "codex.cmd", "codex.exe", "codex.ps1")))
    old = len(calls())
    for why, gone in (("signed out", {"OUT": "1"}), ("not installed", {"PATH": nocodex}), ("five hours", {"FIVE": "100"}), ("week", {"WEEK": "93"})):
        code, text = cost("before", "sum", **gone)
        need(code == 3 and "NO CODEX" in text and why in text and "yourself" in text, f"Codex {why}, and nobody is told who takes over: {code} {text}")
        code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", f"{why}.txt", box, **gone)
        need(code == 3 and "NO CODEX" in text and len(calls()) == old, f"Codex {why}, and astra.sh starts all the same: {code} {text}")
    need(cost("before", "sum", OUT="1", CODEX_THREAD_ID="thread-9")[0] == 0, "Codex at work itself is told that it is signed out")
    # Codex's own sandbox may read the notebooks and not write them: say so, never break off with a traceback
    shut = box / "shut"
    for name in ("cost-open.json", "cost.jsonl", "ledger.lock"):
        (shut / ".mega-cook" / name).mkdir(parents=True)
    shutil.rmtree(shut / ".mega-cook/cost.jsonl")
    closed = {"HOME": str(shut), "USERPROFILE": str(shut)}
    code, text = cost("before", "sum", **closed)
    need(code == 0 and "FORECAST" in text and "Traceback" not in text and "not writable" in text, f"no forecast where the notebook is closed: {text}")
    (shut / ".mega-cook/cost.jsonl").mkdir()
    code, text = cost("after", "sum", "--model", "gpt-6-luna", "--effort", "medium", "--credits", 3, "--seconds", 9, "--result", "ok", **closed)
    need(code == 1 and "NOT BOOKED" in text and "3 credits" in text and "Traceback" not in text, f"a job that could not be booked is not told: {text}")
    (box / "row.jsonl").write_text(json.dumps({"url": site, "claim": "x 1", "how": "page", "read": "2026-12-23"}), "utf-8")
    code, text = go(sys.executable, "-I", "-B", "-X", "utf8", ROOT / "scripts/ledger.py", "add", "row.jsonl", **closed)
    need(code == 1 and "nothing stored" in text and "Traceback" not in text, f"the closed ledger breaks off: {text}")
    book = lines("cost.jsonl")
    need(cost("after", "Project X private note", "--model", "m", "--effort", "e", "--seconds", 1, "--result", "ok")[0] and lines("cost.jsonl") == book, "a private note gets into the cost list")

    # The forecast: tokens, share, time and what it rests on, before and after
    was = (home / ".mega-cook/cost.jsonl").read_text("utf-8")
    need([(r["new"], r["cached"], r["out"], r["agent"]) for r in lines("cost.jsonl")[:2]] == [(100000, 900000, 10000, "codex")] * 2, f"tokens are not booked beside the credits: {lines('cost.jsonl')[0]}")
    code, text = cost("before", "phim")
    need(code == 0 and "never measured here" in text and "--guess" in text and "credits" not in text.split("Codex used")[0], f"no history, yet a number: {text}")
    row = lambda i, **m: json.dumps({"date": "2026-12-23", "kind": "phim", "agent": "codex", "model": "gpt-6.3-astra", "effort": "high", "credits": 20 + i, "seconds": 300 + 60 * i, "result": "ok", "new": 100000 * i, "cached": 400000, "out": 1000, **m})
    book = lambda *more: (home / ".mega-cook/cost.jsonl").write_text(was + "".join(m + "\n" for m in more), "utf-8")
    five = [row(i) for i in range(1, 6)]
    book(*five, row(9, result="fail"), row(90, effort="low"), row(70, agent="claude"))
    code, text = cost("before", "phim", "--effort", "high", "--model", "gpt-6.3-astra")
    need(code == 0 and "500k to 900k tokens, 21 to 25 credits, 0.48 to 0.57% of the Codex week, 6 to 10 min (from 5 earlier jobs like it)" in text and "1 failed" in text, f"the range is not the lowest and highest of the five: {text}")
    need("1M to 1.8M tokens" in cost("before", "phim", "--effort", "high", "--jobs", "2")[1], "two side by side are not counted twice")
    book(*five[:2])
    code, text = cost("before", "phim")
    need("250k to 1.2M tokens" in text and "a rough guess, only 2 like it so far" in text, f"two jobs are told as if they were many: {text}")
    book(*five)
    code, text = cost("before", "phim", WEEK="89.7")
    need(code == 3 and "OVER" in text and "smaller way" in text and "STOP" not in text, f"a job above what is left just starts: {text}")
    need(cost("before", "phim", WEEK="89.7", COST_OK="1")[0] == 0 and cost("before", "phim", WEEK="93", COST_OK="1")[0] == 3, "their yes does not count, or it opens the hard stop too")
    need("COST_LINE=97" in text and cost("before", "phim", WEEK="93", COST_LINE="97")[0] == 0 and cost("before", "phim", WEEK="96.9", COST_LINE="100")[0] == 3 and cost("before", "phim", WEEK="93", COST_LINE="x")[0] == 3, "the line they raised for the week does not count, or nothing is left for a report")
    for line in ("NaN", "inf", "98"):
        need(cost("able", WEEK="95", COST_LINE=line)[0] == 3, f"COST_LINE={line} raised the limit")
    old = len(calls())
    code, text = go(BASH, ROOT / "scripts/astra.sh", "p.md", "film.txt", box, WEEK="89.7", ASTRA_KIND="phim", ASTRA_EFFORT="high")
    need(code == 3 and "OVER" in text and len(calls()) == old, f"astra.sh starts a job above what is left: {text}")
    book("not json", "5", "[]", '{"kind": 7}', '{"kind": "phim"}', '{"kind": "phim", "result": "ok", "credits": "many", "new": -4, "seconds": true, "model": null}', '{"kind": "phim", "cre', *five)
    code, text = cost("before", "phim")
    need(code == 0 and "500k to 900k tokens" in text and "from 5 earlier" in text, f"a broken line in the book stops or bends the forecast: {text}")
    (home / ".mega-cook/cost.jsonl").write_text(was + '{"kind": "phim", "cre', "utf-8")
    cost("after", "phim", "--model", "m", "--effort", "e", "--credits", 1, "--seconds", 1, "--result", "ok")
    need(json.loads((home / ".mega-cook/cost.jsonl").read_text("utf-8").splitlines()[-1])["credits"] == 1, "a line that was cut off swallows the next job")
    book()
    code, text = cost("before", "phim", "--agent", "cursor", "--guess", "900000", "300000")
    need(code == 0 and "300k to 900k tokens (your own guess, never measured)" in text and "quota unknown" in text and "Codex" not in text and "get_usage" not in text, f"an unknown agent gets the numbers of another: {text}")
    text = cost("before", "phim", "--agent", "antigravity")[1]
    need("agy usage" in text and "Codex used" not in text, f"Antigravity gets no way to its quota: {text}")

    # Claude: its own transcript, only the numbers, only since "before", one answer once
    chat = {"CLAUDE_CODE_SESSION_ID": "chat-1", "CLAUDE_CONFIG_DIR": str(home / ".claude")}
    turn = lambda i, at, out: json.dumps({"timestamp": at, "message": {"id": i, "model": "claude-opus-5-6", "content": "secret words", "usage": {"input_tokens": 2, "cache_creation_input_tokens": 998, "cache_read_input_tokens": 50000, "output_tokens": out}}})
    log = home / ".claude/projects/p/chat-1.jsonl"
    log.parent.mkdir(parents=True)
    text = cost("before", "phim", "--agent", "claude", "--guess", 10000, 90000, "--used", 22, 40, **chat)[1]
    need("22% (78% left)" in text and "40% (60% left)" in text and "Codex" not in text, f"Claude's quota is not told: {text}")
    code, text = cost("before", "phim", "--agent", "claude", "--used", 22, 70, **{**chat, "CLAUDE_CODE_SESSION_ID": "chat-2"})
    need(code == 3 and "70% of the week, the line is 60%" in text and "just start" not in text, f"Claude is past its line and a job nobody measured just starts: {text}")
    code, text = cost("before", "phim", "--agent", "claude", "--used", 22, 70, **{**chat, "CLAUDE_CODE_SESSION_ID": "chat-2", "COST_LINE": "97"})
    need(code == 0 and "just start" in text, f"they raised the line and are asked again: {text}")
    log.write_text("\n".join([turn("a", "2020-01-01T00:00:00.000Z", 9), turn("b", "2099-01-01T00:00:00.000Z", 1), turn("b", "2099-01-01T00:00:00.000Z", 100), '{"broken_tokens": ', turn("c", "2099-01-01T00:00:01.000Z", 200)]), "utf-8")
    code, text = cost("after", "phim", "--agent", "claude", "--model", "claude-opus-5-6", "--effort", "high", "--result", "ok", "--used", 25, 41, **chat)
    last = lines("cost.jsonl")[-1]
    need(code == 0 and (last["new"], last["cached"], last["out"], last["five"], last["week"], last["credits"]) == (2000, 100000, 300, 3, 1, None), f"Claude's own numbers are wrong: {last}")
    need("100k tokens" in text and "Forecast was 10k to 90k tokens: above" in text and "credits" not in text, f"the real number does not stand beside the forecast: {text}")
    need("secret words" not in (home / ".mega-cook/cost.jsonl").read_text("utf-8") + (home / ".mega-cook/cost-open.json").read_text("utf-8"), "words of the chat get into the book")
    book(*[row(i, agent="claude", model="claude-opus-5-6", credits=None, five=30 + i, week=2) for i in range(1, 4)])
    code, text = cost("before", "phim", "--agent", "claude", "--used", 70, 40, **chat)
    need(code == 3 and "31 to 33% of the five hours" in text and "103% of the five hours, the line is 90%" in text and "Codex" not in text, f"a job over Claude's five hours just starts: {text}")
    # Codex at work by itself: its running total, before taken off. Antigravity and Claude without a window: what they print
    roll = home / ".codex/sessions/2026/12/23/rollout-2026-12-23T09-00-00-thread-9.jsonl"
    roll.parent.mkdir(parents=True)
    total = lambda at, new, hit, out: json.dumps({"timestamp": at, "payload": {"type": "token_count", "info": {"total_token_usage": {"input_tokens": new + hit, "cached_input_tokens": hit, "output_tokens": out}}}})
    roll.write_text("\n".join([total("2020-01-01T00:00:00Z", 1000, 5000, 10), total("2099-01-01T00:00:00Z", 101000, 905000, 10010)]), "utf-8")
    cost("before", "phim", CODEX_THREAD_ID="thread-9")
    cost("after", "phim", "--model", "gpt-6.3-astra", "--effort", "high", "--result", "ok", CODEX_THREAD_ID="thread-9")
    last = lines("cost.jsonl")[-1]
    need((last["new"], last["cached"], last["out"], last["credits"]) == (100000, 900000, 10000, 39), f"Codex working by itself is counted wrong: {last}")
    for name, said, want in (("antigravity", '{\n "response": "x",\n "usage": {"input_tokens": 10415, "output_tokens": 657, "thinking_tokens": 616, "cache_read_tokens": 8113, "total_tokens": 11072}\n}', (2302, 8113, 657)),
                             ("antigravity", '{"event":"step_update"}\n{"event":"result","result":{"usage":{"input_tokens":10,"output_tokens":2,"cache_read_tokens":4}}}', (6, 4, 2)),
                             ("claude", '{"type":"result","result":"text","usage":{"input_tokens":3,"cache_creation_input_tokens":7,"cache_read_input_tokens":20,"output_tokens":5}}', (10, 20, 5))):
        (box / "one.json").write_text(said, "utf-8")
        cost("after", "phim", "--agent", name, "--model", "m", "--effort", "high", "--seconds", 5, "--result", "ok", "--log", box / "one.json")
        last = lines("cost.jsonl")[-1]
        need((last["new"], last["cached"], last["out"]) == want and last["credits"] is None, f"what {name} prints is counted wrong: {last}")
    (home / ".mega-cook/cost.jsonl").write_text(was, "utf-8")

    # research.cjs, one command again and again
    research = lambda *a, **m: go(NODE, ROOT / "scripts/research.cjs", run, *a, **m)
    need(research()[0] == 2, "no question is no error")
    code, text = research("which parts are checked again")
    need(code == 0 and "CARD.md" in text and "nothing about that" in text and "never measured" in text, f"the first step does not ask the ledger and the budget: {text}")
    (run / "CARD.md").write_text("# Q\n" + "x\n" * 45 + "## Reader 1\n1. a?\n", "utf-8")
    need(research()[0] == 1, "a card over 40 lines passes")
    (run / "CARD.md").write_text("# Which parts?\nDecision: d\n## Our numbers\nours: 77 s\n## Reader 1\n1. first?\n2. second?\n3. third?\n4. fourth?\n## Reader 2\n5. fifth?\n", "utf-8")
    old = len(calls())
    for gone in ({"WEEK": "93"}, {"OUT": "1"}):
        code, text = research(**gone)
        need(code == 0 and "haiku" in text and "NO CODEX" in text and len(calls()) == old and not list(run.glob("*.job")), f"without Codex ({gone}) the research stands still or pays for jobs that fail: {code} {text}")
    need(research(WEEK="93", CODEX_THREAD_ID="thread-9")[0] == 3 and len(calls()) == old, "Codex itself starts readers with the week nearly used up")
    list(cut(NODE, ROOT / "scripts/research.cjs", run, jobs=2))
    for f in run.glob("read-*.json.job"):  # the app is gone, and one reader had not even begun
        if f.name.startswith("read-2"):
            [Path(str(f)[:-4] + end).unlink(missing_ok=True) for end in (".job", ".log", "")]
    old = len(calls())
    code, text = research()
    new = calls()[old:]
    need(sum("resume" in c["args"] for c in new) == 1, f"a reader that was cut off is bought again: {text}")
    need(sum("gpt-6-luna" in c["args"] and 'model_reasoning_effort="medium"' in c["args"] and "read-only" in c["args"] for c in new) == 2, "not two readers at medium, read-only")
    again = [c for c in new if 'model_reasoning_effort="high"' in c["args"]]
    need(len(again) == 1 and all(f"\n{q}. " in again[0]["said"] for q in (2, 3, 4)) and "\n1. " not in again[0]["said"], "the missing questions, and only they, are not asked again at high")
    need(code == 1 and "3. third?" in text and "4. fourth?" in text and "2. second?" not in text and "made up by the reader" in text, f"a planted answer without evidence is not refused: {text}")
    old = len(calls())
    need(research()[0] == 1 and len(calls()) == old, "readers are paid twice for the same question")
    (run / ".running").write_text(str(os.getpid()))
    code, text = research()
    need(code == 1 and "still running" in text and len(calls()) == old, "a second start pays for jobs that are still running")
    (run / ".running").unlink()
    keep = [(p, p.read_bytes()) for p in run.glob("*.json") if p.name[:4] in ("read", "agai")]
    for p, _ in keep:
        p.write_text('{"answers":[],"not_found":[]}')
    (run / "leader.json").write_text(json.dumps({"answers": [], "not_found": [{"q": q, "why": "none"} for q in range(1, 6)]}), "utf-8")
    need(research()[0] == 1 and len(calls()) == old, "the strongest model is paid to think about nothing")
    for p, was in keep:
        p.write_bytes(was)
    (run / "leader.json").write_text(json.dumps({"answers": [{"q": 3, "url": site, "how": "page", "claim": "answer to 3", "quote": "changed parts"}], "not_found": [{"q": 4, "why": "nobody measured it"}]}), "utf-8")
    list(cut(NODE, ROOT / "scripts/research.cjs", run))
    last = calls()[-1]
    code, text = research()
    need(len(calls()) == old + 2 and "resume" in calls()[-1]["args"] and 'model_reasoning_effort="max"' in calls()[-1]["args"], "the thinker that was cut off is bought again")
    need( 'model_reasoning_effort="max"' in last["args"] and "gpt-6.3-astra" in last["args"] and "read-only" in last["args"], "the thinker is not Astra at max, read-only")
    need("ours: 77 s" in last["said"] and "answer to 3" in last["said"] and "nobody measured it" in last["said"] and "made up by the reader" not in last["said"], "the thinker does not get the checked rows and our numbers, and only them")
    need(code == 1 and '"Proposal 2: trust me" rests on' in text and "Proposal 1: check less\" rests" not in text and "4 answers" in text, f"a proposal without evidence passes: {text}")
    claims = [r["claim"] for r in lines("ledger.jsonl")]
    need(sorted(claims) == ["answer to 1", "answer to 2", "answer to 3", "answer to 5", "found by the thinker"] and all(r["seen"].startswith("ok") for r in lines("ledger.jsonl")), f"the ledger holds something else than the checked rows: {claims}")
    old = len(calls())
    good = (run / "RESULT.md").read_text("utf-8").replace("Everybody knows it.", f"See {site}")
    (run / "RESULT.md").write_text(good, "utf-8")
    code, text = research()
    need(code == 0 and len(calls()) == old and "their yes" in text, f"the last step does not end at the user's yes: {text}")
    whole = (run / "RESULT.md").read_text("utf-8")
    under = whole.split("question by question")[-1]
    need(whole.startswith(good.rstrip()) and all(f"**{q}. {w}?** answer to {q} (" in under and site in under for q, w in ((1, "first"), (2, "second"), (3, "third"), (5, "fifth"))) and "**4. fourth?** nobody measured it, as far as we looked: nobody measured it" in under, f"a question of the card is missing under the result: {under}")
    need("made up by the reader" not in under and research()[0] == 0 and (run / "RESULT.md").read_text("utf-8") == whole, "the lines under the result are not the checked ones, or grow with every run")
    think = (run / "THINK.md").read_text("utf-8")
    ident = think.split("1. first?\n- [")[1][:8]
    (run / "THINK.md").write_text(think.replace("1. first?\n", f'1. first?\n- [{ident}] In 2026 GPT-5.6 was better "a" {site}a (2026-01-01, page, measured by maker)\n- [{ident}] 62% against 48% "b (c)" {site}b (page, measured by outsider)\n', 1), "utf-8")
    need(research()[0] == 0 and "**1. first?** 62% against 48% (measured by an outsider). [127.0.0.1](" + site + "b)" in (run / "RESULT.md").read_text("utf-8"), "a line with a measured number does not win over one without")
    (run / "THINK.md").write_text(think, "utf-8")
    (run / "RESULT.md").write_text(good.replace("# Answer", "# Answer\nSee https://nowhere.invalid/x."), "utf-8")
    need("leans on https://nowhere.invalid/x," in research()[1], "a claim outside the proposals may rest on an unseen page")
    (run / "RESULT.md").write_text(good + "\n## Proposal 3: x\n[" + "0" * 8 + "]\n## Proposal 4: y\n" + site, "utf-8")
    code, text = research()
    need(code == 1 and "three" in text and "Proposal 3" in text, "a fourth proposal or an unknown row passes")

    for text, why in (("", "an empty answer passes"), ("# Answer\nTrust me [deadbeef]", "an unknown row passes outside the proposals")):
        (run / "RESULT.md").write_text(text, "utf-8")
        need(research()[0] == 1, why)
    (run / "RESULT.md").write_text(good, "utf-8")
    card = (run / "CARD.md").read_text("utf-8")
    (run / "CARD.md").write_text(card.replace("1. first?", "1. something else?"), "utf-8")
    need(research()[0] == 1, "the answer to an earlier card passes for this one")

    # Two starts in the same moment buy every reader once
    shutil.rmtree(run)
    run.mkdir()
    (run / "CARD.md").write_text("# Q\n## Our numbers\nnone\n## Reader 1\n1. first?\n", "utf-8")
    (box / "slow.cjs").write_text("const fs=require('fs'),real=fs.writeFileSync;fs.writeFileSync=function(f,...a){if(/\\.running$/.test(String(f)))Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,700);return real.call(fs,f,...a)}", "utf-8")
    old = len(calls())
    pair = [subprocess.Popen([NODE, "-r", str(box / "slow.cjs"), str(ROOT / "scripts/research.cjs"), str(run)], env={**env, "HALF": '{"answers":['}, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8", cwd=box) for _ in range(2)]
    said = [p.communicate(timeout=120)[0] for p in pair]
    need(len(calls()) == old + 1 and sum("still running" in s for s in said) == 1, f"two starts at once pay twice: {len(calls()) - old} {said}")
    # That reader was cut off: the same command goes on with it, no dearer one is bought beside it
    need(sorted(p.returncode for p in pair) == [1, 1] and any("goes on" in s and "at high" not in s for s in said), f"a reader that broke off is not named: {said}")
    code, text = research()
    need("resume" in calls()[old + 1]["args"] and not any('"high"' in a for c in calls()[old:] for a in c["args"]) and "1 answers" in text, f"a reader that broke off is given up: {code} {text}")

    # Claude alone: no codex anywhere
    shutil.rmtree(run)
    run.mkdir()
    (run / "CARD.md").write_text("# Q\n## Our numbers\nnone\n## Reader 1\n1. first?\n", "utf-8")
    code, text = research(PATH=nocodex)
    need("haiku" in text and "read-1.json" in text and (run / "brief-1.md").exists(), f"Claude alone gets no Haiku readers: {text}")
    row = {"q": 1, "url": site, "title": "T", "date": "not stated", "how": "page", "claim": "answer to 1", "quote": "changed parts were checked again", "measured_by": "maker"}
    answer = json.dumps({"answers": [row], "not_found": []})
    (run / "read-1.json.end").write_text("0")
    (run / "read-1.json.log").write_text(json.dumps({"type": "item.completed", "item": {"type": "agent_message", "text": answer}}) + '\n{"type":"turn.completed"}\n')
    for lost in ("missing", "partial"):
        if lost == "partial":
            (run / "read-1.json").write_text('{"answers":')
        need("NOW think yourself" in research(OUT="1")[1], f"{lost} answer not recovered from log")
    (run / "read-1.json").write_text(answer, "utf-8")
    code, text = research(OUT="1")
    need(code == 0 and "NOW think yourself" in text and (run / "THINK.md").exists(), f"signed out, and the thinking waits for Astra: {code} {text}")
    (run / "RESULT.md").write_text("# Answer\n## Proposal 1: check less\n" + site + "\n", "utf-8")
    code, text = research(OUT="1")
    need(code == 0 and "their yes" in text and "**1. first?** answer to 1" in (run / "RESULT.md").read_text("utf-8"), f"Claude alone does not get to the end of a research: {code} {text}")

    # Their choice of 24/12: after the yes to an idea Astra draws in a Claude chat, by the same steps. No room, or Astra itself asks: the steps are printed right there
    ways = ["way: film", "words: opened in 1987", *(f"{n}% | idea number {n}, a thing of its own | opened in 1987 | they turn it" for n in range(3, 11))]
    def page(name, *names, **more):
        (box / name).mkdir(exist_ok=True)
        return go(NODE, ROOT / "scripts/look.cjs", box / name, *names, **{"CLAUDE_CODE_SESSION_ID": "chat-9", "MEGA_EFFORT": "medium", **more})
    ask, state, GUIDE = ("work", "design", "new", "motion"), lambda name: json.loads((box / name / ".mega/new.json").read_text("utf-8")), "# Build or fix"
    page("trang", *ask)
    page("trang", "--pitch", *ways)
    code, text = page("trang", "--ok", "ừ được đó")
    need(code == 0 and "astra.sh" in text and "look.cjs FOLDER new" in text and "looks(" not in text, f"after their yes a Claude chat is not told that Astra draws: {text}")
    need(state("trang")["rounds"] == 3, "Astra draws at extra-high effort and gets the short way of a Claude chat at medium")
    code, text = page("trang", "new", CODEX_THREAD_ID="t-1")
    need(code == 0 and "looks(" in text and "Of the idea they chose draw four ways" in text and "astra.sh" not in text, f"Astra does not get the steps itself: {text}")
    sketch = page("trang", "new")[1]
    need("nothing is paid twice" in sketch and "as a stranger" in sketch and "looks(" not in sketch, "a lent sketch that is opened again does not say how it goes on")
    was = state("trang")
    (box / "trang/.mega/new.json").write_text(json.dumps({**was, "posters": [{"name": "a", "size": "1440x900", "file": "a.png"}]}), "utf-8")
    with open(box / "trang/.mega/IDEAS.md", "a", encoding="utf-8") as f:
        f.write("\nposter: a\n")
    code, text = page("trang", "--no", "chữ nhỏ quá")
    need(code == 0 and "Astra draws that one screen again" in text, f"after a no the chat is told to draw what Astra drew: {text}")
    redraw = text
    (box / "trang/.mega/new.json").write_text(json.dumps({**state("trang"), "posters": [{"name": "a", "size": "1440x900", "file": "a.png"}]}), "utf-8")
    code, text = page("trang", "--ok", "đẹp, làm đi")
    need(code == 0 and "astra.sh" in text and "look.cjs FOLDER work design new motion" in text and GUIDE not in text and "yes to the sketch a" in text, f"the building is not handed over: {text}")
    outs = [next((w for w in s.split() if w.endswith(".txt")), "") for s in (sketch, redraw, text)]
    need(all(outs) and len(set(outs)) == 3, f"sketch, redraw and build share OUT: {outs}")
    again = page("trang", "new")[1]
    need("nothing is paid twice" in again and "beside what they approved" in again, "a lent build that is opened again does not say how it goes on")
    code, text = page("trang", *ask, CODEX_THREAD_ID="t-1")
    need(code == 0 and GUIDE in text and "They chose the sketch a" in text, f"Astra does not get the building steps: {text}")
    page("luon", *ask)
    code, text = page("luon", "--ok", "làm luôn đi")
    need(code == 0 and "astra.sh" in text and GUIDE not in text, f"a page without questions is not handed over: {text}")
    page("bia", *ask)
    page("bia", "--pitch", "way: cover", *ways[1:])
    text = page("bia", "--ok", "làm luôn")[1]
    need("look FOLDER --done FILE" in text and "tryout" not in text and "phone" not in text, "cover sent to web tests")
    for i, words in enumerate(("tự làm đi", "tu lam di", "ok đừng gọi astra", "ok dung goi astra", "ừ khỏi nhờ astra", "u khoi nho astra", "m ve di dung nho ai", "đẹp, tự làm đi")):
        name = f"alone-{i}"
        page(name, "new")
        page(name, "--pitch", *ways)
        code, text = page(name, "--ok", words)
        need(not code and "looks(" in text and "astra.sh" not in text, f"ignored {words}")
    page("khach", *ask)
    page("khach", "--pitch", *ways)
    need("astra.sh" in page("khach", "--ok", "ừ được đó, để khách tự vẽ lên đó")[1], "a visitor who draws is taken for a wish against helpers")
    for name, no in (("tu", "m vẽ đi đừng nhờ ai"), ("hetcho", ""), ("mot", "--alone"), ("nho", "chữ nhỏ quá, tự làm đi")):
        page(name, *ask)
        page(name, "--pitch", *ways)
        text = page(name, "--ok", "ừ được đó")[1]
        need("look FOLDER new --alone" in text, "handoff omits --alone")
        need("fails" in text, "nobody says what to do when Astra cannot start")
        def drawn():
            (box / name / ".mega/new.json").write_text(json.dumps({**state(name), "stage": 2, "posters": [{"name": "a", "size": "1440x900", "file": "a.png"}]}), "utf-8")
            with open(box / name / ".mega/IDEAS.md", "a", encoding="utf-8") as f:
                f.write("\nposter: a\n")
        if no == "--alone":
            need("looks(" in page(name, "new", no)[1], "alone gives no drawing steps")
            need(state(name)["rounds"] == 1, "a Claude chat at medium that draws alone is sent Astra's long way")
        elif no:
            drawn()
            need("Astra" not in page(name, "--no", no)[1], "Astra called after refusal")
        drawn()
        text = page(name, "--ok", "ok", WEEK="50" if no else "95")[1]
        need(GUIDE in text and "astra.sh" not in text, f"Claude did not build {name}")
        need("cost.py before page --agent claude" in text, f"{name}: Astra drew, Claude builds, and nobody tells them what that takes")
    page("bialuon", *ask)
    text = page("bialuon", "--ok", "làm bìa sách cho t, làm luôn đi")[1]
    need("astra.sh" in text and "look FOLDER --done FILE" in text and "tryout" in text, f"a cover nobody pitched is sent to web tests only: {text}")
    if os.name == "nt":  # an open file cannot be replaced there
        page("khoa", *ask)
        page("khoa", "--pitch", *ways)
        page("khoa", "--ok", "ừ được đó")
        (box / "khoa/.mega/new.json").write_text(json.dumps({**state("khoa"), "posters": [{"name": "a", "size": "1440x900", "file": "a.png"}]}), "utf-8")
        with open(box / "khoa/.mega/IDEAS.md", "a", encoding="utf-8") as f:
            f.write("\nposter: b\nposter: a\n")
        with open(box / "khoa/.mega/IDEAS.md", "rb"):
            need(page("khoa", "--ok", "đẹp, làm đi")[0] != 0, "a locked file goes unseen")
        need(page("khoa", "--ok", "đẹp, làm đi")[0] == 0, "a yes that met a locked file can never be given again")
        if not no:
            need("cost.py before page --agent claude" in text, "Claude fallback missed forecast")
    for name, more in (("het", {"WEEK": "95"}), ("ra", {"OUT": "1"})):
        page(name, *ask)
        page(name, "--pitch", *ways)
        code, text = page(name, "--ok", "ừ được đó", **more)
        need(code == 0 and "astra.sh" not in text and "looks(" in text and "You draw" in text and state(name)["rounds"] == 1, f"Codex has no room and the chat gets no steps of its own: {text}")

web.shutdown()
print("\n".join("SAI: " + b for b in bad) or "nghiên cứu đạt")
sys.exit(bool(bad))

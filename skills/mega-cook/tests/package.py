"""Check the package itself, no browser: python tests/package.py [OLD_SKILL_DIR]"""
import json, os, re, shutil, subprocess, sys, tempfile, time, unicodedata
from urllib.parse import parse_qs, urlsplit
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = (ROOT / "SKILL.md").read_text(encoding="utf-8")
REFS = {p.name: p.read_text(encoding="utf-8") for p in sorted((ROOT / "references").glob("*.md"))}
TEXT = SKILL + "\n".join(REFS.values())
bad = []
SPLIT = 4400  # 1,000 until 23/12, 2,600 until 26/12: the rest lets a split job survive a crash of the app, clears finished chats away, lets only the manager talk to the user, splits unasked and in every app, gives every chat its effort


beside = {name: subprocess.Popen([sys.executable, *flags, "-B", "-X", "utf8", str(ROOT / f"tests/{name}.py")], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, encoding="utf-8", errors="replace") for name, flags in (("ledger", ["-I"]), ("research", []))}


def need(ok, why):
    if not ok:
        bad.append(why)


head = re.match(r"---\n(.*?)\n---\n", SKILL, re.S)
front = dict(line.split(": ", 1) for line in head[1].splitlines()) if head else {}
need(front.get("name") == ROOT.name, "name in SKILL.md differs from the folder")
need(20 < len(front.get("description", "")) <= 1024, "description missing or too long")
need("disable-model-invocation" not in front, "Claude cannot start the skill by itself")
need(re.search(r"^[^\n]*giữ cái này[^\n]*taste\.cjs", SKILL, re.M) and "shelf.py add" in subprocess.run(["node", str(ROOT / "scripts/taste.cjs")], capture_output=True, encoding="utf-8", timeout=30).stderr, "a look they keep or drop in a fresh chat is written down nowhere")
need(re.search(r"^- New [^\n]*\bcover\b[^\n]*→[^\n]*\bnew\b", SKILL, re.M) and not re.search(r"^- Appearance[^\n]*cover", SKILL, re.M), "a new cover does not meet the two questions, idea and sketch")
need("allow_implicit_invocation: true" in (ROOT / "agents/openai.yaml").read_text(encoding="utf-8"), "Codex cannot start the skill by itself")

version = re.search(r"^# MEGA COOK (\d+\.\d+\.\d+)$", SKILL, re.M)
need(version, "SKILL.md names no version like 11.1.0")
if version and (log := ROOT.parents[1] / "CHANGELOG.md").is_file():  # only in the repo, not in an installed copy
    need(re.search(r"^## \[([\d.]+)\]", log.read_text(encoding="utf-8"), re.M)[1] == version[1], "CHANGELOG.md does not begin with the version of SKILL.md")
    for page in ("README.md", "README.vi.md"):
        need(f"badge/version-{version[1]}-" in (log.parent / page).read_text(encoding="utf-8"), f"{page} shows another version")

named = set(re.findall(r"\b([a-z-]+\.md)\b", TEXT)) | {w + ".md" for w in re.findall(r"\b[a-z]+\b", SKILL) if w + ".md" in REFS}
need(named >= set(REFS), f"never mentioned: {sorted(set(REFS) - named)}")
need(not named - set(REFS), f"mentioned but missing: {sorted(named - set(REFS))}")
need(not re.search(r"mega-cook-engine|engine8|detail/|\bE (web|ops|aim|perf|audit|decision|originality|present)\b", TEXT), "still talks about the old engine")
need("STEP_EXAMPLE" not in TEXT, "example step not filled in")
film = ROOT / "scripts/film"
for name in ("index.html", "film.css", "film.js"):
    file = film / name
    need(file.is_file() and file.read_text(encoding="utf-8").strip(), f"missing or empty film/{name}")

used = {}
for run in re.findall(r"S/scripts/([\w.-]+)([^`\n]*)", TEXT):
    used.setdefault(run[0], set()).update(re.findall(r"--[a-z-]+", run[1]))
for flag in re.findall(r"`(--[a-z-]+)", TEXT):
    need(any(flag[2:] in (ROOT / "scripts" / f).read_text(encoding="utf-8") for f in used if (ROOT / "scripts" / f).exists()), f"no script knows {flag}")
for name, flags in sorted(used.items()):
    file = ROOT / "scripts" / name
    if not file.exists():
        bad.append(f"scripts/{name} is missing")
        continue
    source = file.read_text(encoding="utf-8")
    need(all(f[2:] in source for f in flags), f"{name} does not know {sorted(f for f in flags if f[2:] not in source)}")
    cmd = {".py": [sys.executable, "-B", "-X", "utf8", name, "--help"], ".cjs": ["node", name], ".sh": [shutil.which("bash") or "bash", name]}[file.suffix]
    got = subprocess.run(cmd, cwd=file.parent, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30)
    need(got.returncode in (0, 2) and name.split(".")[0] in (got.stdout + got.stderr), f"{name} does not explain how to use it")

os.environ["MEGA_EFFORT"] = "medium"  # the deep way is measured on its own below
KEEPS = tempfile.TemporaryDirectory()  # their notebook of wishes with three real ones in it, never the one of this machine
HOME = {**{k: v for k, v in os.environ.items() if not k.startswith(("CLAUDE", "CODEX"))}, "HOME": KEEPS.name, "USERPROFILE": KEEPS.name}
NODE = shutil.which("node")  # with nothing else on its way: a Claude chat without Codex, which reads the most
ALONE = {**HOME, "CLAUDE_CODE_SESSION_ID": "c", "PATH": os.pathsep.join([str(Path(NODE).parent), str(Path(sys.executable).parent), os.environ.get("SystemRoot", "/usr") + "/System32"])}
for more in (["nói ra trước ý tưởng rồi hỏi xem có hợp ok, rồi mới tới phác thảo demo lên r hỏi có hợp ko"], ["hiện đại, nhưng tinh tế, đẹp và độc lạ, nhìn 1 phát thuận mắt và wow"], ["t muốn luôn luôn tắt reducemotion", "--own", "--means", "their own pages always move, whatever the machine is set to"]):
    subprocess.run(["node", str(ROOT / "scripts/taste.cjs"), "add", *more], env=HOME, check=True, capture_output=True, timeout=30)
IDEAS = ["tame: near-black, one glow", "words: mở từ 1987", "mark: vết giũa", "use: người đứng trước tiệm", "way: one", "end: chìa ở lại", *(f"{n}% | ý số {n} | câu | tay" for n in range(2, 10))]
with tempfile.TemporaryDirectory() as box:
    look = lambda *more: subprocess.run(["node", str(ROOT / "scripts/look.cjs"), box, *more], env=HOME, capture_output=True, encoding="utf-8", timeout=30).stdout
    make = lambda name, text: (Path(box, name).parent.mkdir(parents=True, exist_ok=True), Path(box, name).write_text(text, encoding="utf-8"))
    make("index.html", "<h1>Tiệm Bánh Mây</h1>"); make(".mega/tryout.json", '[{"id":"buoc-cu"}]'); make(".agents/skills/x/SKILL.md", "chữ của skill"); make("node_modules/a.js", "mã người khác")
    small = look()
    need("<h1>Tiệm Bánh Mây</h1>" in small and "buoc-cu" in small, "look hides part of a small project")
    need("chữ của skill" not in small and "mã người khác" not in small, "look shows files that are not the project")
    need("--find" not in small and "# Build or fix" in look("work"), "look does not print the guide it was asked for")
    lots = [look("new").split("Drawn by lot")[-1] for _ in range(2)]
    need(sum(l.startswith("- ") and l.count("; ") == 2 for l in lots[0].splitlines()) == 3 and lots[0] != lots[1] and "NOW" not in look("work", "design"), "a new page does not get its own draw")
    need("--pitch" in look("work", "new").rstrip().splitlines()[-1], "the first steps of a new page are not the last thing read")
    need(all("look FOLDER split" in look(n) for n in ("delegation",)) and "look FOLDER split" not in look("work", "design") + look("split"), "look names chat splitting for the wrong jobs, or not at all")
    page, ideas = lambda: json.loads(Path(box, ".mega/new.json").read_text("utf-8")), "10% | a\n" * 8
    look("--ok", "ừ làm luôn đi"); make(".mega/IDEAS.md", ideas)
    make(".mega/new.json", json.dumps({**page(), "pushed": 1, "rounds": 3, "stage": 1, "posters": [{"name": "vại", "file": ".mega/looks-1/0.png"}]}))
    before, again = page(), look("work", "new")
    need(page() == before and Path(box, ".mega/IDEAS.md").read_text("utf-8") == ideas and all(w in again for w in ("ừ làm luôn đi", "8 in .mega/IDEAS.md", "vại .mega/looks-1/0.png", "1 of 3", "NEXT, step 6")) and "Drawn by lot" not in again and "drawn by lot" not in again, "look new does not go on with an open page")
    afresh = look("new", "--fresh")
    need([page()[k] for k in ("stop", "pushed", "rounds", "stage")] == ["words", 0, 1, 0] and "ok" not in page() and "drawn by lot" in afresh and "A PAGE IS OPEN" not in afresh and [f.read_text("utf-8") for f in Path(box, ".mega").glob("IDEAS*")] == [ideas] and not Path(box, ".mega/IDEAS.md").exists(), "--fresh does not start over, or throws the old ideas away")
    make(".mega/lock.json", json.dumps({"who": "Codex", "id": "abc", "since": time.time() * 1000, "at": time.time() * 1000}))
    need("ANOTHER CHAT WRITES HERE: Codex chat abc, since" in look(), "look does not say that another chat holds the project")
    make(".mega/parts.jsonl", '{"part":"một","state":"working"}\n{"part":"hai","state":"done"}\n')
    need("SPLIT OVER SEVERAL CHATS (1 not done)" in look(), "look does not name an open split job")
    for f in ("lock.json", "parts.jsonl", "new.json"):
        Path(box, ".mega", f).unlink()
    for form in ("NFC", "NFD"):  # the link for a new Codex chat survives Vietnamese letters and everything a link can break on
        there, words = Path(box, "chat", unicodedata.normalize(form, "Tài liệu (thử) & 100% #1 + đủ")), "Đọc viec/thẻ (1).md rồi làm & báo 100% #xong + [hết] 'nhé'!"
        there.mkdir(parents=True)
        out = subprocess.run(["node", str(ROOT / "scripts/chat.cjs"), str(there), words], capture_output=True, encoding="utf-8", timeout=30).stdout.strip()
        link = re.fullmatch(r"\[[^\]]+\]\((codex://new\?[!-~]+)\)", out)
        got = parse_qs(urlsplit(link[1]).query, strict_parsing=True) if link else {}
        need(got.get("prompt") == [words] and os.path.isabs(got.get("path", [""])[0]) and os.path.samefile(got["path"][0], there) and "(" not in link[1], f"the link for a new Codex chat is broken ({form}): {out[:200]}")
        shutil.rmtree(there.parent)
    with tempfile.TemporaryDirectory() as home:
        log = Path(home, "sessions/2026/01/02/rollout-2026-01-02T03-04-05-abc-1.jsonl"); log.parent.mkdir(parents=True)
        told = {k: v for k, v in os.environ.items() if k not in ("MEGA_EFFORT", "CODEX_THREAD_ID")} | {"CODEX_HOME": home}
        turn = lambda level: '{"type":"turn_context","payload":{"effort":"%s"}}\n{"type":"x","payload":"\\"effort\\":\\"xhigh\\""}\n' % level
        def ask(**more):
            Path(box, ".mega/new.json").unlink(missing_ok=True)
            subprocess.run(["node", str(ROOT / "scripts/look.cjs"), box, "new"], env={**told, **more}, capture_output=True, encoding="utf-8", timeout=30)
            return page()["rounds"] == 3
        log.write_text(turn("medium") + turn("xhigh"), encoding="utf-8"); need(ask(CODEX_THREAD_ID="abc-1"), "extra-high effort in Codex is not noticed")
        log.write_text(turn("xhigh") + turn("medium"), encoding="utf-8"); need(not ask(CODEX_THREAD_ID="abc-1", CLAUDE_EFFORT="max"), "an earlier turn or the parent decides the effort in Codex")
        need(ask(CLAUDE_EFFORT="max") and not ask(CLAUDE_EFFORT="high"), "the effort in Claude Code is not noticed")
    make(".mega/shelf.json", '[{"id":"bia-1","img":"x.png","verdict":"rejected","note":"nhìn phèn quá"}]')
    Path(box, ".mega/new.json").unlink(missing_ok=True); look("new"); told_ideas = look("--pitch", *IDEAS)
    need("rejected: bia-1" in look("design") and "shelf.py compare" in look("design") and "nhìn phèn quá" in told_ideas and "bia-1" not in look("work"), "what they said about earlier looks is forgotten")
    for v in (9, 10):
        make(f"demo-v{v}/demo.css", "a{color:red}\n" * 2000); make(f"demo-v{v}/REQUESTS.md", f"lời dặn bản {v}")
    big = look()
    need("a{color:red}" not in big and "--find" in big, "look does not send a big project to the search")
    make("demo-v10/SPEC.md", "User: menu để y như cũ\ndài dòng")
    hits = look("--find", "color:red|lời dặn")
    need("menu để y như cũ" in hits and "dài dòng" not in hits, "the search leaves out what was decided")
    need(all(w in hits for w in ("demo-v10/demo.css", "lời dặn bản 10", "lời dặn bản 9")) and "demo-v9/demo.css" not in hits and len(hits) < 20000, "the search misses the newest code or a note")
    need(0 < big.find("demo-v10/") < big.find("demo-v9/") and "lời dặn bản 10" in big, "look does not put the newest version first")

with tempfile.TemporaryDirectory() as box:
    Path(box, "TRUYEN.txt").write_text("Mưa rơi trên mái hiên.\n" * 6000, encoding="utf-8")
    env = {k: v for k, v in os.environ.items() if k not in ("CLAUDECODE", "CODEX_THREAD_ID")}
    claude, codex, both = (subprocess.run(["node", str(ROOT / "scripts/look.cjs"), box], env={**env, **more}, capture_output=True, encoding="utf-8", timeout=30).stdout for more in ({"CLAUDECODE": "1"}, {}, {"CLAUDECODE": "1", "CODEX_THREAD_ID": "x"}))
    need("Mưa rơi" not in claude + codex + both, "look prints a long text whole")
    own = Path(box, "nha/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe")
    own.parent.mkdir(parents=True); own.touch()
    aim = [subprocess.run(["node", str(ROOT / "scripts/look.cjs"), box, "aim"], env={**env, "USERPROFILE": str(Path(box, "nha")), "HOME": str(Path(box, "nha")), **more}, capture_output=True, encoding="utf-8", timeout=30).stdout for more in ({"CODEX_THREAD_ID": "x"}, {})]
    need("python.exe S/scripts/aim.py" in aim[0] and "`python S/" not in aim[0] and "`python S/scripts/aim.py" in aim[1], "Codex is not told which Python it has")
    need(all(w in claude for w in ("TRUYEN.txt is", "Explore", "haiku", "medium")) and "haiku" not in codex + both, "a long text goes to the cheap reader on Claude, and only there")
    need("haiku" not in big, "look asks for a helper where the search is cheaper")

with tempfile.TemporaryDirectory() as box:  # what is really read: SKILL.md and all that look prints for an empty project
    say = lambda *names: subprocess.run([NODE, str(ROOT / "scripts/look.cjs"), box, *names], env=ALONE, capture_output=True, timeout=60).stdout
    head = len(SKILL.encode())
    sizes = {names: head + (len(say(*names)) if names else 0) for names in [(), ("work", "aim"), ("work", "design"), ("work",), ("work", "motion")]}
    # A new page is read in four answers, each at its moment: the idea, how to tell it, the sketch, the building. Together they count as one.
    big = ("work", "design", "new", "motion")
    answers = [say(*big), say("--pitch", *IDEAS), say("--ok", "ừ được đó")]
    file = Path(box, ".mega/new.json"); file.write_text(json.dumps({**json.loads(file.read_text("utf-8")), "posters": [{"name": "a", "size": "1440x900", "file": ".mega/new.json"}]}), "utf-8")
    with open(Path(box, ".mega/IDEAS.md"), "a", encoding="utf-8") as f: f.write("\nposter: a\n")
    answers.append(say("--ok", "đẹp, làm đi"))
    need(all(answers), "a new page does not get through its two stops")
    need(b"You draw" in answers[2] and b"You draw" not in answers[3] and b"astra.sh" not in answers[2] + answers[3], "a Claude chat without Codex is not measured")
    # Not this one draw, the longest that can come: three different ones out of every row.
    lot = json.loads(subprocess.run(["node", "-p", "JSON.stringify(require(process.argv[1]).LOT)", str(ROOT / "scripts/look.cjs")], capture_output=True, encoding="utf-8", timeout=30).stdout)
    drawn = [t.encode() for row in lot for t in row if t.encode() in answers[0]]
    need(len(drawn) == 9, f"nine traits are drawn, found {len(drawn)}")
    steps = [len(a) for a in answers]; steps[0] += sum(len(t.encode()) for row in lot for t in sorted(row, key=lambda t: len(t.encode()))[-3:]) - sum(map(len, drawn))
    sizes[big] = head + sum(steps)
    shutil.rmtree(Path(box, ".mega")); say(*big)
    waived = head + steps[0] + len(say("--ok", "làm luôn đi"))
size = lambda *names: sizes[names]
with tempfile.TemporaryDirectory() as box:
    from PIL import Image
    pic = lambda name, w, h: Image.new("RGB", (w, h), "#a33").save(Path(box, name)) or str(Path(box, name))
    cover = lambda out, *more: subprocess.run([sys.executable, "-B", "-X", "utf8", str(ROOT / "scripts/tools.py"), "cover", str(Path(box, out)), *more], capture_output=True, encoding="utf-8", timeout=30)
    front = pic("f.png", 1748, 2480)
    fine, thin, wrong = cover("1.png", front, "--mm", "148", "210", "--spine", pic("s.png", 142, 2480), "--back", front), cover("2.png", front, "--mm", "148", "210", "--spine", pic("t.png", 47, 2480)), cover("3.png", pic("g.png", 600, 600), "--mm", "148", "210")
    need(fine.returncode == 0 and "sizes fit" in fine.stdout and "spine" in fine.stdout and Image.open(Path(box, "1.png")).size[1] == 794 + 34 + 290, "the cover sheet is not at true size: " + fine.stdout + fine.stderr)
    need(thin.returncode == 1 and "too thin for words" in thin.stdout, "a spine too thin for words is not named")
    need(wrong.returncode == 1 and "expected 148.0" in wrong.stdout and "dots per inch" in wrong.stdout, "a cover of the wrong shape or too few dots is not named")
ASKS = [  # request, files V11 reads, files V8.1's own routing names
    ("nhìn phèn quá + một ảnh", ("work", "design"), "brief work qa flow direction"),
    ("sửa ô gmail", ("work",), "brief work qa flow"),
    ("làm trang mới", ("work", "design", "new", "motion"), "brief work qa flow direction v8 critique delegation motion animate-bridge"),
    ("cho mượt, giữ nguyên hình", ("work", "motion"), "work qa flow direction motion"),
    ("bìa sách", ("work", "design", "new", "motion"), "brief work qa flow direction"),
    ("bật demo cho t xem", (), "preview"),
]
for name, p in beside.items():  # started at the top, they take the longest
    said = p.communicate(timeout=600)[0]
    need(p.returncode == 0, f"{name}: " + said[-600:])
need("soft" in REFS["motion.md"], "nobody says that a scene which saves itself is only seen soft here")
need(all(re.search(row, REFS["delegation.md"], re.M) for row in (r"^\| new web page \| Astra xhigh.*24/12", r"^\| cover, poster, any still picture \| Astra xhigh.*Opus")) and "has not looked yet" not in REFS["delegation.md"], "who the user chose to draw is not in the table")
need(len(REFS["research.md"].encode()) <= 2560, "research.md over 2.5 KB")
need(len(REFS.get("split.md", "").encode()) in range(1, SPLIT + 1), "split.md missing or over its ceiling")
need(size() <= 1950, "SKILL.md over 1950 bytes")
need("before the work ask once" in SKILL and "Ask for help by yourself" in REFS["delegation.md"], "nobody offers the user a helper")  # 1,500 until 26/12, now it also says when to split
need(re.search(r"^- \*\*Two or more big parts[^\n]*add split[^\n]*unasked", SKILL, re.M) and "design or not" in SKILL.split("---")[1], "a big job is split only when somebody asks for it")
need(all(w in REFS["split.md"] for w in ("Effort per card", "set_session_effort", "archive_session", "The user hears only the manager")), "split chats get no effort, stay lying about, or all talk to the user")
need(max(size("work", "aim"), size("work", "design")) <= 7400, "an ordinary fix reads over 7400 bytes")  # 7,000 until 26/12, then the lines about splitting and asking for helpers
need(size("work", "design", "new", "motion") <= 13350, "a large design reads over 13350 bytes when the lot falls badly")
need(head + sum(steps[:2]) <= 6000, "up to the idea in words over 6000 bytes are read")
need(waived <= 13350, f"a new page without the two questions reads {waived} bytes, over 13350")
print("new page, answer by answer: idea %d, telling it %d, sketch %d, building %d byte" % tuple(steps))
old = Path(sys.argv[1]) if len(sys.argv) > 1 else None
for ask, new, before in ASKS:
    was = sum((old / f).stat().st_size for f in ["SKILL.md", *(f"references/{n}.md" for n in before.split())]) if old else 0
    print(f"{ask:<28}{size(*new):>7} byte" + (f"   V8.1 {was:>6} byte" if old else ""))
print("\n".join("SAI: " + b for b in bad) or "gói đạt")
sys.exit(bool(bad))

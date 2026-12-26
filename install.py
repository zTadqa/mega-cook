"""python install.py            put MEGA COOK into Claude Code, Codex, Antigravity and Copilot (only the ones found on this machine, OpenCode reads Claude Code's)
python install.py rollback   put back what was there before the last install"""
import hashlib, os, re, shutil, sys, time
from pathlib import Path

HOME = Path(os.environ.get("MEGA_HOME") or Path.home())
SRC = Path(__file__).resolve().parent / "skills/mega-cook"
KEEP = HOME / ".mega-cook/installed-before"
KNOWN = (".claude", ".codex", ".gemini/config", ".copilot")  # not ~/.agents: Codex would show the skill twice
HOSTS = [n for n in KNOWN if (HOME / n).is_dir()]
OLD = ("mega-cook", "mega-cook-v11")  # the second is the name of the trial

VERSION = re.search(r"^# MEGA COOK (\S+)", (SRC / "SKILL.md").read_text(encoding="utf-8"), re.M)[1]


def mark(folder):
    skip = {"tests", "__pycache__"}
    return {p.relative_to(folder).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in folder.rglob("*") if p.is_file() and not skip & set(p.relative_to(folder).parts)}


def install():
    if not HOSTS:
        raise SystemExit("None of these found, nothing installed: " + ", ".join("~/" + n for n in KNOWN))
    while (stamp := KEEP / time.strftime("%Y%m%d-%H%M%S")).exists():
        time.sleep(0.2)
    for host in HOSTS:
        skills, new = HOME / host / "skills", HOME / host / "skills/.mega-cook-new"
        if new.exists():
            shutil.rmtree(new)
        shutil.copytree(SRC, new, ignore=shutil.ignore_patterns("tests", "__pycache__"))
        if mark(new) != mark(SRC):
            shutil.rmtree(new)
            raise SystemExit(f"{host}: the copy differs from the source, nothing changed there.")
        (stamp / host).mkdir(parents=True)
        for name in OLD:
            if (skills / name).exists():
                shutil.move(skills / name, stamp / host / name)
        new.rename(skills / "mega-cook")
        print(f"{host}: MEGA COOK {VERSION} installed, before it: {', '.join(p.name for p in (stamp / host).iterdir()) or 'nothing'}")
    print(f"Kept in {stamp}\nBack: python install.py rollback")


def rollback():
    stamps = sorted(p for p in KEEP.glob("2*") if p.is_dir()) if KEEP.is_dir() else []
    if not stamps:
        raise SystemExit("Nothing to go back to.")
    last = stamps[-1]
    for host in (n for n in KNOWN if (last / n).is_dir()):
        now = HOME / host / "skills/mega-cook"
        if now.exists():
            (KEEP / "undone" / last.name / host).mkdir(parents=True, exist_ok=True)
            shutil.move(now, KEEP / "undone" / last.name / host / "mega-cook")
        for p in list((last / host).iterdir()):
            shutil.move(p, HOME / host / "skills" / p.name)
        print(f"{host}: back to the state before {last.name}")
    shutil.rmtree(last)


{"install": install, "rollback": rollback}.get((sys.argv + ["install"])[1], lambda: print(__doc__))()

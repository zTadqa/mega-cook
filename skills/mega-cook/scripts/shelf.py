"""Keep small grayscale references and compare the same scene across revisions."""
import argparse
import json
import math
import re
import secrets
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps
sys.path.insert(0, str(Path(__file__).parent))
from tools import place


def tile(source):
    with Image.open(source) as im:
        return ImageOps.pad(ImageOps.exif_transpose(im).convert("L"), (160, 160), color=235)


def hide(words):
    """Nobody's phone number or address goes into a file that OneDrive carries around. The same as in taste.cjs."""
    words = re.sub(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", "[ẩn]", words)
    return re.sub(r"(?<!\d)(?<!\d\.)(?!\d\d?[.-]\d\d?[.-]\d{4})\(?(?:\+84(?:[ ().-]{0,2}0)?|84(?= ?[35789])|0(?=[235789]))\)?(?:[ ().-]{0,2}2(?:[ ().-]{0,2}\d){7,9}|[ ().-]{0,2}[35789](?:[ ().-]{0,2}\d){7,8})(?!\d|\.\d{3})", "[ẩn]", words)


def main():
    cli = argparse.ArgumentParser()
    commands = cli.add_subparsers(dest="action", required=True)
    add, compare = (commands.add_parser(name) for name in ("add", "compare"))
    for parser in (add, compare):
        parser.add_argument("dir", type=place)
        parser.add_argument("--img", type=place, required=True)
    add.add_argument("--id", required=True)
    add.add_argument("--verdict", choices=("liked", "rejected", "open"), required=True)
    add.add_argument("--note", required=True)
    compare.add_argument("--out", type=place, required=True)
    args = cli.parse_args()
    index = args.dir / "shelf.json"
    rows = json.loads(index.read_text("utf8")) if index.exists() else []
    new = tile(args.img)
    if args.action == "add":
        args.dir.mkdir(parents=True, exist_ok=True)
        i = next((i for i, row in enumerate(rows) if row["id"] == args.id), len(rows))
        old = rows[i].get("img") if i < len(rows) else None
        filename = f"scene-{i:04d}-{secrets.token_hex(6)}.png"
        new.save(args.dir / filename)
        if i == len(rows):
            rows.append(dict(id=args.id))
        rows[i].update(img=filename, verdict=args.verdict, note=hide(args.note))
        part = index.with_suffix(".part")  # killed in the middle it leaves the old notebook whole
        part.write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n", "utf8")
        part.replace(index)
        if old and re.fullmatch(r"scene-\d+(?:-[0-9a-f]+)?\.png", old):
            (args.dir / old).unlink(missing_ok=True)
        return
    rows = [r for r in rows if r.get("img")]
    cols = min(5, math.ceil(math.sqrt(len(rows)+1)))
    sheet = Image.new("RGB", (cols*172, math.ceil((len(rows)+1)/cols)*196), "white")
    draw = ImageDraw.Draw(sheet)
    for i, row in enumerate([dict(id="NEW", verdict="")] + rows):
        x, y = 6+i%cols*172, 6+i//cols*196
        sheet.paste(tile(args.dir / row["img"]) if i else new, (x, y))
        bad = row["verdict"] == "rejected"
        if bad:
            draw.rectangle((x-2, y-2, x+161, y+161), outline="red", width=3)
        draw.text((x, y+165), ("X " if bad else "")+row["verdict"]+"  "+row["id"][:15], fill="red" if bad else "black")
    sheet.thumbnail((900, 900), Image.Resampling.LANCZOS)
    sheet.save(args.out)


if __name__ == "__main__":
    main()

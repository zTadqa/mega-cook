# Find the exact spot

List every picture in order, repeats too: version, screen, region, and the words that came with it. Open each original: a small grid to find the place, then a 1:1 crop. A still proves neither movement nor a font name.
The mark says where, the words say what. A general complaint never opens a locked part.

If the target is obvious, skip mapping. Otherwise use native pixels.
1. `node S/scripts/capture.cjs PAGE NEW_DIR --widths 1440 --map` writes `map-w1440.json`.
2. `python S/scripts/aim.py MAP --query "their words"` proposes it. Add `--mark X Y` for an arrow tip, `--circle ORIGINAL MARKED` for one hard-edged red outline on a lossless copy, `--lock ID` per locked object, `--previous CONFIRMED.json` for a follow-up on the same capture.
3. If a soft edge defeats detection, inspect the mark at 1:1 and use its verified centre with `--mark`. `python S/scripts/tools.py crop OUT IMG X Y W H`, then check with your eyes.

"Những cái dưới X" means the whole group of peers, across columns. Check the full group. Pause only the affected edit if a conflict, missing peer or lock remains. Identify targets again on new revisions.

After the fix, `changed` in tryout names only the marked part. For a picture: `python S/scripts/tools.py diff OUT BEFORE AFTER --allow X,Y,W,H --require X,Y,W,H`
For a single gap save RULE before editing as `{"scope":"SCOPE OF THE BEFORE MAP","anchor":"#heading","target":"#photo","axis":"y","gap":44}`, then `python S/scripts/aim.py BEFORE_MAP --verify-gap AFTER_MAP RULE`. Use stable IDs and a fresh AFTER at the same size and scale. Check the intended result, too.

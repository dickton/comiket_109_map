"""Match private one-per-line requests to the public Day 1 directory, entirely offline."""
import argparse
from collections import defaultdict
import json
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
def read(path):
    return json.loads(path.read_text("utf-8-sig"))

def normalize(value):
    return unicodedata.normalize("NFKC", value).strip()

def space_key(value):
    value = re.sub(r"[\s‐−－-]", "", normalize(value)).replace("东","東")
    m = re.fullmatch(r"([東南西]?)([^0-9])([0-9]{1,2})([aAbB]{0,2})",value)
    if not m:
        return None
    area, block, desk, side = m.groups()
    if not area:
        area = "南" if block.isascii() and block.islower() else "西" if "ぁ"<=block<="ん" else "東"
    block = block.lower() if area=="南" else block.upper()
    return f"{area}{block}{int(desk):02d}{side.lower()}"

def match(lines, rows, galleries):
    exact, tables, names, accounts = {}, defaultdict(set), defaultdict(set), defaultdict(set)
    for r in rows:
        s = r["space"]
        exact[s] = r
        tables[re.sub("ab?$|b$","",s)].add(s)
        names[normalize(r["name"]).casefold()].add(s)
    for path in galleries:
        for rec in read(path)["rows"]:
            cid, name, _, s = rec[:4]
            if (s in exact and exact[s]["name"]==name and
                exact[s]["directory"].endswith(f"/{cid}/") and isinstance(rec[9],str)
                and re.fullmatch(r"[a-zA-Z0-9_]{1,15}",rec[9])):
                accounts[rec[9].casefold()].add(s)
    marks, pending = {}, []
    for raw in lines:
        value, _, note = raw.partition("\t")
        value = normalize(value)
        if not value:
            continue
        acct = re.fullmatch(r"(?:@|https?://(?:www\.)?(?:x|twitter)\.com/)([\w]{1,15})/?(?:\?.*)?",value,re.I|re.ASCII)
        k = space_key(value)
        if acct:
            choices = accounts[acct[1].casefold()]
        elif k:
            choices = {k} if k in exact else tables[k]
        else:
            choices = names[value.casefold()]
        if len(choices)!=1 or len(note)>240:
            pending.append([value,sorted(choices),note])
            continue
        s = next(iter(choices))
        if note and marks.get(s) and marks[s]!=note:
            pending.append([value,[s],note])
        else:
            marks[s] = note or marks.get(s,"")
    return marks,pending

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("input", type=Path)
    ap.add_argument("--name", required=True)
    ap.add_argument("--gallery-dir", type=Path)
    args=ap.parse_args()
    if not 1<=len(args.name.strip())<=32:
        ap.error("Layer name must be 1–32 characters")
    paths=list(args.gallery_dir.glob("gallery_*-d1.json")) if args.gallery_dir else []
    if args.gallery_dir and not paths:
        ap.error("No Day 1 gallery snapshots in that folder")
    marks,pending=match(args.input.read_text("utf-8-sig").splitlines(),
                        read(ROOT/"data/c109_day1.json")["rows"],paths)
    folder=ROOT/"private"
    folder.mkdir(exist_ok=True)
    base=folder/args.input.stem
    for suffix, data in [(".private-layer.json",dict(name=args.name.strip(),color="#9333ea",marks=marks)),(".pending.json",pending)]:
        with Path(str(base)+suffix).open("x",encoding="utf8") as f:
            json.dump(data,f,ensure_ascii=False,indent=2)
    print(f"{len(marks)} matched spaces, {len(pending)} for private review")
if __name__=="__main__":
    main()

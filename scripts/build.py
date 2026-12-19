#!/usr/bin/env python3
"""Build the offline single-file C109 map (Python 3, no dependencies)."""
import json
import hashlib
import base64
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "c109_day1.json"

def validate(data):
    for key in ("ips", "children", "blocks", "rows", "east7_tables", "meta"):
        if key not in data:
            raise ValueError(f"Missing data field: {key}")
    keys = {(b["h"], b["k"]) for b in data["blocks"]}
    seen = set()
    for row in data["rows"]:
        for key in ("day", "space", "hall", "name", "ips"):
            if key not in row:
                raise ValueError(f"Missing row field {key}: {row}")
        space = row["space"]
        if space in seen:
            raise ValueError(f"Duplicate space: {space}")
        seen.add(space)
        if not set(row["ips"] + row.get("lab_ips", [])) <= data["ips"].keys():
            raise ValueError(f"Unknown tag: {space}")
        area = {"E": "east123", "W": "west12", "S": "south12"}[row["hall"][0]]
        tables = data["east7_tables"] if row["hall"]=="E7" else data["tables"][area]
        if tables[re.sub("ab?$|b$", "", space[1:])] != row["position"]:
            raise ValueError(f"Wrong position: {space}")
        match = re.fullmatch(r"[東西南]([^0-9]+)\d+(?:ab|a|b)?", space)
        if row["day"] != 1 or not match or (row["hall"], match.group(1)) not in keys:
            raise ValueError(f"Invalid hall/space: {space} ({row['hall']})")
        if not isinstance(row["ips"], list) or not all(isinstance(x, str) for x in row["ips"]):
            raise ValueError(f"Invalid IP tags: {space}")
    for desk, xy in data["east7_tables"].items():
        if not re.fullmatch(r"[A-Z]\d+", desk) or not isinstance(xy, list) or len(xy) != 2 or not all(isinstance(x, (float, int)) for x in xy):
            raise ValueError(f"Invalid desk coordinate: {desk}")

def public_layers(data, folder=ROOT / "layers", *, players=False):
    spaces = {r["space"] for r in data["rows"]}
    names = set()
    layers = []
    for path in sorted(folder.glob("*.public.json")):
        if path.is_symlink():
            raise ValueError(f"Symlink not allowed: {path.name}")
        layer = json.loads(path.read_text("utf-8-sig"))
        fields = {"public","name","color","marks"}
        if players:
            fields.add("plans")
        if (not isinstance(layer, dict) or set(layer) != fields
                or layer["public"] is not True or not isinstance(layer["name"],str)
                or not 1 <= len(layer["name"].strip()) <= 32 or layer["name"].strip() in names
                or layer["color"] not in ("#d97706","#9333ea","#059669","#db2777","#0369a1","#b91c1c")
                or not isinstance(layer["marks"],dict)
                or any(s not in spaces or not isinstance(note,str) or len(note)>240
                       for s,note in layer["marks"].items())):
            raise ValueError(f"Invalid public layer: {path.name}")
        if players:
            plans = layer["plans"]
            if (not isinstance(plans, dict) or not plans
                    or not re.fullmatch(r"[a-zA-Z0-9_-]{1,24}", layer["name"])
                    or any(not title.strip() or len(title)>24 or not isinstance(ids,list)
                           or not ids or not all(isinstance(i,str) for i in ids)
                           or len(ids)!=len(set(ids)) for title,ids in plans.items())
                    or {s for ids in plans.values() for s in ids} != set(layer["marks"])):
                raise ValueError(f"Invalid player plans: {path.name}")
        names.add(layer["name"].strip())
        layers.append(layer)
    return layers

def enrich(data):
    def read(key):
        return json.loads(DATA.with_name(key + ".json").read_text("utf-8"))

    accounts, characters = read("accounts"), read("characters")
    items = read("items")
    data["itemKinds"] = items["categories"]
    for source in ("catalog", "announced"):
        for key, kinds in items[source].items():
            if not isinstance(kinds, list) or not kinds or not set(kinds) <= set(data["itemKinds"]):
                raise ValueError(f"Invalid item types for {key}")
    for row in data["rows"]:
        match = re.search(r"/circle/(\d+)/", row["directory"])
        if match and match[1] in items["catalog"]:
            row["catalogItems"] = items["catalog"].pop(match[1])
        if row["space"] in items["announced"]:
            if not row.get("event_ip"):
                raise ValueError(f"Missing announcement for {row['space']}")
            row["plannedItems"] = items["announced"].pop(row["space"])
        if match and match[1] in accounts:
            row["x"] = accounts.pop(match[1])
            if not re.fullmatch(r"[A-Za-z0-9_]{1,15}", row["x"]):
                raise ValueError(row["space"])
        if row["space"] in characters:
            row["characters"] = characters.pop(row["space"])
    if accounts or characters or items["catalog"] or items["announced"]:
        raise ValueError("Unmatched circle metadata")

    booths = data["exhibitors"] = read("exhibitors")
    if len({b["no"] for b in booths}) != len(booths):
        raise ValueError("Duplicate exhibitor number")
    for i, b in enumerate(booths):
        x, y, w, h = b["box"]
        if (b["area"] not in ("west", "south") or min(x,y)<0 or min(w,h)<=0
                or not 16 <= b["page"] <= 37 or not re.fullmatch(r"\d{3,4}", b["no"])
                or ("url" in b and not re.fullmatch(r"https://[^@\s]+", b["url"]))
                or ("x" in b and not re.fullmatch(r"\w{1,15}", b["x"], re.ASCII))):
            raise ValueError(b["no"])
        for other in booths[:i]:
            a, c, width, height = other["box"]
            if (other["area"] == b["area"] and x < a+width and a < x+w
                    and y < c+height and c < y+h):
                raise ValueError(f"Overlapping booths {other['no']} and {b['no']}")


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    validate(data)
    enrich(data)
    data["layers"]=public_layers(data)
    data["players"]=public_layers(data, ROOT / "players", players=True)
    template = (ROOT / "src" / "index.template.html").read_text(encoding="utf-8")
    # Escaping '<' prevents data strings from closing the JSON script element.
    replacements = {
        "<!-- STYLE -->": (ROOT / "src" / "style.css").read_text(encoding="utf-8").strip(),
        "<!-- DATA -->": json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
        "<!-- APP -->": "\n".join((ROOT / "src" / f).read_text(encoding="utf-8-sig").strip() for f in ("view.js", "layers.js", "cards.js", "company.js", "app.js")),
    }
    for marker, value in replacements.items():
        if template.count(marker) != 1:
            raise ValueError(f"Expected exactly one marker: {marker}")
        template = template.replace(marker, value, 1)
    # Hash the exact executable script after substitution; HTML parsers normalize CRLF.
    js = template.split("<script>")[-1].split("</script>")[0]
    digest = base64.b64encode(hashlib.sha256(js.encode("utf-8")).digest()).decode("ascii")
    template = template.replace("<!-- SCRIPT_HASH -->", digest, 1)
    out = ROOT / "dist" / "index.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(template, encoding="utf-8", newline="\n")
    print(f"Built {out.relative_to(ROOT)}: {len(data['rows'])} circles, {len(data['east7_tables'])} East 7 table coordinates.")

if __name__ == "__main__":
    main()

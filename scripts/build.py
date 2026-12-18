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

def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    validate(data)
    template = (ROOT / "src" / "index.template.html").read_text(encoding="utf-8")
    # Escaping '<' prevents data strings from closing the JSON script element.
    replacements = {
        "<!-- STYLE -->": (ROOT / "src" / "style.css").read_text(encoding="utf-8").strip(),
        "<!-- DATA -->": json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
        "<!-- APP -->": (ROOT / "src" / "app.js").read_text(encoding="utf-8").strip(),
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

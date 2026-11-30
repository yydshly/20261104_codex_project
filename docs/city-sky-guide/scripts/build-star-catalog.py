"""Build the browser subset from the two original files documented in data/SOURCES.md."""

import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path


OUTPUT = Path(__file__).resolve().parents[1] / "data" / "stars.js"
CATALOG_SHA256 = "8e3ff9e67445e558a759b117910850cff1b1d4d492f45f715c2ee2db3d869bac"
FIGURES_SHA256 = "1f2f5ffd6c9e25a7d0dcfdbf1f756e2db03dd3b8ed4ec016a2839b09f6b0fe1e"
CHINESE_NAMES = {
    "Polaris": "北极星", "Vega": "织女星", "Altair": "牛郎星", "Deneb": "天津四",
    "Dubhe": "天枢", "Merak": "天璇", "Phecda": "天玑", "Megrez": "天权",
    "Alioth": "玉衡", "Mizar": "开阳", "Alkaid": "摇光", "Alcor": "辅星",
    "Sirius": "天狼星", "Betelgeuse": "参宿四", "Rigel": "参宿七", "Bellatrix": "参宿五",
    "Saiph": "参宿六", "Alnitak": "参宿一", "Alnilam": "参宿二", "Mintaka": "参宿三",
    "Procyon": "南河三", "Capella": "五车二", "Aldebaran": "毕宿五",
    "Arcturus": "大角星", "Antares": "心宿二", "Spica": "角宿一", "Regulus": "轩辕十四",
    "Denebola": "五帝座一", "Fomalhaut": "北落师门", "Canopus": "老人星",
    "Achernar": "水委一", "Castor": "北河二", "Pollux": "北河三",
    "Algol": "大陵五", "Hamal": "娄宿三", "Caph": "王良一", "Schedar": "王良四",
    "Cih": "策", "Ruchbah": "阁道三", "Segin": "阁道二",
    "Alpheratz": "壁宿二", "Algenib": "壁宿一", "Scheat": "室宿二", "Markab": "室宿一",
}
STORY_STAR_NAMES = {
    17702: ("昴宿六", "Alcyone"),
    26451: ("天关", "Zeta Tauri"),
    59747: ("十字架四", "Imai"),
    60718: ("十字架二", "Acrux"),
    61084: ("十字架一", "Gacrux"),
    62434: ("十字架三", "Mimosa"),
    68702: ("马腹一", "Hadar"),
    71683: ("南门二", "Rigil Kentaurus"),
}
FIGURES = [
    ("AST modern BDr", "dipper", "北斗七星"),
    ("AST modern STr", "summer", "夏季大三角"),
    ("AST modern GSP", "autumn-square", "秋季四边形"),
    ("CON modern Ori", "orion", "猎户座"),
    ("CON modern Cas", "cassiopeia", "仙后座"),
    ("CON modern UMi", "ursa-minor", "小熊座"),
    ("CON modern CMa", "canis-major", "大犬座"),
    ("CON modern Cyg", "cygnus", "天鹅座"),
    ("CON modern Lyr", "lyra", "天琴座"),
    ("CON modern Aql", "aquila", "天鹰座"),
    ("CON modern Per", "perseus", "英仙座"),
    ("CON modern Aur", "auriga", "御夫座"),
    ("CON modern Tau", "taurus", "金牛座"),
    ("CON modern Gem", "gemini", "双子座"),
    ("CON modern Leo", "leo", "狮子座"),
    ("CON modern Sco", "scorpius", "天蝎座"),
    ("CON modern Boo", "bootes", "牧夫座"),
    ("CON modern Peg", "pegasus", "飞马座"),
    ("CON modern And", "andromeda", "仙女座"),
    ("CON modern Cru", "crux", "南十字座"),
]


def verify(path, expected):
    actual = hashlib.sha256(path.read_bytes()).hexdigest()
    if actual != expected:
        raise ValueError(f"Unexpected input version for {path} (SHA-256 {actual})")


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def build(catalog, figures):
    verify(catalog, CATALOG_SHA256)
    verify(figures, FIGURES_SHA256)
    stars, names = [], {}
    with gzip.open(catalog, "rt", encoding="utf-8", newline="") as catalog_stream:
        for entry in csv.DictReader(catalog_stream):
            if not entry["hip"] or float(entry["mag"]) > 6:
                continue
            hip = int(entry["hip"])
            stars.append([hip, round(float(entry["ra"]) * 15, 6), float(entry["dec"]),
                          float(entry["mag"]), float(entry["ci"]) if entry["ci"] else None])
            proper = entry["proper"]
            if proper in CHINESE_NAMES:
                names[hip] = {"zh": CHINESE_NAMES[proper], "en": proper}
    stars.sort(key=lambda row: (row[3], row[0]))
    hip_ids = {row[0] for row in stars}
    assert len(hip_ids) == len(stars) and len(names) == len(CHINESE_NAMES)
    assert STORY_STAR_NAMES.keys() <= hip_ids
    names.update({hip: {"zh": zh, "en": en} for hip, (zh, en) in STORY_STAR_NAMES.items()})

    skyculture = json.loads(figures.read_text(encoding="utf-8"))
    groups = {group["id"]: group for group in skyculture["asterisms"] + skyculture["constellations"]}
    patterns = []
    for source_id, short_id, chinese_name in FIGURES:
        edges = []
        for line in groups[source_id]["lines"]:
            for start, end in zip(line, line[1:]):
                if start in hip_ids and end in hip_ids:
                    edges.append([start, end])
        patterns.append({"id": short_id, "name": chinese_name, "edges": edges})
    assert all(pattern["edges"] for pattern in patterns)

    source_note = (
        "// HYG v4.0 (David Nash, Astronexus) and Stellarium modern sky culture. CC BY-SA 4.0.\n"
        "// Attribution, upstream versions and modifications: ./SOURCES.md.\n"
        "// [HIP, J2000 RA (deg), J2000 Dec (deg), apparent V magnitude, B-V color index or null].\n"
    )
    output = (source_note + "export const stars = [\n" + ",\n".join(encode(row) for row in stars)
              + "\n];\n\nexport const starNames = " + encode(dict(sorted(names.items())))
              + ";\n\nexport const patterns = [\n" + ",\n".join(encode(p) for p in patterns) + "\n];\n")
    with OUTPUT.open("w", encoding="utf-8", newline="\n") as stream:
        stream.write(output)
    print(f"{len(stars)} stars, {len(names)} labels, {len(patterns)} patterns.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hyg_gzip", type=Path)
    parser.add_argument("stellarium_index", type=Path)
    args = parser.parse_args()
    build(args.hyg_gzip, args.stellarium_index)

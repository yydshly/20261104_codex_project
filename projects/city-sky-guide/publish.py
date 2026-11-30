"""Publish the existing app to docs/city-sky-guide without copying local caches.

Run with Python 3.10+: python -X utf8 projects/city-sky-guide/publish.py --source PATH
The published directory contains the runnable source; assets are stored once.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "docs" / "city-sky-guide"
TEXT = {".js", ".mjs", ".css", ".html", ".json", ".md", ".txt", ".py", ".webmanifest"}
MEDIA = {".json", ".png", ".jpg", ".jpeg", ".webp", ".svg", ".glb", ".gltf", ".bin", ".mp3", ".ogg", ".wav", ".txt", ".md", ".woff", ".woff2", ".ttf", ".otf"}
ROOT_FILES = {"README.md", "ROOM-LIGHTS.md", "package.json", "package-lock.json", "calendar.webmanifest"}
DESCRIPTION = "从真实地点与时间出发，认识星星、听月亮故事，安静看星空或拍照，留下自己的观察与感受。"
SITE = "https://yydshly.github.io/20261104_codex_project/city-sky-guide/"


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def public_metadata(value):
    if isinstance(value, dict):
        return {k: public_metadata(v) for k, v in value.items() if k not in {"generatedPath", "output_hint", "localPath"}}
    if isinstance(value, list):
        return [public_metadata(v) for v in value]
    if isinstance(value, str) and re.match(r"^[A-Za-z]:[\\/]", value):
        return "[local path omitted]"
    return value


def candidate_files(source: Path):
    for file in sorted(source.iterdir()):
        if file.is_file() and (file.name in ROOT_FILES or file.suffix in {".js", ".mjs", ".css", ".html"}):
            yield file
    for folder in ["assets", "vendor", "data", "tests", "scripts"]:
        for file in sorted((source / folder).rglob("*")):
            if not file.is_file():
                continue
            parts = file.relative_to(source).parts
            if any(p.startswith(".") or p in {"__pycache__", "source", "node_modules"} for p in parts):
                continue
            if folder == "assets" and file.suffix.lower() not in MEDIA:
                continue
            if folder in {"tests", "scripts"} and file.suffix not in {".js", ".mjs", ".py", ".md"}:
                continue
            yield file


def check_site():
    paths = {p.relative_to(DEST).as_posix(): p for p in DEST.rglob("*") if p.is_file()}
    missing, secrets = [], []
    references, recordings = 0, 0
    credential = re.compile(rb"(?:ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|sk-[A-Za-z0-9_-]{30,}|AKIA[A-Z0-9]{16})")
    for rel, file in paths.items():
        if file.stat().st_size > 95 * 1024 * 1024:
            raise ValueError(f"Oversized published file: {rel}")
        if any(part in {"node_modules", "outputs", "design-reviews", "source", ".git"} for part in Path(rel).parts):
            raise ValueError(f"Local-only directory in publication: {rel}")
        if file.suffix in TEXT:
            data = file.read_bytes()
            if credential.search(data):
                secrets.append(rel)
        if rel.startswith("assets/tour/") and file.suffix == ".json":
            value = json.loads(file.read_text(encoding="utf-8"))
            if isinstance(value, str):
                decoded = base64.b64decode(value, validate=True)
                if len(decoded) < 100:
                    raise ValueError(f"Empty narration: {rel}")
                recordings += 1
        if file.suffix not in {".html", ".js", ".css"} or rel.startswith(("tests/", "scripts/")):
            continue
        content = file.read_text(encoding="utf-8")
        # Ignore documentation examples, such as GLTFLoader's sample texture URL.
        if file.suffix == ".js":
            content = re.sub(r"(?m)^\s*//.*$", "", content)
            content = re.sub(r"/\*.*?\*/", "", content, flags=re.S)
        for reference in re.findall(r'''["'](\.{1,2}/[^\s"'<>]+)["']''', content):
            name = unquote(urlsplit(reference).path)
            if "${" in name or name.startswith("./api/") or not name:
                continue
            extension = Path(name).suffix.lower()
            if extension and extension not in MEDIA | TEXT | {".webmanifest"}:
                continue
            references += 1
            local = file.parent / name
            root_relative = DEST / name
            # Content catalogs deliberately store document-relative assets.
            if not local.exists() and not root_relative.exists():
                missing.append({"file": rel, "reference": reference})
    if secrets:
        raise ValueError("Potential credentials in publication: " + ", ".join(secrets))
    if missing:
        raise ValueError("Missing runtime resources: " + json.dumps(missing[:20], ensure_ascii=False))
    return {"files": len(paths), "bytes": sum(p.stat().st_size for p in paths.values()),
            "checkedReferences": references, "validatedNarrationClips": recordings,
            "missingReferences": [], "credentialFindings": []}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT / "city-sky-guide")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if args.check:
        print(json.dumps(check_site(), ensure_ascii=False))
        return
    source = args.source.resolve()
    if not (source / "index.html").is_file() or source == DEST.resolve():
        raise ValueError("Choose an existing development directory distinct from the published directory.")
    DEST.mkdir(parents=True, exist_ok=True)
    files = []
    for file in candidate_files(source):
        if file.is_symlink():
            raise ValueError(f"Symlink is not a publishable source: {file.name}")
        rel = file.relative_to(source).as_posix()
        data = file.read_bytes()
        if file.suffix in TEXT:
            data = data.replace(b"\r\n", b"\n")
        if file.suffix == ".json" and data.lstrip().startswith((b"{", b"[")):
            data = (json.dumps(public_metadata(json.loads(data.decode("utf-8-sig"))), ensure_ascii=False, indent=2) + "\n").encode()
        if rel == "index.html":
            page = data.decode("utf-8")
            page = re.sub(r'(name="description"\s+content=")[^"]+', r'\g<1>' + DESCRIPTION, page, count=1)
            page = page.replace("</head>", f'<link rel="canonical" href="{SITE}" />\n    <meta property="og:title" content="星野手记 · 认识天空，留下自己的经历" />\n    <meta property="og:description" content="{DESCRIPTION}" />\n    <meta property="og:type" content="website" />\n    <meta property="og:image" content="{SITE}assets/product/three-directions-20261130-preview.jpg" />\n  </head>')
            data = page.encode("utf-8")
        target = DEST / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        files.append({"path": rel, "bytes": len(data), "sha256": sha(data)})
    (DEST / ".nojekyll").write_text("", encoding="utf-8")
    (DEST / ".gitattributes").write_text("* text=auto eol=lf\n*.png binary\n*.jpg binary\n*.jpeg binary\n*.webp binary\n*.glb binary\n*.mp3 binary\n*.ogg binary\n*.wav binary\n*.woff2 binary\n", encoding="utf-8")
    result = check_site()
    manifest = {"date": "2026-11-30", "site": SITE, "layout": "Runnable source and public assets are stored once in docs/city-sky-guide/.",
                "excluded": ["node_modules", "outputs", "design-reviews", "logs", "environment files", "Blender author files", "source asset archives"],
                "checks": result, "files": files}
    (DEST / "publication-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()

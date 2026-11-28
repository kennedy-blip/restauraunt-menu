#!/usr/bin/env python3
"""Static site generator for Savory Spoon Restaurant using Python 3.11 + Jinja2."""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

ROOT_DIR = Path(__file__).resolve().parent


def format_price(value: float | int) -> str:
    return f"${float(value):.2f}"


def build_site(data_path: Path, out_dir: Path) -> Path:
    with data_path.open("r", encoding="utf-8") as f:
        menu_payload = json.load(f)

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    # Copy static assets
    static_src = ROOT_DIR / "static"
    assets_dest = out_dir / "assets"
    if static_src.exists():
        shutil.copytree(static_src, assets_dest)

    # Export public static JSON data (non-secret menu catalog only)
    data_dest_dir = out_dir / "data"
    data_dest_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(data_path, data_dest_dir / "menu.json")

    env = Environment(
        loader=FileSystemLoader(str(ROOT_DIR / "templates")),
        autoescape=select_autoescape(["html", "xml"]),
    )
    env.filters["currency"] = format_price

    # Safe inline JSON for immediate hydration without extra round-trip
    inline_json = json.dumps(menu_payload, ensure_ascii=False).replace("</", "<\\/")

    template = env.get_template("index.html")
    rendered_html = template.render(
        **menu_payload,
        inline_menu_json=inline_json,
    )

    index_file = out_dir / "index.html"
    index_file.write_text(rendered_html, encoding="utf-8")
    return index_file


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Savory Spoon static site")
    default_data = ROOT_DIR / "data" / "menu.json"
    if not default_data.exists():
        default_data = ROOT_DIR / "data" / "menu.sample.json"
    parser.add_argument("--data", type=Path, default=default_data, help="Path to menu JSON")
    parser.add_argument("--out", type=Path, default=ROOT_DIR / "dist", help="Output directory")
    args = parser.parse_args()

    out_index = build_site(args.data, args.out)
    print(f"Built static site -> {out_index}")


if __name__ == "__main__":
    main()

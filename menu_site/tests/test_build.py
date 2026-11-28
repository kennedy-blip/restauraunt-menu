#!/usr/bin/env python3
"""Tests for the Python 3.11 + Jinja2 static site build and parity with menu data."""

from __future__ import annotations

import json
import re
import tempfile
import unittest
from html.parser import HTMLParser
from pathlib import Path

import sys

MENU_SITE_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = MENU_SITE_DIR.parent
sys.path.insert(0, str(MENU_SITE_DIR))

from build import build_site  # noqa: E402


class LinkAssetParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.stylesheets: list[str] = []
        self.scripts: list[str] = []
        self.images: list[str] = []
        self.h1_texts: list[str] = []
        self._in_h1 = False
        self._h1_buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = dict(attrs)
        if tag == "link" and attr_map.get("rel") == "stylesheet" and attr_map.get("href"):
            self.stylesheets.append(attr_map["href"])
        elif tag == "script" and attr_map.get("src"):
            self.scripts.append(attr_map["src"])
        elif tag == "img" and attr_map.get("src"):
            self.images.append(attr_map["src"])
        elif tag == "h1":
            self._in_h1 = True
            self._h1_buf = []

    def handle_data(self, data: str) -> None:
        if self._in_h1:
            self._h1_buf.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == "h1" and self._in_h1:
            self.h1_texts.append("".join(self._h1_buf).strip())
            self._in_h1 = False


class TestStaticMenuBuild(unittest.TestCase):
    def setUp(self) -> None:
        self.temp_dir = tempfile.TemporaryDirectory()
        self.out_dir = Path(self.temp_dir.name) / "dist"
        self.data_path = MENU_SITE_DIR / "data" / "menu.json"
        self.index_path = build_site(self.data_path, self.out_dir)
        self.html = self.index_path.read_text(encoding="utf-8")
        self.menu_data = json.loads(self.data_path.read_text(encoding="utf-8"))

    def tearDown(self) -> None:
        self.temp_dir.cleanup()

    def test_required_files_and_assets_exist(self) -> None:
        self.assertTrue((self.out_dir / "index.html").is_file())
        self.assertTrue((self.out_dir / "assets" / "css" / "styles.css").is_file())
        self.assertTrue((self.out_dir / "assets" / "js" / "app.js").is_file())
        self.assertTrue((self.out_dir / "data" / "menu.json").is_file())

        parser = LinkAssetParser()
        parser.feed(self.html)
        self.assertIn("./assets/css/styles.css", parser.stylesheets)
        self.assertIn("./assets/js/app.js", parser.scripts)
        self.assertEqual(parser.h1_texts, ["Savory Spoon"])

        for asset_rel in parser.stylesheets + parser.scripts:
            clean_rel = asset_rel.lstrip("./")
            self.assertTrue((self.out_dir / clean_rel).is_file(), f"Missing asset {clean_rel}")

    def test_no_react_or_vite_dev_remnants(self) -> None:
        self.assertNotIn("/src/main.tsx", self.html)
        self.assertNotIn('<div id="root"></div>', self.html)
        self.assertNotIn("vite/client", self.html)

    def test_all_categories_and_items_rendered(self) -> None:
        categories = self.menu_data["categories"]
        self.assertEqual(len(categories), 5)

        total_items = sum(len(cat["items"]) for cat in categories)
        self.assertEqual(total_items, 18)

        for idx, cat in enumerate(categories):
            self.assertIn(f'data-category-btn="{cat["id"]}"', self.html)
            self.assertIn(f'data-category-panel="{cat["id"]}"', self.html)
            expected_count = f'{len(cat["items"])} item{"s" if len(cat["items"]) != 1 else ""} available'
            self.assertIn(expected_count, self.html)
            for item in cat["items"]:
                self.assertIn(item["name"], self.html)
                self.assertIn(f'${item["price"]:.2f}', self.html)
                self.assertIn(f'data-add-item="{item["id"]}"', self.html)
                self.assertIn(item["image"], self.html)

        # Only the first category panel should be visible initially
        hidden_panels = re.findall(r'data-category-panel="([^"]+)"[^>]*\bhidden\b', self.html)
        self.assertEqual(hidden_panels, [c["id"] for c in categories[1:]])

    def test_dietary_legend_and_exported_json(self) -> None:
        for tag_info in self.menu_data["dietaryConfig"].values():
            self.assertIn(tag_info["label"], self.html)
            self.assertIn(tag_info["icon"], self.html)

        exported = json.loads((self.out_dir / "data" / "menu.json").read_text(encoding="utf-8"))
        self.assertEqual(exported, self.menu_data)

    def test_parity_with_legacy_menu_data_ts(self) -> None:
        ts_path = REPO_ROOT / "src" / "data" / "menuData.ts"
        if not ts_path.exists():
            self.skipTest("Legacy src/data/menuData.ts already removed post-cutover")
        ts_text = ts_path.read_text(encoding="utf-8")
        for cat in self.menu_data["categories"]:
            self.assertIn(f"id: '{cat['id']}'", ts_text)
            for item in cat["items"]:
                self.assertIn(f"id: '{item['id']}'", ts_text)
                self.assertIn(item["name"], ts_text)
                self.assertIn(f"price: {item['price']}", ts_text)


if __name__ == "__main__":
    unittest.main()

# 🍽️ Savory Spoon — Restaurant Menu Static Site

A modern, responsive restaurant menu static site built with **Python 3.11 + Jinja2**, standalone CSS, and zero-framework vanilla JavaScript. Features category navigation, dietary tags, static JSON menu export, and an interactive order builder.

## ✨ Features

### 📋 Menu Display
- **Category Navigation** — Sticky tabs for Appetizers, Main Courses, Pizza, Desserts, and Beverages
- **Menu Item Cards** — Responsive 1/2/3-column grid with dish photos, descriptions, prices, and `⭐ Popular` badges
- **Static JSON Export** — Publishes `data/menu.json` alongside rendered HTML for client hydration and external inspection

### 🏷️ Dietary Information
| Icon | Meaning |
|------|---------|
| 🥬 | Vegetarian |
| 🌱 | Vegan |
| 🌾 | Gluten-Free |
| 🌶️ | Spicy |
| 🥛 | Dairy-Free |
| 🥜 | Nut-Free |

### 🛒 Order Builder
- Add/remove items and adjust quantities with `+` / `−` controls
- Live item badges and active selection ring on menu cards
- Real-time subtotal, automatic 8% tax, and grand total calculation
- Clear Order and Place Order confirmation feedback
- Desktop right sidebar and mobile floating cart button with slide-out drawer

## 🛠️ Tech Stack

- **Generator**: Python 3.11 + Jinja2 (`menu_site/build.py`)
- **Templates**: Jinja2 (`menu_site/templates/base.html`, `menu_site/templates/index.html`)
- **Data**: Static JSON (`menu_site/data/menu.json`)
- **Frontend**: Standalone CSS (`menu_site/static/css/styles.css`) & Vanilla JS (`menu_site/static/js/app.js`)
- **Deployment Bridge**: Minimal Vite compatibility bridge (`vite.config.ts` + `scripts/build_py_site.mjs`) so Render's existing build contract (`npm ci && ./node_modules/.bin/vite build` → `dist/`) builds and publishes the Python/Jinja2 output without modifying Render service settings.

## 📁 Project Structure

```
restauraunt-menu/
├── menu_site/
│   ├── build.py                  # Python 3.11 + Jinja2 static site generator
│   ├── requirements.txt          # Python dependencies (Jinja2==3.1.4)
│   ├── data/
│   │   ├── menu.json             # Production menu catalog (5 categories, 18 items)
│   │   └── menu.sample.json      # Minimal fixture used for smoke builds
│   ├── static/
│   │   ├── css/styles.css        # Responsive styles
│   │   └── js/app.js             # Order builder & category tab interactions
│   ├── templates/
│   │   ├── base.html             # Base HTML shell
│   │   └── index.html            # Main menu page template
│   └── tests/
│       ├── test_build.py         # Python unittest suite for build & asset parity
│       └── test_interactions.mjs # Node test suite for order math & DOM interactions
├── scripts/
│   └── build_py_site.mjs         # Bridge script invoking Python/Jinja2 build
├── package.json                  # Minimal Vite wrapper for Render compatibility
├── package-lock.json
├── vite.config.ts                # Invokes scripts/build_py_site.mjs into dist/
└── README.md
```

## 🚀 Local Development & Build

### Prerequisites
- Python 3.11+ (`python3`)
- Node.js 20+ (only needed for the Vite compatibility bridge and JS interaction tests)

### Direct Python Build

```bash
python3 -m venv .venv
.venv/bin/pip install -r menu_site/requirements.txt
.venv/bin/python menu_site/build.py --data menu_site/data/menu.json --out dist
```

### Preview Locally

```bash
python3 -m http.server 4173 --directory dist
```

### Run Tests

```bash
# Python build, HTML structure, and asset checks
.venv/bin/python -m unittest discover -s menu_site/tests -v

# Client-side order calculations & DOM interaction checks
npm test
```

## ☁️ Render Production Deployment

The Render Static Site service (`srv-d61svt63jp1c73fo0al0`, `https://restauraunt-menu.onrender.com`) builds `main` with:
- **Build Command**: `npm ci && ./node_modules/.bin/vite build`
- **Publish Directory**: `dist`
- **Auto-Deploy**: `On Commit`

During `vite build`, `vite.config.ts` delegates to `scripts/build_py_site.mjs`, which ensures `Jinja2` is available (installing from `menu_site/requirements.txt` into `.pydeps/` if not preinstalled) and runs `menu_site/build.py` to output the static site into `dist/`.

## 🎨 Customizing the Menu

Edit `menu_site/data/menu.json` to add or update categories, dishes, prices, or dietary tags, then re-run `menu_site/build.py` and the test suite.

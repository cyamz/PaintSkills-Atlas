<h1 align="center">PaintSkills-Atlas</h1>

<p align="center">
  <strong>Multi-Domain Open-Source Agent Skills Visual Gallery — 558 indexed Skills, 278 interactive offline manuals, and 186 real visual live cases.</strong>
</p>

<p align="center">
  <a href="./README.md">简体中文</a> · <strong>English</strong> · <a href="./README.ja.md">日本語</a>
</p>

<p align="center">
  <a href="https://cyamz.top/PaintSkills-Atlas/"><img src="https://img.shields.io/badge/Live%20Gallery-cyamz.top%2FPaintSkills--Atlas-8A2E1F.svg" alt="Live Gallery" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-CC%20BY%204.0%20%2B%20Attribution-blue.svg" alt="License: CC BY 4.0" /></a>
  <a href="https://github.com/cyamz/PaintSkills"><img src="https://img.shields.io/badge/Compiler-PaintSkills-orange.svg" alt="Powered by PaintSkills" /></a>
</p>

`PaintSkills-Atlas` curates structured visual manuals (`skills-ir/<id>/skill-ir.json` plus optional `live-case.json`, `snippets.json`, and `assets/`) across seven major domains and compiles them with the zero-dependency [PaintSkills](https://github.com/cyamz/PaintSkills) engine into a fully static offline gallery (**Live: [cyamz.top/PaintSkills-Atlas](https://cyamz.top/PaintSkills-Atlas/)**). Each manual includes **5 core tabs**, an optional 6th **Templates Catalog** tab (automatically emitting a standalone **`templates.html`** page past 12 presets), a static **`card.svg`**, and one-click **Download Full HTML** export.

---

## Visual Tour

### Gallery Home — Split Workbench View (7 Domains, Multi-Axis Filters & Instant Preview)

![Atlas Home Workbench](docs/screenshots/atlas-home-workbench.png)

### Gallery Home — Visual Card Wall (Dark Theme with Real Case Previews)

![Atlas Home Real-Case Cards Dark](docs/screenshots/atlas-home-cards-dark.png)

### Cross-Domain Exploration & Multi-Variant Live Cases

| Video & Motion Domain (94 Skills Visual Cards) | 3-Direction Multi-Variant Live Case Stage |
| :---: | :---: |
| ![Atlas Video Domain Cards](docs/screenshots/atlas-home-video.png) | ![Multi-Variant Live Case](docs/screenshots/atlas-live-case-multi.png) |

### Standalone Templates Wall (`templates.html`) & Interactive Deliverable Stage

| 60-Style Swatch Catalog (`templates.html`) | iOS 26 Liquid Glass Live Interactive Deliverable |
| :---: | :---: |
| ![Standalone Templates Catalog](docs/screenshots/atlas-templates-wall.png) | ![Liquid Glass Live Case](docs/screenshots/atlas-live-case-liquid.png) |

### Interactive Flow Canvas with 4 Selectable Patrol Mascots

![Interactive Flow Studio with 4 Mascots](docs/screenshots/atlas-flow-mascots.png)

---

## 7 Domains & Current Scale

Every listed Skill passes a **≥ 500 ★** quality bar with mirrors and duplicate translations cleaned up, spanning **7 top-level domains, 16 mid-level groups, and 46 categories** (**558 public Skills**: **278 interactive manuals**, **186 real live cases**, **26 template catalogs**, **280 catalog entries**, plus 5 nested variant subpages):

| Domain | `domain` | Total | Manuals | Coverage |
| :--- | :--- | ---: | ---: | :--- |
| **Design & Aesthetics** | `design` | 264 | 166 | Web/mobile UI, design systems, typography, brand, posters, data viz, design workflows |
| **Video & Motion** | `video` | 94 | 78 | Explainers, promos/MG shorts, VFX, code-video engines, editing, storyboards, audio |
| **Slides & Office** | `office` | 25 | 15 | Native PPTX, web/MD decks, PDF/Word/Excel, academic docs |
| **Copy & Writing** | `writing` | 32 | 3 | Brand microcopy, editorial content, humanizers, technical docs, Obsidian PKM |
| **Thinking & Decisions** | `decision` | 29 | 4 | Stress-testing grills, mental models, PRDs/specs, planning workflows |
| **Game Development** | `gamedev` | 30 | 5 | Godot/Unity/Three.js, game AI, game feel & shaders, 3D/2D assets, game HUDs |
| **Software Engineering** | `engineering` | 84 | 7 | Architecture, Git/monorepo, frontend/backend, code review, TDD/debugging, MCP & agents |

The gallery features **5 views** (Split Workbench / Compact List / Summary Cards / Comparison Table / Collections), **multi-skill repository grouping with flagship (`★ Core`) highlights & upstream overviews**, **one-click Zero-Install Try Online Prompts** across both gallery and detail pages, a **2–4 Skill Compare Basket** with batch `npx skills add` command generation, **4 instant themes** (Paper / Archify / Blueprint / Swiss) + **ZH/EN bilingual toggle**, and offline GitHub Stars sorting (`catalog/github-stars.json`).

---

## Local Build

Set `PAINTSKILLS_BIN` to `bin/paintskills.mjs` (or place `PaintSkills` as a sibling directory `../PaintSkills`):

```bash
# Refresh catalog entries & GitHub Stars (requires logged-in gh CLI)
npm run sync

# Validate, verify assets, and build static gallery to ./site/
npm run validate && npm run assets && npm run build
```

Open `site/index.html` directly in any browser — zero external runtime dependencies.

---

## CI & GitHub Pages

`.github/workflows/deploy-atlas.yml` fetches `cyamz/PaintSkills@main`, runs full `npm run validate`, `npm run assets`, and `npm run build`, and deploys `main` automatically to **[https://cyamz.top/PaintSkills-Atlas/](https://cyamz.top/PaintSkills-Atlas/)**.

---

## Contributing

1. Add `skills-ir/<skill-id>/skill-ir.json` (with `meta.domain`, plus optional `live-case.json`, `snippets.json`, and `assets/`).
2. Ensure full local validation and build pass before opening a PR:

```bash
npm run validate && npm run assets && npm run build
```

---

## License & Attribution

Curated visual manuals (`skills-ir/`), taxonomy, live-case showcases, and documentation screenshots are licensed under **[Creative Commons Attribution 4.0 International (CC BY 4.0)](./LICENSE)**. Build and sync scripts (`scripts/`) are licensed under **Apache License 2.0**. See **[NOTICE](./NOTICE)** for details:

> **Author Attribution Required**: Any citation, redistribution, translation, adaptation, or showcase referencing PaintSkills-Atlas MUST visibly credit the author **`cyamz`** and include a link to `https://github.com/cyamz/PaintSkills-Atlas` (or `https://cyamz.top/PaintSkills-Atlas/`).
>
> All indexed third-party Agent Skills remain the copyright of their respective original authors under their upstream licenses.

<h1 align="center">PaintSkills-Atlas</h1>

<p align="center">
  <strong>多分野オープンソース Agent Skills ビジュアル解説ギャラリー — 558 件の公開 Skill・278 件のオフライン解説ページ・186 件の実戦ケースを収録。</strong>
</p>

<p align="center">
  <a href="./README.md">简体中文</a> · <a href="./README.en.md">English</a> · <strong>日本語</strong>
</p>

<p align="center">
  <a href="https://cyamz.top/PaintSkills-Atlas/"><img src="https://img.shields.io/badge/オンラインギャラリー-cyamz.top%2FPaintSkills--Atlas-8A2E1F.svg" alt="Live Gallery" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-CC%20BY%204.0%20%2B%20Attribution-blue.svg" alt="License: CC BY 4.0" /></a>
  <a href="https://github.com/cyamz/PaintSkills"><img src="https://img.shields.io/badge/Compiler-PaintSkills-orange.svg" alt="Powered by PaintSkills" /></a>
</p>

`PaintSkills-Atlas` は 7 つの主要分野にわたる高スター Agent Skill の解説 IR（`skills-ir/`）を収録し、ゼロ依存の [PaintSkills](https://github.com/cyamz/PaintSkills) エンジンで検証・コンパイルした静的オフラインギャラリーです（オンライン公開：**[cyamz.top/PaintSkills-Atlas](https://cyamz.top/PaintSkills-Atlas/)**）。各詳細ページは **5 つの基本タブ**、任意の第 6 タブ **「テンプレート図鑑」**（12 件超で独立 **`templates.html`** を自動出力）、静的カード **`card.svg`**、および単一 HTML のワンクリックダウンロードを備えています。

---

## ビジュアルハイライト

### ギャラリーホーム・分割プレビュー台（7 分野切替・多次元フィルタ・即時プレビュー）

![Atlas Home Workbench](docs/screenshots/atlas-home-workbench.png)

### ギャラリーホーム・カードウォール（ダークテーマ・実戦サムネイル一覧）

![Atlas Home Real-Case Cards Dark](docs/screenshots/atlas-home-cards-dark.png)

### 分野別ブラウズ＆実戦ケースステージ

| 動画・モーション分野（94 Skill のカード一覧） | 同一ブリーフ 3 バリアント並列比較ステージ |
| :---: | :---: |
| ![Atlas Video Domain Cards](docs/screenshots/atlas-home-video.png) | ![Multi-Variant Live Case](docs/screenshots/atlas-live-case-multi.png) |

### 独立テンプレート図鑑（`templates.html`）＆インタラクティブ実例

| 60 スタイル色見本・独立図鑑ページ（`templates.html`） | iOS 26 Liquid Glass 実戦成果物プレビュー |
| :---: | :---: |
| ![Standalone Templates Catalog](docs/screenshots/atlas-templates-wall.png) | ![Liquid Glass Live Case](docs/screenshots/atlas-live-case-liquid.png) |

### 実行フローキャンバス＆ 4 種類の巡回マスコット切替

![Interactive Flow Studio with 4 Mascots](docs/screenshots/atlas-flow-mascots.png)

---

## 7 大分野と収録状況

全収録 Skill に **500 ★ 以上** の基準を設け重複ミラーを整理しています。**7 分野・16 中分類・46 細分類** にわたり **558 件**（解説ページ **278 件**・実戦ケース付き **186 件**・テンプレート図鑑付き **26 件**・カタログ **280 件**、ネスト派生 5 件）を掲載：

| 分野 | `domain` | 合計 | 解説ページ | 主な対象 |
| :--- | :--- | ---: | ---: | :--- |
| **デザイン・美学** | `design` | 264 | 166 | Web / モバイル UI・デザインシステム・タイポグラフィ・ブランド・図表 |
| **動画・モーション** | `video` | 94 | 78 | 解説アニメ・プロモ動画・VFX・コード動画エンジン・編集・絵コンテ・音声 |
| **スライド・オフィス** | `office` | 25 | 15 | PPTX・Web スライド・PDF / Word / Excel・学術文書 |
| **コピー・執筆** | `writing` | 32 | 3 | ブランドコピー・記事執筆・自然な文体調整・技術文書・Obsidian ノート |
| **思考・意思決定** | `decision` | 29 | 4 | 深掘りレビュー・メンタルモデル・要件定義（PRD / Spec）・計画設計 |
| **ゲーム開発** | `gamedev` | 30 | 5 | Godot / Unity / Three.js・ゲーム AI・シェーダー＆手触り・3D/2D 素材・HUD |
| **ソフトウェア工学** | `engineering` | 84 | 7 | アーキテクチャ・Git・フロント/バックエンド・コードレビュー・TDD・MCP |

分割プレビュー／コンパクト一覧／カード／比較表／コレクション（合集）の **5 ビュー**、**代表 Skill バッジ・同リポジトリ一覧**、**インストール不要で試せるオンライン試用プロンプトのワンクリックコピー**、**2〜4 Skill の横並び比較バスケット＆一括インストール生成**、**4 種のテーマ＆中/英切替** に対応します。

---

## ローカルビルド

```bash
# カタログ・Star キャッシュを更新（gh CLI ログイン済み環境）
npm run sync

# 全件検証・アセット検査・静的ギャラリー生成（./site/ へ出力）
npm run validate && npm run assets && npm run build
```

---

## ライセンスとクレジット表記

本リポジトリの解説データ（`skills-ir/`）・分類体系・実戦ケース・スクリーンショットは **[Creative Commons Attribution 4.0 International (CC BY 4.0)](./LICENSE)**、`scripts/` 配下のスクリプトは **Apache License 2.0** で提供されます。詳細は **[NOTICE](./NOTICE)** をご覧ください：

> **作者クレジットの明記が必須です**：本リポジトリの解説データ、スクリーンショット、ギャラリー成果物を引用・転載・翻訳・改変・紹介する場合は、原作者 **`cyamz`** とリポジトリ URL（`https://github.com/cyamz/PaintSkills-Atlas` または `https://cyamz.top/PaintSkills-Atlas/`）を明記してください。
>
> 収録されている各サードパーティ Agent Skill の著作権およびライセンスは、それぞれの原作者に帰属します。

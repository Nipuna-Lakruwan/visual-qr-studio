<!--
  File: README.md
  Author: Nipuna Lakruwan
  Date: 2026-11-27 (Modified: 2026-11-28)
  Action: Modified
  Previous: Contained placeholder <your-username> GitHub URLs and no clickable Live Demo link.
  Change (2026-11-28 by Nipuna Lakruwan): Added live GitHub Pages demo badge and direct link
            (https://nipuna-lakruwan.github.io/visual-qr-studio/) at the top of the README,
            and updated the deployment section to reference the live repository and clarify
            fork/self-hosting instructions.
-->

<div align="center">

# Visual QR Studio

**Turn your QR code into scannable art. 100% client-side, hosted on GitHub Pages.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Launch_Studio-10b981?style=for-the-badge&logo=githubpages&logoColor=white)](https://nipuna-lakruwan.github.io/visual-qr-studio/)

[![React 18](https://img.shields.io/badge/React-18-141418?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-141418?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6-141418?style=flat-square&logo=vite&logoColor=646CFF)](https://vite.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-141418?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com)
[![GitHub Pages Ready](https://img.shields.io/badge/Hosting-GitHub_Pages-10b981?style=flat-square&logo=github)](https://nipuna-lakruwan.github.io/visual-qr-studio/)
[![License: MIT](https://img.shields.io/badge/License-MIT-6d28d9?style=flat-square)](./LICENSE)

<br />

**[Try Visual QR Studio Live -> https://nipuna-lakruwan.github.io/visual-qr-studio/](https://nipuna-lakruwan.github.io/visual-qr-studio/)**

<br />

![Visual QR Studio - Stamp Frame, Subject Mask, and Scan Reticle](./docs/screenshots/studio-stamp-subject.png)

</div>

---

## Overview

**Visual QR Studio** embeds photography, illustrations, and generative art directly inside ISO/IEC 18004 QR codes using an **adaptive 3x3 sub-module halftone engine**. Because phone QR scanners sample the center third of each QR cell, your artwork shines through the surrounding two-thirds while keeping crisp camera lock and fast decode times.

Everything runs **100% locally in the browser** with zero servers, zero tracking, and zero image uploads, making it effortless to host for free on **GitHub Pages**.

---

## Application Screenshots

### 1. Interactive 3D Gallery (`SPIRAL` & `ORBIT` Modes)

Explore 14 procedurally synthesized, genuinely scannable Visual QR artworks floating in 3D space with mouse parallax, scroll/drag exploration, lightbox scan verification, and 1-click **Remix in Studio**.

| Spiral Ribbon Layout | Orbital Constellation Layout |
| :---: | :---: |
| ![3D Gallery Spiral Mode](./docs/screenshots/gallery-spiral.png) | ![3D Gallery Orbit Mode](./docs/screenshots/gallery-orbit.png) |

### 2. Visual QR Studio Workspace

Swiss editorial workspace with scrubbable tactile fill-bar sliders, multi-format payload encoders, live matrix density alerts, starter art presets, real-time `jsQR` multi-stress verification (`Verified Scannable (3/3)`), and high-resolution exports up to `6,480 x 6,480 PX`.

![Visual QR Studio Workspace](./docs/screenshots/studio-workspace.png)

### 3. Batch CSV Campaign Generator & ZIP Export

Upload or paste a CSV (`label,url` or one link per line), apply your active Studio artwork, blending style, and frame (`Card`, `Stamp`, `Polaroid`, or `Raw`) to every row, preview individual `jsQR` scan scores, and download a client-side `.zip` bundle (PNG or Vector SVG + `manifest.csv`).

![Batch CSV Visual QR Generator](./docs/screenshots/batch-csv-generator.png)

### 4. Live Webcam & Image QR Scanner Test

Verify printed posters, screen displays, or exported PNG/SVG files directly inside the app using your live webcam feed (`getUserMedia`) or drag-and-drop / clipboard paste (`Ctrl+V` / `Cmd+V`), complete with real-time bounding-box polygon tracking and automatic Studio payload matching.

![Live QR Scanner Test Modal](./docs/screenshots/live-scanner-modal.png)

---

## Key Features

| Category | Capabilities |
| :--- | :--- |
| **Halftone QR Engine** | 4 blending algorithms (`Adaptive`, `Halftone 3x3`, `Color Tinted`, `Dithered`), ITU-R BT.709 luminance contrast scaling, 4 dot shapes (`Square`, `Circle`, `Rounded`, `Diamond`), and 5 finder corner styles (`Classic`, `Rounded`, `Pill`, `Dot Matrix`, `Minimal`). |
| **Subject Brush Masking (`03 SUBJECT`)** | Paint directly onto the preview canvas (Brush, Eraser, Auto-Center) to protect faces or logos in **Subtle Dots** or **Clear (ECC Safe)** mode, guarded by a live **Reed-Solomon ECC Safety Budget** meter. |
| **Real-Time Stress Verifier** | Automatic 3-tier `jsQR` scan testing (Direct Close Scan, Mid-Distance Downscale, Soft Focus Blur) with diagnostic popover and 1-click **Auto-Fix** contrast optimizer. |
| **Live Webcam & Image Scanner** | Test real-world scannability with live camera video decoding (rear/front camera toggle) or image drop/paste with green quadrilateral overlay and Studio match badge. |
| **Batch CSV + ZIP Export** | Bulk-generate styled artistic QR campaigns from CSV files or pasted lists, verify every card automatically, and export all PNG/SVG files + `manifest.csv` in a single `.zip` archive via `JSZip`. |
| **Multi-Format Payloads** | Supports **URL / Link** (with live matrix size & `shorten the link` warning), **Wi-Fi (WPA/WEP/Open)**, **vCard 3.0**, **Email (`mailto:`)**, and **Plain Text**, plus EC levels (`L`, `M`, `Q`, `H`) and manual QR Mask Pattern (`0-7`). |
| **Editorial Frames & Print Export** | 4 frames (`Card`, perforated transparent `Stamp`, captioned `Polaroid`, `Raw`), **1x to 8x (`6,480 x 6,480 PX`)** PNG/WebP export, true **Vector SVG** export, Clipboard PNG copy, local **Snapshot History**, **Preset JSON**, and **Shareable `#preset=...` URLs**. |

---

## Architecture

```text
visual-qr-studio/
├── .github/workflows/deploy.yml   # Automated test + build + GitHub Pages deployment
├── docs/screenshots/              # Application showcase screenshots for README
├── src/
│   ├── types/qr.ts                # Core StudioConfig, matrix, frame, and verifier types
│   ├── engine/
│   │   ├── payloads.ts            # URL, Wi-Fi, vCard 3.0, Email, and Text encoders
│   │   ├── qrMatrix.ts            # ISO/IEC 18004 role classifier & Reed-Solomon ECC budget
│   │   ├── artworkRenderer.ts     # High-res Canvas 2D halftone renderer & Vector SVG builder
│   │   ├── scanVerifier.ts        # 3-tier jsQR stress verifier & Auto-Optimize solver
│   │   ├── batchExport.ts         # RFC-4180 CSV parser, JSZip bundler, & URL preset codec
│   │   ├── proceduralArt.ts       # 14 CORS-free procedural gallery artworks
│   │   └── engine.test.ts         # 14 Vitest unit tests covering engine & CSV/preset codecs
│   └── components/
│       ├── GalleryView.tsx        # 3D Spiral & Orbit interactive gallery stage
│       ├── StudioView.tsx         # Main Swiss editorial Studio editor & export bar
│       ├── BatchGeneratorModal.tsx# Bulk CSV preview sheet & ZIP exporter
│       ├── LiveScannerModal.tsx   # Webcam & image-drop live jsQR scanner lab
│       ├── TactileSlider.tsx      # Scrubbable fill-bar studio slider with reset
│       ├── ArtworkModal.tsx       # Gallery lightbox with reticle & Remix CTA
│       └── HistoryDrawer.tsx      # LocalStorage snapshot history tray
└── vite.config.ts                 # Configured with base: './' for GitHub Pages
```

---

## Batch CSV Format

Both 2-column (`label,url`) and 1-column lists are supported (headers are automatically detected and skipped, and quoted fields with commas follow RFC-4180):

```csv
label,url
Landing Page,https://github.com
"Stage A, Hall 1",https://example.com/stage-a
Product Docs,https://vitejs.dev
```

When using the **Polaroid** frame, each row's `label` is automatically printed as the Polaroid caption.

---

## Local Development & Testing

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Run unit tests (14 Vitest specs)
npm test

# Type-check and create production build in dist/
npm run build
```

---

## Deploying to GitHub Pages

The live version of this repository is deployed automatically at:
**https://nipuna-lakruwan.github.io/visual-qr-studio/**

To self-host your own fork on GitHub Pages (pre-configured with `base: './'` in `vite.config.ts` and [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml)):

1. Fork or clone this repository:
   ```bash
   git clone https://github.com/Nipuna-Lakruwan/visual-qr-studio.git
   ```
2. Open your repository on GitHub and go to **Settings > Pages > Build and deployment > Source**, then select **GitHub Actions**.
3. Every push to `main` automatically runs `npm test`, builds `dist/`, and publishes to GitHub Pages.

---

## Author & License

Created by **Nipuna Lakruwan** (2026-11-27 / updated 2026-11-28). Released under the [MIT License](./LICENSE).

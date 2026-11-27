# Visual QR Studio

> Turn your QR code into scannable art. 100% client-side, built for static GitHub Pages hosting.

An advanced artistic halftone QR code generator and interactive 3D showcase built with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **HTML5 Canvas 2D**, **Vector SVG export**, and real-time client-side scan verification.

## Features

- **Interactive 3D Gallery (`SPIRAL` & `ORBIT`)**: Explore 14 live-synthesized, genuinely scannable Visual QR artworks with mouse parallax, scroll/drag exploration, hover camera reticles, and 1-click **Remix in Studio**.
- **Adaptive 3x3 Halftone QR Engine**:
  - Four blending algorithms: **Adaptive Luminance**, **Classic Halftone 3x3**, **Color Tinted Ink**, and **Ordered Dither**.
  - Five finder corner styles (`Classic`, `Rounded`, `Pill`, `Dot Matrix`, `Minimal`) and four dot geometries (`Square`, `Circle`, `Rounded`, `Diamond`).
  - Preserves ISO/IEC 18004 finder patterns, separators, alignment targets, timing guides, and format metadata for rapid camera lock.
- **Interactive Subject Brush Masking (`03 SUBJECT`)**:
  - Paint directly on the QR preview canvas to protect faces, logos, or key subjects.
  - Supports **Subtle Dots** and **Clear (ECC Safe)** modes with a live **Reed-Solomon Error Correction Safety Budget** meter.
- **Real-Time Multi-Stress Verification (`jsQR`)**:
  - Automatically decodes the live artistic canvas across 3 simulated camera stress tests (Direct Close Scan, Mid-Distance Downscale, Soft Focus Blur).
  - Includes a one-click **Auto-Fix** scannability optimizer when contrast drops.
- **Multi-Format Content Payloads**:
  - Supports **URL / Link**, **Wi-Fi (WPA/WEP/Open)**, **vCard 3.0**, **Email**, and **Plain Text**, plus live matrix density indicators (`25x25` up to `37x37 - shorten the link`) and manual QR Mask Pattern (`0-7`) selection.
- **Editorial Frames & Print-Grade Exports**:
  - Four frame styles: **Card**, **Perforated Stamp** (true transparent scalloped edges), **Polaroid** (with custom caption), and **Raw**.
  - Export up to **8x (`6,480 x 6,480 px`)** as **PNG**, **WebP**, or resolution-independent **Vector SVG**, copy directly to clipboard, save local **Snapshots**, and export/import **Preset JSON** files.

## Local Development

```bash
npm install
npm run dev
```

## Testing & Production Build

```bash
npm test
npm run build
```

## Deploying to GitHub Pages

This project is pre-configured with `base: './'` in `vite.config.ts` and an automated workflow at `.github/workflows/deploy.yml`:

1. Create a new GitHub repository and push this project to `main`.
2. In your repository settings, go to **Settings > Pages > Build and deployment > Source** and select **GitHub Actions**.
3. Every push to `main` automatically runs tests, builds `dist/`, and publishes to `https://<username>.github.io/<repo-name>/`.

## Author

Created by **Nipuna Lakruwan** (2026-11-27).

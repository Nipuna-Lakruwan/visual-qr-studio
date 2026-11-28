<!--
  File: README.md
  Author: Nipuna Lakruwan
  Date: 2026-11-27 (Modified: 2026-11-29)
  Action: Modified
  Previous: Feature-list README with marketing wording ("100% client-side", "genuinely scannable"),
            six screenshots, and the live demo link both inside this comment and in the body.
  Change (2026-11-29 by Nipuna Lakruwan): Rewrote the README in the same style as my other
            portfolio projects: what it does, how it works with links to the code, what the tests
            and CI cover, and an honest limits section. Added a preview of the promo reel
            (docs/promo-preview.gif, linking to docs/promo-reel.mp4). Kept all screenshots.
-->

# Visual QR Studio

**Put a picture inside a QR code and still have it scan.**

Live: **https://nipuna-lakruwan.github.io/visual-qr-studio/**

<p align="center">
  <a href="docs/promo-reel.mp4"><img src="docs/promo-preview.gif" width="270" alt="Promo reel preview: a photo blended into a QR code, then verified as scannable"></a><br>
  <sub>8-second preview. <a href="docs/promo-reel.mp4">Watch the full reel (MP4, 19 s)</a></sub>
</p>

Most "artistic QR" tools paste a logo in the middle and hope error correction covers it. This app
blends the whole image into the code at the module level, then decodes the result in the browser
to check it still scans before you export it. Everything runs in the browser. Images are never
uploaded.

![Studio with a stamp frame, subject mask and scan reticle](docs/screenshots/studio-stamp-subject.png)

## What it does

- **Blends artwork into the QR matrix.** Each module is split into a 3x3 grid. The centre cell
  carries the black or white value the scanner needs. The outer cells show the artwork, with their
  contrast pushed toward the module's value.
- **Keeps the parts scanners rely on clean.** Finder, timing and alignment patterns are detected
  and drawn plainly, with 5 corner styles.
- **Protects faces or logos.** Paint a mask over part of the image. A meter shows how much of the
  code's error-correction budget the mask uses, so you know when you are close to breaking it.
- **Checks scannability before export.** The code is decoded with [jsQR](https://github.com/cozmo/jsQR)
  at full size, downscaled (a phone further away) and blurred (soft focus). The result shows as
  3/3, 2/3 and so on. An Auto-Fix button raises contrast until it passes.
- **Tests with a real camera.** A scanner modal reads your webcam, or an image you drop or paste,
  and tells you whether it matches the code in the studio.
- **Makes codes in bulk.** Paste a CSV of `label,url` rows. Every row is rendered in the current
  style, checked, and zipped with a `manifest.csv`.
- **Payloads:** URL, Wi-Fi (WPA/WEP/open), vCard 3.0, email and plain text, with error-correction
  levels L, M, Q and H, and manual mask patterns 0 to 7.
- **Exports:** PNG or WebP up to 8x (6480 x 6480 px), SVG, copy to clipboard, saved snapshots and
  shareable `#preset=` links.

| 3D gallery (spiral) | 3D gallery (orbit) |
| :---: | :---: |
| ![Gallery spiral](docs/screenshots/gallery-spiral.png) | ![Gallery orbit](docs/screenshots/gallery-orbit.png) |

| Batch CSV to ZIP | Webcam scanner |
| :---: | :---: |
| ![Batch generator](docs/screenshots/batch-csv-generator.png) | ![Live scanner](docs/screenshots/live-scanner-modal.png) |

## How it works

| Step | Code |
|---|---|
| Encode the payload (URL, Wi-Fi, vCard, email, text) | [`payloads.ts`](src/engine/payloads.ts) |
| Build the matrix with [`qrcode`](https://github.com/soldair/node-qrcode) and label each module as finder, separator, timing, alignment or data | [`qrMatrix.ts`](src/engine/qrMatrix.ts) |
| Blend the artwork: BT.709 luminance per sub-cell, contrast scaled toward the module value, centre cell forced | [`artworkRenderer.ts`](src/engine/artworkRenderer.ts) |
| Decode the render with jsQR at three stress levels, and the Auto-Fix search | [`scanVerifier.ts`](src/engine/scanVerifier.ts) |
| CSV parsing and ZIP export with JSZip | [`batchExport.ts`](src/engine/batchExport.ts) |
| Starter artworks drawn with Canvas 2D (no external images) | [`proceduralArt.ts`](src/engine/proceduralArt.ts) |

Stack: React 18, TypeScript (strict), Vite 6, Tailwind CSS v4.

## Tests and CI

14 Vitest tests in [`engine.test.ts`](src/engine/engine.test.ts) cover payload encoding, the
module-role classifier, BT.709 luminance and CSV parsing (headers, quoted commas). The GitHub
Actions workflow runs ESLint, the tests and the type-checked build on every push to `main`, then
deploys to GitHub Pages.

```bash
npm install
npm run dev     # local dev server
npm run lint    # ESLint
npm test        # Vitest
npm run build   # type-check and build to dist/
```

## Limits and known issues

- **"Verified" means jsQR decoded it.** The three checks simulate distance and blur in the
  browser. Phone camera apps use other decoders and real lighting, so test a printed code with the
  webcam scanner or a phone before you print a run.
- **Long payloads leave less room for the picture.** A longer URL means more, smaller modules. The
  studio warns when the matrix gets dense; a link shortener helps.
- **Masks spend error correction.** A large clear mask can push the code past what error correction
  can recover. The meter is an estimate, so the scan check is the real test.
- **The gallery is heavy on small phones.** It animates 14 rendered codes in 3D.

## Project layout

```text
src/engine/      payloads, QR matrix, renderer, scan verifier, batch export, starter art
src/components/  studio, gallery, scanner and batch modals, history drawer, sliders
src/types/qr.ts  config, matrix and verifier types
docs/            screenshots, promo reel and preview
```

## License

MIT. See [LICENSE](LICENSE).

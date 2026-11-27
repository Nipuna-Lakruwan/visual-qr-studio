/*
 * File: src/engine/artworkRenderer.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: High-resolution Canvas 2D and Vector SVG rendering engine for artistic halftone
 *              QR codes. Supports adaptive luminance micro-dot blending, chromatic tinted dots,
 *              ordered dither halftone, interactive subject mask protection, five finder styles,
 *              four dot shapes, four editorial frames (card, perforated stamp, polaroid, raw),
 *              and print-grade export up to 8x (6,480 x 6,480 px).
 */

import type {
  AnalyzedQRMatrix,
  ColorFilterPreset,
  DotShape,
  FinderStyle,
  StudioConfig,
} from '../types/qr';
import { getAlignmentCenters } from './qrMatrix';

export interface RenderOptions {
  /** Target output width in pixels (height matches width except Polaroid which adds caption bar) */
  width: number;
  /** Whether to draw the translucent interactive subject mask brush overlay (preview only) */
  showSubjectOverlay?: boolean;
  /** Whether to render only the raw artwork without QR dots (for before/after comparison) */
  artworkOnly?: boolean;
  /** Pre-loaded HTMLImageElement if an image is attached */
  imageElement?: HTMLImageElement | null;
}

export interface CanvasLayoutMetrics {
  canvasWidth: number;
  canvasHeight: number;
  qrX: number;
  qrY: number;
  qrSize: number;
  moduleSize: number;
  quietZonePx: number;
}

/**
 * Computes normalized luminance (0..255) using ITU-R BT.709 coefficients.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function computeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes adaptive dot opacity and scale adjustments based on the contrast between
 * the underlying artwork luminance and the required QR module polarity.
 * Exported for unit testing.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function computeAdaptiveDotParams(
  isDarkModule: boolean,
  bgLuminance: number,
  baseScale: number,
  contrastBoost: number
): { opacity: number; scale: number } {
  const boostFactor = Math.max(0, Math.min(1, contrastBoost / 100));

  if (isDarkModule) {
    // Bright background behind a dark module needs strong dark ink; dark background needs less
    const lightnessRatio = bgLuminance / 255; // 0 = black, 1 = white
    const opacity = Math.min(1, 0.42 + lightnessRatio * (0.48 + 0.25 * boostFactor));
    const scaleBoost = lightnessRatio > 0.45 ? (lightnessRatio - 0.45) * 0.22 * boostFactor : 0;
    return {
      opacity: Math.max(0.35, opacity),
      scale: Math.min(0.76, baseScale + scaleBoost),
    };
  } else {
    // Dark background behind a light module needs strong white dot; bright background needs less
    const darknessRatio = 1 - bgLuminance / 255; // 0 = white, 1 = black
    const opacity = Math.min(1, 0.36 + darknessRatio * (0.54 + 0.25 * boostFactor));
    const scaleBoost = darknessRatio > 0.45 ? (darknessRatio - 0.45) * 0.22 * boostFactor : 0;
    return {
      opacity: Math.max(0.30, opacity),
      scale: Math.min(0.76, baseScale + scaleBoost),
    };
  }
}

/**
 * Computes the layout geometry of the QR matrix inside the output canvas for any frame style.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function computeLayoutMetrics(
  matrixSize: number,
  config: StudioConfig,
  targetWidth: number
): CanvasLayoutMetrics {
  const { frameStyle, quietZoneModules } = config.style;
  const effectiveQuiet =
    frameStyle === 'raw' ? Math.max(1.5, Math.min(2.5, quietZoneModules)) : Math.max(2.5, quietZoneModules);

  // Stamp needs extra margin for scalloped postage teeth around the outer perimeter
  const stampExtra = frameStyle === 'stamp' ? targetWidth * 0.045 : 0;
  const innerSpan = targetWidth - stampExtra * 2;
  const totalModules = matrixSize + effectiveQuiet * 2;
  const moduleSize = innerSpan / totalModules;
  const qrSize = moduleSize * matrixSize;
  const quietZonePx = moduleSize * effectiveQuiet;

  const qrX = stampExtra + quietZonePx;
  const qrY = stampExtra + quietZonePx;
  const canvasHeight =
    frameStyle === 'polaroid' ? Math.round(targetWidth * 1.16) : Math.round(targetWidth);

  return {
    canvasWidth: Math.round(targetWidth),
    canvasHeight,
    qrX,
    qrY,
    qrSize,
    moduleSize,
    quietZonePx,
  };
}

/**
 * Builds CSS filter string combining brightness, contrast, saturation, and art preset.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function buildCanvasFilterString(
  brightness: number,
  contrast: number,
  saturation: number,
  preset: ColorFilterPreset
): string {
  const parts: string[] = [
    `brightness(${brightness.toFixed(2)})`,
    `contrast(${contrast.toFixed(2)})`,
    `saturate(${saturation.toFixed(2)})`,
  ];

  switch (preset) {
    case 'noir':
      parts.push('grayscale(100%)', 'contrast(1.22)');
      break;
    case 'vintage':
      parts.push('sepia(42%)', 'contrast(1.06)', 'saturate(0.88)');
      break;
    case 'cyber':
      parts.push('hue-rotate(18deg)', 'saturate(1.45)', 'contrast(1.16)');
      break;
    case 'warm':
      parts.push('sepia(22%)', 'saturate(1.18)');
      break;
    case 'duotone':
      parts.push('grayscale(100%)', 'contrast(1.18)');
      break;
    default:
      break;
  }

  return parts.join(' ');
}

/**
 * Draws a rounded rectangle path on a CanvasRenderingContext2D.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws a single dot primitive (square, circle, rounded, or diamond) centered at (cx, cy).
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function drawDotPrimitive(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  shape: DotShape
): void {
  const half = size / 2;
  switch (shape) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(cx, cy, half, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rounded':
      roundedRectPath(ctx, cx - half, cy - half, size, size, size * 0.34);
      ctx.fill();
      break;
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(cx, cy - half * 1.12);
      ctx.lineTo(cx + half * 1.12, cy);
      ctx.lineTo(cx, cy + half * 1.12);
      ctx.lineTo(cx - half * 1.12, cy);
      ctx.closePath();
      ctx.fill();
      break;
    case 'square':
    default:
      ctx.fillRect(cx - half, cy - half, size, size);
      break;
  }
}

/**
 * Draws one 7x7 QR finder pattern at module origin (originRow, originCol) with styled geometry.
 * Always backs the 7x7 region (and its 1-module separator) cleanly to guarantee fast camera lock.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function drawFinderPattern(
  ctx: CanvasRenderingContext2D,
  qrX: number,
  qrY: number,
  moduleSize: number,
  originRow: number,
  originCol: number,
  matrixSize: number,
  finderStyle: FinderStyle,
  darkColor: string,
  lightColor: string
): void {
  // Draw clean separator + finder light backdrop so artwork never bleeds into finder rings
  const sepMinR = Math.max(0, originRow - 1);
  const sepMinC = Math.max(0, originCol - 1);
  const sepMaxR = Math.min(matrixSize, originRow + 8);
  const sepMaxC = Math.min(matrixSize, originCol + 8);

  const bx = qrX + sepMinC * moduleSize;
  const by = qrY + sepMinR * moduleSize;
  const bw = (sepMaxC - sepMinC) * moduleSize;
  const bh = (sepMaxR - sepMinR) * moduleSize;

  ctx.fillStyle = lightColor;
  if (finderStyle === 'rounded' || finderStyle === 'extra-round') {
    roundedRectPath(ctx, bx - 0.5, by - 0.5, bw + 1, bh + 1, moduleSize * 0.7);
    ctx.fill();
  } else {
    ctx.fillRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
  }

  const x = qrX + originCol * moduleSize;
  const y = qrY + originRow * moduleSize;
  const outer = 7 * moduleSize;
  const mid = 5 * moduleSize;
  const inner = 3 * moduleSize;

  if (finderStyle === 'dots') {
    // Dot-matrix finder while maintaining exact 7x7 dark/light ring geometry
    for (let dr = 0; dr < 7; dr++) {
      for (let dc = 0; dc < 7; dc++) {
        const isOuterBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isInnerCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        if (isOuterBorder || isInnerCore) {
          ctx.fillStyle = darkColor;
          drawDotPrimitive(
            ctx,
            x + (dc + 0.5) * moduleSize,
            y + (dr + 0.5) * moduleSize,
            moduleSize * 0.88,
            'circle'
          );
        }
      }
    }
    return;
  }

  const outerRadius =
    finderStyle === 'classic'
      ? 0
      : finderStyle === 'minimal'
      ? moduleSize * 0.35
      : finderStyle === 'rounded'
      ? moduleSize * 1.4
      : moduleSize * 2.4;

  const midRadius = Math.max(0, outerRadius - moduleSize * 0.65);
  const innerRadius =
    finderStyle === 'classic'
      ? 0
      : finderStyle === 'minimal'
      ? moduleSize * 0.25
      : finderStyle === 'rounded'
      ? moduleSize * 0.75
      : moduleSize * 1.5;

  // Outer dark ring (7x7)
  ctx.fillStyle = darkColor;
  if (outerRadius > 0) {
    roundedRectPath(ctx, x, y, outer, outer, outerRadius);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, outer, outer);
  }

  // Middle light cutout (5x5)
  ctx.fillStyle = lightColor;
  if (midRadius > 0) {
    roundedRectPath(ctx, x + moduleSize, y + moduleSize, mid, mid, midRadius);
    ctx.fill();
  } else {
    ctx.fillRect(x + moduleSize, y + moduleSize, mid, mid);
  }

  // Inner dark eye (3x3)
  ctx.fillStyle = darkColor;
  if (innerRadius > 0) {
    roundedRectPath(ctx, x + 2 * moduleSize, y + 2 * moduleSize, inner, inner, innerRadius);
    ctx.fill();
  } else {
    ctx.fillRect(x + 2 * moduleSize, y + 2 * moduleSize, inner, inner);
  }
}

/**
 * Draws a crisp 5x5 QR alignment pattern centered at (cr, cc) matching the selected finder style.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function drawAlignmentPattern(
  ctx: CanvasRenderingContext2D,
  qrX: number,
  qrY: number,
  moduleSize: number,
  cr: number,
  cc: number,
  finderStyle: FinderStyle,
  darkColor: string,
  lightColor: string
): void {
  const x = qrX + (cc - 2) * moduleSize;
  const y = qrY + (cr - 2) * moduleSize;
  const r =
    finderStyle === 'classic'
      ? 0
      : finderStyle === 'extra-round'
      ? moduleSize * 1.2
      : moduleSize * 0.55;

  // Outer 5x5 dark
  ctx.fillStyle = darkColor;
  if (r > 0) {
    roundedRectPath(ctx, x, y, 5 * moduleSize, 5 * moduleSize, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, 5 * moduleSize, 5 * moduleSize);
  }

  // Middle 3x3 light
  ctx.fillStyle = lightColor;
  if (r > 0) {
    roundedRectPath(
      ctx,
      x + moduleSize,
      y + moduleSize,
      3 * moduleSize,
      3 * moduleSize,
      Math.max(0, r * 0.55)
    );
    ctx.fill();
  } else {
    ctx.fillRect(x + moduleSize, y + moduleSize, 3 * moduleSize, 3 * moduleSize);
  }

  // Center 1x1 dark
  ctx.fillStyle = darkColor;
  drawDotPrimitive(
    ctx,
    qrX + (cc + 0.5) * moduleSize,
    qrY + (cr + 0.5) * moduleSize,
    moduleSize * 0.96,
    finderStyle === 'dots' || finderStyle === 'extra-round' ? 'circle' : 'square'
  );
}

/**
 * Carves true postage-stamp scalloped circular perforations around all 4 edges of the canvas.
 * Uses destination-out compositing so downloaded PNGs have authentic transparent stamp cutouts.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function applyStampPerforations(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const notchCount = 15;
  const spacing = width / (notchCount + 1);
  const radius = spacing * 0.31;

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';

  // Top & bottom perforations
  for (let i = 1; i <= notchCount; i++) {
    const cx = i * spacing;
    ctx.beginPath();
    ctx.arc(cx, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, height, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left & right perforations
  const vCount = Math.round((height / width) * notchCount);
  const vSpacing = height / (vCount + 1);
  for (let i = 1; i <= vCount; i++) {
    const cy = i * vSpacing;
    ctx.beginPath();
    ctx.arc(0, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(width, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle corner quarter-notches
  const corners: Array<[number, number]> = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the user's artwork transformed & color-graded into an offscreen buffer sized to the QR matrix,
 * returning both the offscreen canvas and a low-res per-module RGB sample array for adaptive dot blending.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function renderTransformedArtworkBuffer(
  imageEl: HTMLImageElement,
  qrSizePx: number,
  matrixSize: number,
  config: StudioConfig
): {
  artCanvas: HTMLCanvasElement;
  moduleSamples: Uint8ClampedArray;
} {
  const artCanvas = document.createElement('canvas');
  const px = Math.max(64, Math.round(qrSizePx));
  artCanvas.width = px;
  artCanvas.height = px;
  const actx = artCanvas.getContext('2d');

  if (actx) {
    actx.fillStyle = config.style.cardColor;
    actx.fillRect(0, 0, px, px);

    const { zoom, positionX, positionY, rotation, brightness, contrast, saturation, opacity, filter } =
      config.image;

    // Compute cover-fit dimensions so non-square photos fill the square QR cleanly
    const imgW = imageEl.naturalWidth || imageEl.width || 1;
    const imgH = imageEl.naturalHeight || imageEl.height || 1;
    const coverScale = Math.max(px / imgW, px / imgH) * zoom;
    const drawW = imgW * coverScale;
    const drawH = imgH * coverScale;
    const offsetX = (positionX / 100) * (px * 0.5);
    const offsetY = (positionY / 100) * (px * 0.5);

    actx.save();
    actx.globalAlpha = Math.max(0, Math.min(1, opacity / 100));
    actx.filter = buildCanvasFilterString(brightness, contrast, saturation, filter);
    actx.translate(px / 2 + offsetX, px / 2 + offsetY);
    actx.rotate((rotation * Math.PI) / 180);
    actx.drawImage(imageEl, -drawW / 2, -drawH / 2, drawW, drawH);
    actx.restore();

    // Apply subtle duotone tint wash when the duotone preset is selected
    if (filter === 'duotone') {
      actx.save();
      actx.globalCompositeOperation = 'color';
      const grad = actx.createLinearGradient(0, 0, px, px);
      grad.addColorStop(0, '#3b28cc');
      grad.addColorStop(1, '#f472b6');
      actx.fillStyle = grad;
      actx.globalAlpha = 0.65;
      actx.fillRect(0, 0, px, px);
      actx.restore();
    }
  }

  // Downsample the rendered artwork into an exact matrixSize x matrixSize grid to sample each module's average RGB
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = matrixSize;
  sampleCanvas.height = matrixSize;
  const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  let moduleSamples = new Uint8ClampedArray(matrixSize * matrixSize * 4);

  if (sctx) {
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(artCanvas, 0, 0, matrixSize, matrixSize);
    moduleSamples = sctx.getImageData(0, 0, matrixSize, matrixSize).data;
  }

  return { artCanvas, moduleSamples };
}

/**
 * Main render function: draws the complete Visual QR Code onto the target Canvas element.
 * Returns layout metrics for interactive canvas hit-testing (e.g., Subject Mask painting).
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function renderVisualQRToCanvas(
  canvas: HTMLCanvasElement,
  matrix: AnalyzedQRMatrix,
  config: StudioConfig,
  options: RenderOptions
): CanvasLayoutMetrics {
  const layout = computeLayoutMetrics(matrix.size, config, options.width);

  if (canvas.width !== layout.canvasWidth || canvas.height !== layout.canvasHeight) {
    canvas.width = layout.canvasWidth;
    canvas.height = layout.canvasHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return layout;

  const { style, subject } = config;
  const { size, modules, roles, version } = matrix;
  const { qrX, qrY, qrSize, moduleSize } = layout;

  ctx.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);

  // 1. Draw frame background
  ctx.save();
  ctx.fillStyle = style.cardColor;
  if (style.frameStyle === 'card') {
    roundedRectPath(ctx, 0, 0, layout.canvasWidth, layout.canvasHeight, layout.canvasWidth * 0.045);
    ctx.fill();
  } else if (style.frameStyle === 'polaroid') {
    roundedRectPath(ctx, 0, 0, layout.canvasWidth, layout.canvasHeight, layout.canvasWidth * 0.028);
    ctx.fill();
  } else {
    ctx.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  }
  ctx.restore();

  // 2. Render transformed artwork strictly inside the QR code square
  let moduleSamples: Uint8ClampedArray | null = null;
  const hasImage = Boolean(options.imageElement && config.image.opacity > 0);

  if (hasImage && options.imageElement) {
    const rendered = renderTransformedArtworkBuffer(options.imageElement, qrSize, size, config);
    moduleSamples = rendered.moduleSamples;

    ctx.save();
    roundedRectPath(ctx, qrX, qrY, qrSize, qrSize, style.frameStyle === 'raw' ? 0 : moduleSize * 0.45);
    ctx.clip();
    ctx.drawImage(rendered.artCanvas, qrX, qrY, qrSize, qrSize);
    ctx.restore();
  }

  // If user holds Before/After Compare, skip QR overlay completely to inspect raw artwork
  if (options.artworkOnly) {
    if (style.frameStyle === 'stamp') {
      applyStampPerforations(ctx, layout.canvasWidth, layout.canvasHeight);
    }
    return layout;
  }

  // 3. Render data, format, timing, and dark modules
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const role = roles[idx];

      // Finders, separators, and alignment patterns are drawn as crisp structural passes next
      if (role === 'finder' || role === 'separator' || role === 'alignment') {
        continue;
      }

      const isDark = modules[idx];
      const cx = qrX + (c + 0.5) * moduleSize;
      const cy = qrY + (r + 0.5) * moduleSize;

      // Without an artwork image, render a crisp editorial dot/module QR code
      if (!hasImage || !moduleSamples) {
        if (isDark) {
          ctx.fillStyle = style.darkColor;
          const noImgScale = role === 'timing' || role === 'format' ? 0.92 : Math.max(0.72, style.dotScale * 2.1);
          drawDotPrimitive(ctx, cx, cy, moduleSize * Math.min(0.96, noImgScale), style.dotShape);
        }
        continue;
      }

      // Timing pattern guides (row 6 and col 6): crisp high-contrast micro-squares when enabled
      if (role === 'timing' && style.showTimingGuides) {
        ctx.fillStyle = isDark ? style.darkColor : style.lightColor;
        const timingSize = moduleSize * 0.68;
        drawDotPrimitive(ctx, cx, cy, timingSize, style.dotShape === 'circle' ? 'circle' : 'square');
        continue;
      }

      // Format metadata and fixed dark module: enforce reliable contrast so scanners read version/EC/mask
      if (role === 'format' || role === 'dark-module') {
        ctx.fillStyle = isDark ? style.darkColor : style.lightColor;
        const fmtScale = Math.max(0.56, style.dotScale + 0.16);
        drawDotPrimitive(ctx, cx, cy, moduleSize * fmtScale, style.dotShape);
        continue;
      }

      // Data module: check Subject Mask protection first
      const isMasked = subject.enabled && Boolean(subject.maskedCells[`${r},${c}`]);
      if (isMasked && subject.mode === 'clear') {
        // Clear Subject Mode relies on Reed-Solomon ECC to leave the subject completely dot-free
        continue;
      }

      // Sample underlying artwork RGB & luminance at this module
      const pIdx = idx * 4;
      const sr = moduleSamples[pIdx];
      const sg = moduleSamples[pIdx + 1];
      const sb = moduleSamples[pIdx + 2];
      const lum = computeLuminance(sr, sg, sb);

      let dotScale = style.dotScale;
      let dotOpacity = 0.96;
      let fillStyle = isDark ? style.darkColor : style.lightColor;

      if (style.blendMode === 'adaptive') {
        const adapted = computeAdaptiveDotParams(isDark, lum, style.dotScale, style.contrastBoost);
        dotScale = adapted.scale;
        dotOpacity = adapted.opacity;
      } else if (style.blendMode === 'tinted') {
        const adapted = computeAdaptiveDotParams(isDark, lum, style.dotScale, style.contrastBoost);
        dotScale = Math.max(style.dotScale, adapted.scale);
        dotOpacity = Math.min(1, adapted.opacity + 0.08);
        if (isDark) {
          const dr = Math.round(sr * 0.12);
          const dg = Math.round(sg * 0.12);
          const db = Math.round(sb * 0.12);
          fillStyle = `rgb(${dr}, ${dg}, ${db})`;
        } else {
          const lr = Math.round(255 - (255 - sr) * 0.14);
          const lg = Math.round(255 - (255 - sg) * 0.14);
          const lb = Math.round(255 - (255 - sb) * 0.14);
          fillStyle = `rgb(${lr}, ${lg}, ${lb})`;
        }
      } else if (style.blendMode === 'dither') {
        // Ordered halftone scaling proportional to polarity delta
        const delta = isDark ? lum / 255 : 1 - lum / 255;
        dotScale = Math.max(0.24, Math.min(0.72, style.dotScale * (0.65 + delta * 0.85)));
        dotOpacity = Math.min(1, 0.55 + delta * 0.45);
      } else {
        // Classic uniform studio halftone
        dotScale = style.dotScale;
        dotOpacity = 0.96;
      }

      // Subtle Subject Mask Mode shrinks and softens dots across the painted face/subject
      if (isMasked && subject.mode === 'subtle') {
        dotScale = Math.min(dotScale, 0.25);
        dotOpacity = Math.min(dotOpacity, 0.68);
      }

      ctx.save();
      ctx.globalAlpha = dotOpacity;
      ctx.fillStyle = fillStyle;
      drawDotPrimitive(ctx, cx, cy, moduleSize * dotScale, style.dotShape);
      ctx.restore();
    }
  }

  // 4. Draw three 7x7 Finder Patterns cleanly on top
  const finderOrigins: Array<[number, number]> = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  for (const [fr, fc] of finderOrigins) {
    drawFinderPattern(
      ctx,
      qrX,
      qrY,
      moduleSize,
      fr,
      fc,
      size,
      style.finderStyle,
      style.darkColor,
      style.lightColor
    );
  }

  // 5. Draw 5x5 Alignment Patterns cleanly on top
  const alignments = getAlignmentCenters(version, size);
  for (const [cr, cc] of alignments) {
    drawAlignmentPattern(
      ctx,
      qrX,
      qrY,
      moduleSize,
      cr,
      cc,
      style.finderStyle,
      style.darkColor,
      style.lightColor
    );
  }

  // 6. Polaroid caption bar
  if (style.frameStyle === 'polaroid') {
    const captionY = layout.canvasWidth + (layout.canvasHeight - layout.canvasWidth) * 0.46;
    ctx.save();
    ctx.fillStyle = '#27272f';
    ctx.font = `500 ${Math.round(layout.canvasWidth * 0.028)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const caption = (style.polaroidCaption || 'VISUAL QR STUDIO').toUpperCase();
    ctx.fillText(caption, layout.canvasWidth / 2, captionY);
    ctx.restore();
  }

  // 7. Interactive Subject Brush Overlay (preview-only, never included in exports)
  if (options.showSubjectOverlay && subject.enabled && subject.showOverlay) {
    ctx.save();
    for (const key of Object.keys(subject.maskedCells)) {
      if (!subject.maskedCells[key]) continue;
      const [rStr, cStr] = key.split(',');
      const r = Number(rStr);
      const c = Number(cStr);
      if (r >= 0 && r < size && c >= 0 && c < size && roles[r * size + c] === 'data') {
        ctx.fillStyle = 'rgba(109, 40, 217, 0.24)';
        ctx.fillRect(qrX + c * moduleSize, qrY + r * moduleSize, moduleSize, moduleSize);
      }
    }
    ctx.restore();
  }

  // 8. Perforated postage stamp edge notches
  if (style.frameStyle === 'stamp') {
    applyStampPerforations(ctx, layout.canvasWidth, layout.canvasHeight);
  }

  return layout;
}

/**
 * Generates a standalone vector SVG representation of the Visual QR Code.
 * Embeds the transformed artwork raster cleanly inside the QR matrix while rendering every
 * finder, alignment marker, and micro-dot as resolution-independent SVG vector primitives.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function buildVisualQRSVG(
  matrix: AnalyzedQRMatrix,
  config: StudioConfig,
  imageElement: HTMLImageElement | null
): string {
  const width = 1000;
  const layout = computeLayoutMetrics(matrix.size, config, width);
  const { style, subject } = config;
  const { size, modules, roles, version } = matrix;
  const { qrX, qrY, qrSize, moduleSize } = layout;

  let artDataUrl = '';
  let moduleSamples: Uint8ClampedArray | null = null;
  const hasImage = Boolean(imageElement && config.image.opacity > 0);

  if (hasImage && imageElement) {
    const rendered = renderTransformedArtworkBuffer(imageElement, Math.round(qrSize), size, config);
    artDataUrl = rendered.artCanvas.toDataURL('image/png');
    moduleSamples = rendered.moduleSamples;
  }

  const shapes: string[] = [];

  const svgDot = (cx: number, cy: number, dSize: number, fill: string, opacity: number, shape: DotShape) => {
    const half = dSize / 2;
    const opAttr = opacity < 0.99 ? ` fill-opacity="${opacity.toFixed(2)}"` : '';
    if (shape === 'circle') {
      return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${half.toFixed(2)}" fill="${fill}"${opAttr}/>`;
    }
    if (shape === 'diamond') {
      const r = half * 1.12;
      const pts = `${cx.toFixed(2)},${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)},${cy.toFixed(2)} ${cx.toFixed(2)},${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)},${cy.toFixed(2)}`;
      return `<polygon points="${pts}" fill="${fill}"${opAttr}/>`;
    }
    const rx = shape === 'rounded' ? ` rx="${(dSize * 0.34).toFixed(2)}"` : '';
    return `<rect x="${(cx - half).toFixed(2)}" y="${(cy - half).toFixed(2)}" width="${dSize.toFixed(2)}" height="${dSize.toFixed(2)}"${rx} fill="${fill}"${opAttr}/>`;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const role = roles[idx];
      if (role === 'finder' || role === 'separator' || role === 'alignment') continue;

      const isDark = modules[idx];
      const cx = qrX + (c + 0.5) * moduleSize;
      const cy = qrY + (r + 0.5) * moduleSize;

      if (!hasImage || !moduleSamples) {
        if (isDark) {
          const noImgScale = role === 'timing' || role === 'format' ? 0.92 : Math.max(0.72, style.dotScale * 2.1);
          shapes.push(svgDot(cx, cy, moduleSize * Math.min(0.96, noImgScale), style.darkColor, 1, style.dotShape));
        }
        continue;
      }

      if (role === 'timing' && style.showTimingGuides) {
        shapes.push(
          svgDot(
            cx,
            cy,
            moduleSize * 0.68,
            isDark ? style.darkColor : style.lightColor,
            1,
            style.dotShape === 'circle' ? 'circle' : 'square'
          )
        );
        continue;
      }

      if (role === 'format' || role === 'dark-module') {
        shapes.push(
          svgDot(
            cx,
            cy,
            moduleSize * Math.max(0.56, style.dotScale + 0.16),
            isDark ? style.darkColor : style.lightColor,
            1,
            style.dotShape
          )
        );
        continue;
      }

      const isMasked = subject.enabled && Boolean(subject.maskedCells[`${r},${c}`]);
      if (isMasked && subject.mode === 'clear') continue;

      const pIdx = idx * 4;
      const lum = computeLuminance(moduleSamples[pIdx], moduleSamples[pIdx + 1], moduleSamples[pIdx + 2]);
      const adapted = computeAdaptiveDotParams(isDark, lum, style.dotScale, style.contrastBoost);
      let dScale = style.blendMode === 'halftone' ? style.dotScale : adapted.scale;
      let dOp = style.blendMode === 'halftone' ? 0.96 : adapted.opacity;

      if (isMasked && subject.mode === 'subtle') {
        dScale = Math.min(dScale, 0.25);
        dOp = Math.min(dOp, 0.68);
      }

      shapes.push(svgDot(cx, cy, moduleSize * dScale, isDark ? style.darkColor : style.lightColor, dOp, style.dotShape));
    }
  }

  // Vector Finders
  const finderOrigins: Array<[number, number]> = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  const outerR =
    style.finderStyle === 'classic'
      ? 0
      : style.finderStyle === 'rounded'
      ? moduleSize * 1.4
      : style.finderStyle === 'extra-round'
      ? moduleSize * 2.4
      : moduleSize * 0.35;

  for (const [fr, fc] of finderOrigins) {
    const sepMinR = Math.max(0, fr - 1);
    const sepMinC = Math.max(0, fc - 1);
    const sepMaxR = Math.min(size, fr + 8);
    const sepMaxC = Math.min(size, fc + 8);
    shapes.push(
      `<rect x="${(qrX + sepMinC * moduleSize).toFixed(2)}" y="${(qrY + sepMinR * moduleSize).toFixed(2)}" width="${((sepMaxC - sepMinC) * moduleSize).toFixed(2)}" height="${((sepMaxR - sepMinR) * moduleSize).toFixed(2)}" fill="${style.lightColor}"/>`
    );

    const x = qrX + fc * moduleSize;
    const y = qrY + fr * moduleSize;
    shapes.push(
      `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(7 * moduleSize).toFixed(2)}" height="${(7 * moduleSize).toFixed(2)}" rx="${outerR.toFixed(2)}" fill="${style.darkColor}"/>`
    );
    shapes.push(
      `<rect x="${(x + moduleSize).toFixed(2)}" y="${(y + moduleSize).toFixed(2)}" width="${(5 * moduleSize).toFixed(2)}" height="${(5 * moduleSize).toFixed(2)}" rx="${Math.max(0, outerR - moduleSize * 0.65).toFixed(2)}" fill="${style.lightColor}"/>`
    );
    shapes.push(
      `<rect x="${(x + 2 * moduleSize).toFixed(2)}" y="${(y + 2 * moduleSize).toFixed(2)}" width="${(3 * moduleSize).toFixed(2)}" height="${(3 * moduleSize).toFixed(2)}" rx="${(outerR * 0.5).toFixed(2)}" fill="${style.darkColor}"/>`
    );
  }

  // Vector Alignments
  const alignments = getAlignmentCenters(version, size);
  for (const [cr, cc] of alignments) {
    const x = qrX + (cc - 2) * moduleSize;
    const y = qrY + (cr - 2) * moduleSize;
    shapes.push(
      `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(5 * moduleSize).toFixed(2)}" height="${(5 * moduleSize).toFixed(2)}" fill="${style.darkColor}"/>`
    );
    shapes.push(
      `<rect x="${(x + moduleSize).toFixed(2)}" y="${(y + moduleSize).toFixed(2)}" width="${(3 * moduleSize).toFixed(2)}" height="${(3 * moduleSize).toFixed(2)}" fill="${style.lightColor}"/>`
    );
    shapes.push(
      `<rect x="${(x + 2 * moduleSize).toFixed(2)}" y="${(y + 2 * moduleSize).toFixed(2)}" width="${moduleSize.toFixed(2)}" height="${moduleSize.toFixed(2)}" fill="${style.darkColor}"/>`
    );
  }

  // Stamp SVG mask cutouts
  let stampMaskDefs = '';
  let rootMaskAttr = '';
  if (style.frameStyle === 'stamp') {
    const notchCount = 15;
    const spacing = layout.canvasWidth / (notchCount + 1);
    const radius = spacing * 0.31;
    const holes: string[] = [];
    for (let i = 1; i <= notchCount; i++) {
      const cx = i * spacing;
      holes.push(`<circle cx="${cx.toFixed(2)}" cy="0" r="${radius.toFixed(2)}" fill="black"/>`);
      holes.push(`<circle cx="${cx.toFixed(2)}" cy="${layout.canvasHeight}" r="${radius.toFixed(2)}" fill="black"/>`);
      holes.push(`<circle cx="0" cy="${cx.toFixed(2)}" r="${radius.toFixed(2)}" fill="black"/>`);
      holes.push(`<circle cx="${layout.canvasWidth}" cy="${cx.toFixed(2)}" r="${radius.toFixed(2)}" fill="black"/>`);
    }
    stampMaskDefs = `<mask id="stamp-mask"><rect width="100%" height="100%" fill="white"/>${holes.join('')}</mask>`;
    rootMaskAttr = ' mask="url(#stamp-mask)"';
  }

  const cardRadius = style.frameStyle === 'card' ? layout.canvasWidth * 0.045 : 0;
  const captionMarkup =
    style.frameStyle === 'polaroid'
      ? `<text x="${layout.canvasWidth / 2}" y="${(layout.canvasWidth + (layout.canvasHeight - layout.canvasWidth) * 0.5).toFixed(2)}" text-anchor="middle" font-family="monospace" font-size="28" fill="#27272f">${(style.polaroidCaption || 'VISUAL QR STUDIO').replace(/[<>&]/g, '')}</text>`
      : '';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.canvasWidth} ${layout.canvasHeight}" width="${layout.canvasWidth}" height="${layout.canvasHeight}">`,
    `<defs>${stampMaskDefs}</defs>`,
    `<g${rootMaskAttr}>`,
    `<rect width="${layout.canvasWidth}" height="${layout.canvasHeight}" rx="${cardRadius.toFixed(1)}" fill="${style.cardColor}"/>`,
    artDataUrl
      ? `<image href="${artDataUrl}" x="${qrX.toFixed(2)}" y="${qrY.toFixed(2)}" width="${qrSize.toFixed(2)}" height="${qrSize.toFixed(2)}" preserveAspectRatio="none"/>`
      : '',
    ...shapes,
    captionMarkup,
    `</g>`,
    `</svg>`,
  ].join('\n');
}

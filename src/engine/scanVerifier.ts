/*
 * File: src/engine/scanVerifier.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Runs real-time multi-stress client-side QR verification using jsQR across
 *              three simulated camera conditions (native scale, mid-distance downscale, and
 *              optical blur stress test), plus an Auto-Optimize Scannability solver.
 */

import jsQR from 'jsqr';
import type {
  AnalyzedQRMatrix,
  ScanStressResult,
  StudioConfig,
  VerificationReport,
} from '../types/qr';
import { renderVisualQRToCanvas } from './artworkRenderer';

/**
 * Decodes a canvas at a target resolution and optional optical blur filter using jsQR.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function runSingleScanTest(
  sourceCanvas: HTMLCanvasElement,
  targetDim: number,
  blurPx: number,
  expectedPayload: string,
  label: string
): ScanStressResult {
  const aspect = sourceCanvas.height / Math.max(1, sourceCanvas.width);
  const w = Math.min(targetDim, sourceCanvas.width);
  const h = Math.round(w * aspect);

  const probe = document.createElement('canvas');
  probe.width = w;
  probe.height = h;
  const ctx = probe.getContext('2d', { willReadFrequently: true });

  if (!ctx) {
    return { label, passed: false, decodedText: null };
  }

  // Always composite onto an opaque light backdrop so transparent stamp notches remain clean
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  if (blurPx > 0) {
    ctx.filter = `blur(${blurPx}px)`;
  }
  ctx.drawImage(sourceCanvas, 0, 0, w, h);
  ctx.filter = 'none';

  const imgData = ctx.getImageData(0, 0, w, h);
  const result = jsQR(imgData.data, w, h, { inversionAttempts: 'dontInvert' });
  const decodedText = result?.data ?? null;
  const passed = decodedText !== null && decodedText === expectedPayload;

  return { label, passed, decodedText };
}

/**
 * Verifies a rendered Visual QR canvas across 3 realistic camera stress conditions:
 * 1. Direct Close Scan (560px crisp)
 * 2. Mid-Distance Camera Scan (320px downsampled)
 * 3. Slight Defocus / Motion Stress (360px + 0.85px Gaussian blur)
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function verifyVisualQRCanvas(
  sourceCanvas: HTMLCanvasElement,
  expectedPayload: string
): VerificationReport {
  const t0 = performance.now();

  const tests: ScanStressResult[] = [
    runSingleScanTest(sourceCanvas, 560, 0, expectedPayload, 'Direct Close Scan'),
    runSingleScanTest(sourceCanvas, 320, 0, expectedPayload, 'Mid-Distance Scale'),
    runSingleScanTest(sourceCanvas, 360, 0.85, expectedPayload, 'Soft Focus Stress'),
  ];

  const score = tests.filter((t) => t.passed).length;
  const firstMatch = tests.find((t) => t.decodedText !== null)?.decodedText ?? null;
  const matchesTarget = firstMatch === expectedPayload;

  let status: VerificationReport['status'] = 'failed';
  if (score === 3) {
    status = 'verified';
  } else if (score >= 1) {
    status = 'borderline';
  }

  return {
    status,
    score,
    totalTests: tests.length,
    decodedPayload: firstMatch,
    matchesTarget,
    tests,
    durationMs: Math.round(performance.now() - t0),
  };
}

/**
 * Iteratively searches minimal adjustments to dotScale, contrastBoost, and timing guides
 * until the artwork passes all 3 scan stress tests (or returns the highest-scoring preset).
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function autoOptimizeScannability(
  matrix: AnalyzedQRMatrix,
  config: StudioConfig,
  expectedPayload: string,
  imageElement: HTMLImageElement | null
): {
  optimizedConfig: StudioConfig;
  report: VerificationReport;
} {
  const scratch = document.createElement('canvas');

  // Progressive candidate tweaks from gentlest visual impact to strongest contrast recovery
  const candidates: Array<Partial<StudioConfig['style']>> = [
    { dotScale: Math.max(config.style.dotScale, 0.38), contrastBoost: Math.max(config.style.contrastBoost, 78), showTimingGuides: true },
    { dotScale: Math.max(config.style.dotScale, 0.44), contrastBoost: 88, showTimingGuides: true, blendMode: 'adaptive' },
    { dotScale: Math.max(config.style.dotScale, 0.50), contrastBoost: 95, showTimingGuides: true, blendMode: 'adaptive' },
    { dotScale: 0.56, contrastBoost: 100, showTimingGuides: true, blendMode: 'halftone' },
  ];

  let bestConfig = config;
  renderVisualQRToCanvas(scratch, matrix, config, { width: 640, imageElement });
  let bestReport = verifyVisualQRCanvas(scratch, expectedPayload);

  if (bestReport.score === 3) {
    return { optimizedConfig: config, report: bestReport };
  }

  for (const patch of candidates) {
    const trialConfig: StudioConfig = {
      ...config,
      style: { ...config.style, ...patch },
      subject:
        config.subject.enabled && config.subject.mode === 'clear'
          ? { ...config.subject, mode: 'subtle' }
          : config.subject,
    };

    renderVisualQRToCanvas(scratch, matrix, trialConfig, { width: 640, imageElement });
    const trialReport = verifyVisualQRCanvas(scratch, expectedPayload);

    if (trialReport.score > bestReport.score) {
      bestConfig = trialConfig;
      bestReport = trialReport;
    }

    if (trialReport.score === 3) {
      return { optimizedConfig: trialConfig, report: trialReport };
    }
  }

  return { optimizedConfig: bestConfig, report: bestReport };
}

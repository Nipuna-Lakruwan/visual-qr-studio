/*
 * File: src/engine/batchExport.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Client-side CSV parser, filename sanitizer, bulk Visual QR generator with
 *              per-row jsQR verification, and JSZip archive bundler for batch campaign exports.
 */

import JSZip from 'jszip';
import {
  BASE_EXPORT_PX,
  type ExportScale,
  type StudioConfig,
} from '../types/qr';
import { generateAnalyzedQR } from './qrMatrix';
import { buildVisualQRSVG, renderVisualQRToCanvas } from './artworkRenderer';
import { verifyVisualQRCanvas } from './scanVerifier';

export interface BatchRowItem {
  id: string;
  label: string;
  payload: string;
}

export interface BatchGeneratedItem {
  row: BatchRowItem;
  previewDataUrl: string;
  verifiedScore: number;
  totalTests: number;
  matrixSize: number;
}

export const SAMPLE_BATCH_CSV = `label,url
Landing Page,https://github.com
Product Docs,https://vitejs.dev
React Guide,https://react.dev
Tailwind Design,https://tailwindcss.com
TypeScript Spec,https://typescriptlang.org
Community Hub,https://github.com/explore`;

/**
 * Splits a single CSV line while honoring RFC-4180 double-quoted fields containing commas.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Parses raw CSV or newline-delimited text into structured BatchRowItems.
 * Automatically detects optional header rows (e.g. "label,url" or "name,link")
 * and supports both 1-column (payload only) and 2-column (label, payload) input.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function parseBatchCsv(rawText: string): BatchRowItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const rows: BatchRowItem[] = [];
  let startIndex = 0;

  // Detect common CSV headers on the first line
  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const looksLikeHeader =
    (firstCols.length >= 2 &&
      ['label', 'name', 'title', 'id', 'slug'].includes(firstCols[0]) &&
      ['url', 'link', 'payload', 'text', 'value', 'data'].includes(firstCols[1])) ||
    (firstCols.length === 1 && ['url', 'link', 'payload', 'text'].includes(firstCols[0]));

  if (looksLikeHeader) {
    startIndex = 1;
  }

  for (let i = startIndex; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length >= 2 && cols[1].length > 0) {
      rows.push({
        id: `row-${i}-${rows.length}`,
        label: cols[0] || `QR ${rows.length + 1}`,
        payload: cols[1],
      });
    } else if (cols[0].length > 0) {
      const idxNum = String(rows.length + 1).padStart(2, '0');
      rows.push({
        id: `row-${i}-${rows.length}`,
        label: `QR-${idxNum}`,
        payload: cols[0],
      });
    }
  }

  return rows;
}

/**
 * Converts an arbitrary label into a safe, lowercase filename slug for ZIP archives.
 * Modified by Nipuna Lakruwan on 2026-11-28: Exported both sanitizeFileSlug and sanitizeFilename
 * with zero-padded fallback slugs (e.g. "qr-04") for clean alphabetical sorting in ZIP exports.
 */
export function sanitizeFileSlug(label: string, fallbackIndex: number): string {
  const cleaned = label
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const idxNum = String(fallbackIndex + 1).padStart(2, '0');
  return cleaned.length > 0 ? cleaned : `qr-${idxNum}`;
}

export const sanitizeFilename = sanitizeFileSlug;

/**
 * Compact URL-shareable preset payload shape (omits raw user-uploaded binary images).
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export interface ShareablePresetPayload {
  payloadMode?: StudioConfig['payloadMode'];
  urlText?: string;
  errorCorrection?: StudioConfig['errorCorrection'];
  maskPattern?: StudioConfig['maskPattern'];
  presetId?: string;
  image?: Partial<StudioConfig['image']>;
  style?: Partial<StudioConfig['style']>;
  exportScale?: StudioConfig['exportScale'];
}

/**
 * Encodes a StudioConfig into a compact URL-safe base64 token for "#preset=..." links.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function encodeShareablePreset(config: StudioConfig): string {
  const payload: ShareablePresetPayload = {
    payloadMode: config.payloadMode,
    urlText: config.urlText,
    errorCorrection: config.errorCorrection,
    maskPattern: config.maskPattern,
    presetId: config.imageMeta?.presetId,
    image: config.image,
    style: config.style,
    exportScale: config.exportScale,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decodes a URL-safe base64 token from "#preset=..." back into a partial Studio preset.
 * Returns null if the token is invalid or corrupted.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function decodeShareablePreset(token: string): ShareablePresetPayload | null {
  if (!token) return null;
  try {
    const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as ShareablePresetPayload;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Renders preview thumbnails and runs real-time jsQR verification for each batch row.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export async function generateBatchPreviews(
  rows: BatchRowItem[],
  baseConfig: StudioConfig,
  imageElement: HTMLImageElement | null,
  onProgress?: (completed: number, total: number) => void
): Promise<BatchGeneratedItem[]> {
  const results: BatchGeneratedItem[] = [];
  const canvas = document.createElement('canvas');

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowConfig: StudioConfig = {
      ...baseConfig,
      payloadMode: 'text',
      rawText: row.payload,
      style: {
        ...baseConfig.style,
        polaroidCaption: row.label,
      },
    };

    const matrix = generateAnalyzedQR(row.payload, rowConfig.errorCorrection, rowConfig.maskPattern);
    renderVisualQRToCanvas(canvas, matrix, rowConfig, {
      width: 440,
      imageElement,
      showSubjectOverlay: false,
      artworkOnly: false,
    });

    const report = verifyVisualQRCanvas(canvas, row.payload);
    results.push({
      row,
      previewDataUrl: canvas.toDataURL('image/png'),
      verifiedScore: report.score,
      totalTests: report.totalTests,
      matrixSize: matrix.size,
    });

    onProgress?.(i + 1, rows.length);
    // Yield to browser paint loop on larger batches so progress bar animates smoothly
    if (i % 2 === 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }

  return results;
}

/**
 * Renders all batch rows at the chosen export resolution (PNG or Vector SVG) and bundles
 * them along with a manifest CSV into a single client-side ZIP download.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export async function exportBatchAsZip(
  rows: BatchRowItem[],
  baseConfig: StudioConfig,
  imageElement: HTMLImageElement | null,
  format: 'png' | 'svg',
  scale: ExportScale,
  onProgress?: (completed: number, total: number) => void
): Promise<Blob> {
  const zip = new JSZip();
  const canvas = document.createElement('canvas');
  const targetPx = BASE_EXPORT_PX * scale;
  const manifestLines = ['filename,label,payload,matrix_size'];
  const usedNames = new Map<string, number>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowConfig: StudioConfig = {
      ...baseConfig,
      payloadMode: 'text',
      rawText: row.payload,
      style: {
        ...baseConfig.style,
        polaroidCaption: row.label,
      },
    };

    const matrix = generateAnalyzedQR(row.payload, rowConfig.errorCorrection, rowConfig.maskPattern);
    const baseSlug = sanitizeFilename(row.label, i);
    const seen = usedNames.get(baseSlug) ?? 0;
    usedNames.set(baseSlug, seen + 1);
    const finalSlug = seen > 0 ? `${baseSlug}-${seen + 1}` : baseSlug;
    const filename = `${finalSlug}.${format}`;

    if (format === 'svg') {
      const svgMarkup = buildVisualQRSVG(matrix, rowConfig, imageElement);
      zip.file(filename, svgMarkup);
    } else {
      renderVisualQRToCanvas(canvas, matrix, rowConfig, {
        width: targetPx,
        imageElement,
        showSubjectOverlay: false,
        artworkOnly: false,
      });
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob) {
        zip.file(filename, blob);
      }
    }

    const safeLabel = row.label.replace(/"/g, '""');
    const safePayload = row.payload.replace(/"/g, '""');
    manifestLines.push(`"${filename}","${safeLabel}","${safePayload}",${matrix.size}x${matrix.size}`);

    onProgress?.(i + 1, rows.length);
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  zip.file('manifest.csv', manifestLines.join('\n'));
  return zip.generateAsync({ type: 'blob' });
}

/*
 * File: src/engine/engine.test.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27 (Modified: 2026-11-28)
 * Action: Modified
 * Previous: Covered payload encoders, QR structural role classification, Subject Mask ECC budget,
 *           and adaptive halftone luminance contrast math.
 * Change (2026-11-28 by Nipuna Lakruwan): Added unit tests for RFC-4180 CSV batch parsing,
 *           filename slug sanitization, and shareable URL preset round-trip serialization.
 */

import { describe, expect, it } from 'vitest';
import { DEFAULT_STUDIO_CONFIG } from '../types/qr';
import { buildQRPayload, formatByteSize } from './payloads';
import { computeSubjectMaskStats, generateAnalyzedQR } from './qrMatrix';
import { computeAdaptiveDotParams, computeLuminance } from './artworkRenderer';
import {
  decodeShareablePreset,
  encodeShareablePreset,
  parseBatchCsv,
  sanitizeFileSlug,
} from './batchExport';

describe('Payload Encoders', () => {
  it('encodes URL payload and falls back safely when blank', () => {
    expect(buildQRPayload({ ...DEFAULT_STUDIO_CONFIG, payloadMode: 'url', urlText: 'https://visualqr.dev' })).toBe(
      'https://visualqr.dev'
    );
    expect(buildQRPayload({ ...DEFAULT_STUDIO_CONFIG, payloadMode: 'url', urlText: '   ' })).toBe(
      'https://example.com'
    );
  });

  it('encodes Wi-Fi payload with special character escaping', () => {
    const wifiPayload = buildQRPayload({
      ...DEFAULT_STUDIO_CONFIG,
      payloadMode: 'wifi',
      wifi: {
        ssid: 'Art;Studio:5G',
        password: 'p@ss\\word"1',
        encryption: 'WPA',
        hidden: true,
      },
    });
    expect(wifiPayload).toBe('WIFI:T:WPA;S:Art\\;Studio\\:5G;P:p@ss\\\\word\\"1;H:true;;');
  });

  it('encodes vCard 3.0 payload cleanly', () => {
    const vcard = buildQRPayload({
      ...DEFAULT_STUDIO_CONFIG,
      payloadMode: 'vcard',
    });
    expect(vcard).toContain('BEGIN:VCARD');
    expect(vcard).toContain('VERSION:3.0');
    expect(vcard).toContain('FN:Alex Rivera');
    expect(vcard).toContain('END:VCARD');
  });

  it('formats byte sizes cleanly', () => {
    expect(formatByteSize(512)).toBe('512 B');
    expect(formatByteSize(279 * 1024)).toBe('279.0 KB');
  });
});

describe('QR Matrix Analysis & Subject ECC Budget', () => {
  it('classifies finder, separator, timing, and alignment patterns accurately', () => {
    const matrix = generateAnalyzedQR('https://example.com', 'H');
    expect(matrix.size).toBeGreaterThanOrEqual(25);
    expect(matrix.roles[0]).toBe('finder'); // top-left corner
    expect(matrix.roles[7]).toBe('separator'); // right of top-left finder
    expect(matrix.roles[6 * matrix.size + 8]).toBe('timing'); // horizontal timing
    expect(matrix.roles[8 * matrix.size + 6]).toBe('timing'); // vertical timing
    expect(matrix.dataModuleCount).toBeGreaterThan(100);
  });

  it('flags dense QR matrices when links are long', () => {
    const shortMatrix = generateAnalyzedQR('https://a.co', 'H');
    const longMatrix = generateAnalyzedQR(
      'https://example.com/very/long/campaign/path?utm_source=print&utm_medium=poster&id=9918273645',
      'H'
    );
    expect(shortMatrix.densityStatus).toBe('optimal');
    expect(longMatrix.densityStatus).toBe('dense');
  });

  it('calculates subject mask ECC budget accurately and ignores non-data modules', () => {
    const matrix = generateAnalyzedQR('https://example.com', 'H');
    // Finder cell (0,0) must not count against data module ECC budget
    const statsFinderOnly = computeSubjectMaskStats(matrix, { '0,0': true });
    expect(statsFinderOnly.maskedDataCount).toBe(0);
    expect(statsFinderOnly.isOverBudget).toBe(false);

    // Masking 50% of all cells should trigger over-budget protection
    const heavyMask: Record<string, boolean> = {};
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < Math.floor(matrix.size / 2); c++) {
        heavyMask[`${r},${c}`] = true;
      }
    }
    const statsHeavy = computeSubjectMaskStats(matrix, heavyMask);
    expect(statsHeavy.isOverBudget).toBe(true);
  });
});

describe('Adaptive Halftone Contrast Math', () => {
  it('computes ITU-R BT.709 luminance correctly', () => {
    expect(computeLuminance(0, 0, 0)).toBe(0);
    expect(Math.round(computeLuminance(255, 255, 255))).toBe(255);
    expect(computeLuminance(0, 255, 0)).toBeGreaterThan(computeLuminance(0, 0, 255));
  });

  it('boosts dark dot opacity on bright artwork and softens it on dark artwork', () => {
    const onBright = computeAdaptiveDotParams(true, 240, 0.36, 70);
    const onDark = computeAdaptiveDotParams(true, 15, 0.36, 70);
    expect(onBright.opacity).toBeGreaterThan(onDark.opacity);
    expect(onBright.scale).toBeGreaterThan(onDark.scale);
  });

  it('boosts light dot opacity on dark artwork and softens it on bright artwork', () => {
    const onDark = computeAdaptiveDotParams(false, 20, 0.36, 70);
    const onBright = computeAdaptiveDotParams(false, 245, 0.36, 70);
    expect(onDark.opacity).toBeGreaterThan(onBright.opacity);
    expect(onDark.scale).toBeGreaterThan(onBright.scale);
  });
});

describe('Batch CSV Parser & Shareable Presets', () => {
  it('parses two-column CSV with headers and quoted commas accurately', () => {
    const csv = `label,url\n"Stage A, Hall 1",https://example.com/a\nVIP Lounge,https://example.com/vip`;
    const rows = parseBatchCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].label).toBe('Stage A, Hall 1');
    expect(rows[0].payload).toBe('https://example.com/a');
    expect(rows[1].label).toBe('VIP Lounge');
  });

  it('parses single-column URL lists with automatic labels', () => {
    const rows = parseBatchCsv('https://one.dev\nhttps://two.dev');
    expect(rows).toHaveLength(2);
    expect(rows[0].label).toBe('QR-01');
    expect(rows[1].payload).toBe('https://two.dev');
  });

  it('sanitizes arbitrary labels into safe filename slugs', () => {
    expect(sanitizeFileSlug('VIP Pass #1 (2026)!', 0)).toBe('vip-pass-1-2026');
    expect(sanitizeFileSlug('   !!!   ', 3)).toBe('qr-04');
  });

  it('round-trips StudioConfig through shareable URL preset encoding', () => {
    const custom = {
      ...DEFAULT_STUDIO_CONFIG,
      urlText: 'https://github.com/visual-qr',
      style: { ...DEFAULT_STUDIO_CONFIG.style, frameStyle: 'stamp' as const, dotShape: 'circle' as const },
      exportScale: 4 as const,
    };
    const token = encodeShareablePreset(custom);
    const decoded = decodeShareablePreset(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.urlText).toBe('https://github.com/visual-qr');
    expect(decoded?.style?.frameStyle).toBe('stamp');
    expect(decoded?.style?.dotShape).toBe('circle');
    expect(decoded?.exportScale).toBe(4);
  });
});

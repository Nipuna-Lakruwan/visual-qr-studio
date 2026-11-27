/*
 * File: src/engine/payloads.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Encodes structured payloads (URL, Wi-Fi WPA/WEP, vCard 3.0, mailto, plain text)
 *              into standards-compliant QR strings with proper escaping and fallback handling.
 */

import type { StudioConfig } from '../types/qr';

/**
 * Escapes special characters in Wi-Fi QR fields per ZXing specification.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function escapeWifiValue(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

/**
 * Builds the final QR payload string from the active payload mode in StudioConfig.
 * Falls back cleanly to a non-empty default URL so QR generation never throws on empty input.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function buildQRPayload(config: StudioConfig): string {
  switch (config.payloadMode) {
    case 'url': {
      const trimmed = config.urlText.trim();
      return trimmed.length > 0 ? trimmed : 'https://example.com';
    }

    case 'text': {
      const trimmed = config.rawText.trim();
      return trimmed.length > 0 ? trimmed : 'Visual QR Studio';
    }

    case 'wifi': {
      const { ssid, password, encryption, hidden } = config.wifi;
      const safeSsid = escapeWifiValue(ssid.trim() || 'MyNetwork');
      const safePass = encryption === 'nopass' ? '' : escapeWifiValue(password);
      return `WIFI:T:${encryption};S:${safeSsid};P:${safePass};H:${hidden ? 'true' : 'false'};;`;
    }

    case 'vcard': {
      const v = config.vcard;
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${v.lastName.trim()};${v.firstName.trim()};;;`,
        `FN:${`${v.firstName} ${v.lastName}`.trim() || 'Contact'}`,
      ];
      if (v.organization.trim()) lines.push(`ORG:${v.organization.trim()}`);
      if (v.title.trim()) lines.push(`TITLE:${v.title.trim()}`);
      if (v.phone.trim()) lines.push(`TEL;TYPE=CELL:${v.phone.trim()}`);
      if (v.email.trim()) lines.push(`EMAIL:${v.email.trim()}`);
      if (v.website.trim()) lines.push(`URL:${v.website.trim()}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }

    case 'email': {
      const to = config.email.to.trim() || 'hello@example.com';
      const params = new URLSearchParams();
      if (config.email.subject.trim()) params.set('subject', config.email.subject.trim());
      if (config.email.body.trim()) params.set('body', config.email.body.trim());
      const query = params.toString();
      return query ? `mailto:${to}?${query}` : `mailto:${to}`;
    }

    default:
      return 'https://example.com';
  }
}

/**
 * Formats byte count into a human-readable string (e.g., "279 KB").
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/*
 * File: src/App.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27 (Modified: 2026-11-28)
 * Action: Modified
 * Previous: Initialized only into the Gallery view with the default Noir Silhouette starter artwork.
 * Change (2026-11-28 by Nipuna Lakruwan): Added URL hash hydration (#preset=...) so shareable
 *           GitHub Pages links open directly into Studio with the shared QR styling, payload,
 *           and starter artwork preset already applied.
 */

import React, { useState } from 'react';
import {
  DEFAULT_IMAGE_SETTINGS,
  DEFAULT_STUDIO_CONFIG,
  DEFAULT_STYLE_SETTINGS,
  type GalleryArtwork,
  type StudioConfig,
} from './types/qr';
import { getProceduralArtworkDataUrl } from './engine/proceduralArt';
import { generateAnalyzedQR } from './engine/qrMatrix';
import { decodeShareablePreset } from './engine/batchExport';
import { GalleryView } from './components/GalleryView';
import { StudioView } from './components/StudioView';

/**
 * Builds a centered circular subject mask for artworks that specify a focal subject region.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function createCircularSubjectMask(matrixSize: number, radiusFraction: number): Record<string, boolean> {
  const cells: Record<string, boolean> = {};
  const center = (matrixSize - 1) / 2;
  const maxR = matrixSize * radiusFraction;
  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      if (Math.hypot(r - center, c - center) <= maxR) {
        cells[`${r},${c}`] = true;
      }
    }
  }
  return cells;
}

export const App: React.FC = () => {
  const initialHashPreset = (() => {
    const hash = window.location.hash;
    if (!hash.startsWith('#preset=')) return null;
    return decodeShareablePreset(hash.slice('#preset='.length));
  })();

  const [view, setView] = useState<'gallery' | 'studio'>(initialHashPreset ? 'studio' : 'gallery');
  const [config, setConfig] = useState<StudioConfig>(() => {
    const presetId = initialHashPreset?.presetId || 'noir-silhouette';
    const starterUrl = getProceduralArtworkDataUrl(presetId, 720);
    return {
      ...DEFAULT_STUDIO_CONFIG,
      payloadMode: initialHashPreset?.payloadMode ?? DEFAULT_STUDIO_CONFIG.payloadMode,
      urlText: initialHashPreset?.urlText ?? DEFAULT_STUDIO_CONFIG.urlText,
      errorCorrection: initialHashPreset?.errorCorrection ?? DEFAULT_STUDIO_CONFIG.errorCorrection,
      maskPattern: initialHashPreset?.maskPattern ?? DEFAULT_STUDIO_CONFIG.maskPattern,
      exportScale: initialHashPreset?.exportScale ?? DEFAULT_STUDIO_CONFIG.exportScale,
      imageSrc: starterUrl,
      imageMeta: {
        name: `${presetId}.png`,
        sizeBytes: Math.round((starterUrl.length * 3) / 4),
        width: 720,
        height: 720,
        presetId,
      },
      image: { ...DEFAULT_IMAGE_SETTINGS, ...(initialHashPreset?.image ?? {}) },
      style: { ...DEFAULT_STYLE_SETTINGS, ...(initialHashPreset?.style ?? {}) },
    };
  });

  const handleOpenStudio = (presetArtwork?: GalleryArtwork) => {
    if (presetArtwork) {
      const fullUrl = getProceduralArtworkDataUrl(presetArtwork.id, 720);
      const matrix = generateAnalyzedQR(presetArtwork.url, 'H');
      const maskedCells = presetArtwork.defaultSubjectRadius
        ? createCircularSubjectMask(matrix.size, presetArtwork.defaultSubjectRadius)
        : {};

      setConfig((prev) => ({
        ...prev,
        payloadMode: 'url',
        urlText: presetArtwork.url,
        errorCorrection: 'H',
        imageSrc: fullUrl,
        imageMeta: {
          name: `${presetArtwork.id}.png`,
          sizeBytes: Math.round((fullUrl.length * 3) / 4),
          width: 720,
          height: 720,
          presetId: presetArtwork.id,
        },
        image: { ...DEFAULT_IMAGE_SETTINGS, ...(presetArtwork.imageOverrides ?? {}) },
        style: { ...DEFAULT_STYLE_SETTINGS, ...presetArtwork.styleOverrides },
        subject: {
          ...prev.subject,
          enabled: Boolean(presetArtwork.defaultSubjectRadius),
          mode: 'subtle',
          maskedCells,
        },
      }));
    }
    setView('studio');
  };

  if (view === 'gallery') {
    return <GalleryView onOpenStudio={handleOpenStudio} />;
  }

  return (
    <StudioView
      config={config}
      onChangeConfig={setConfig}
      onBackToGallery={() => setView('gallery')}
    />
  );
};

export default App;

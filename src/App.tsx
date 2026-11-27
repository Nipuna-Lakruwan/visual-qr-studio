/*
 * File: src/App.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Root application component coordinating navigation between the interactive 3D
 *              Gallery View (Spiral & Orbit) and the Visual QR Studio editor, including loading
 *              gallery artworks directly into the studio for remixing.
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
  const [view, setView] = useState<'gallery' | 'studio'>('gallery');
  const [config, setConfig] = useState<StudioConfig>(() => {
    // Seed initial studio state with the Noir Silhouette starter artwork so Studio looks great immediately
    const starterUrl = getProceduralArtworkDataUrl('noir-silhouette', 720);
    return {
      ...DEFAULT_STUDIO_CONFIG,
      imageSrc: starterUrl,
      imageMeta: {
        name: 'midnight-stage.png',
        sizeBytes: Math.round((starterUrl.length * 3) / 4),
        width: 720,
        height: 720,
        presetId: 'noir-silhouette',
      },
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

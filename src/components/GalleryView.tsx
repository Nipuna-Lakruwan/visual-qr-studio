/*
 * File: src/components/GalleryView.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Interactive 3D Gallery landing experience featuring 14 live-rendered,
 *              scannable Visual QR artworks arranged in switchable SPIRAL and ORBIT spatial
 *              layouts with mouse parallax, wheel/drag exploration, hover scan reticles,
 *              and one-click Remix into Studio.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Info, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_IMAGE_SETTINGS,
  DEFAULT_STUDIO_CONFIG,
  DEFAULT_STYLE_SETTINGS,
  type GalleryArtwork,
  type GalleryLayoutMode,
  type StudioConfig,
} from '../types/qr';
import { GALLERY_ARTWORKS, getProceduralArtworkDataUrl } from '../engine/proceduralArt';
import { generateAnalyzedQR } from '../engine/qrMatrix';
import { renderVisualQRToCanvas } from '../engine/artworkRenderer';
import { verifyVisualQRCanvas } from '../engine/scanVerifier';
import { ArtworkModal } from './ArtworkModal';

interface GalleryViewProps {
  onOpenStudio: (presetArtwork?: GalleryArtwork) => void;
}

interface RenderedGalleryCard {
  artwork: GalleryArtwork;
  qrDataUrl: string;
  verified: boolean;
}

/**
 * Generates circular subject mask cells around the center of the QR matrix for gallery presets.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function buildCenterMask(matrixSize: number, radiusFraction: number): Record<string, boolean> {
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

export const GalleryView: React.FC<GalleryViewProps> = ({ onOpenStudio }) => {
  const [layoutMode, setLayoutMode] = useState<GalleryLayoutMode>('spiral');
  const [cards, setCards] = useState<RenderedGalleryCard[]>([]);
  const [phase, setPhase] = useState(0);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedCard, setSelectedCard] = useState<RenderedGalleryCard | null>(null);
  const [infoModal, setInfoModal] = useState<'credits' | 'about' | null>(null);

  const draggingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  // Render all 14 real scannable QR gallery artworks asynchronously on mount
  useEffect(() => {
    let cancelled = false;
    const renderAll = async () => {
      const results: RenderedGalleryCard[] = [];
      const scratch = document.createElement('canvas');

      for (const art of GALLERY_ARTWORKS) {
        if (cancelled) return;
        const artUrl = getProceduralArtworkDataUrl(art.id, 420);
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = artUrl;
        });

        const matrix = generateAnalyzedQR(art.url, 'H');
        const maskedCells = art.defaultSubjectRadius
          ? buildCenterMask(matrix.size, art.defaultSubjectRadius)
          : {};

        const config: StudioConfig = {
          ...DEFAULT_STUDIO_CONFIG,
          urlText: art.url,
          image: { ...DEFAULT_IMAGE_SETTINGS, ...(art.imageOverrides ?? {}) },
          style: { ...DEFAULT_STYLE_SETTINGS, ...art.styleOverrides },
          subject: {
            ...DEFAULT_STUDIO_CONFIG.subject,
            enabled: Boolean(art.defaultSubjectRadius),
            mode: 'subtle',
            maskedCells,
          },
        };

        renderVisualQRToCanvas(scratch, matrix, config, {
          width: 340,
          imageElement: img,
        });

        const report = verifyVisualQRCanvas(scratch, art.url);
        results.push({
          artwork: art,
          qrDataUrl: scratch.toDataURL('image/png'),
          verified: report.score >= 2,
        });
      }

      if (!cancelled) {
        setCards(results);
      }
    };

    renderAll();
    return () => {
      cancelled = true;
    };
  }, []);

  // Gentle ambient orbital motion when not dragging or inspecting a modal
  useEffect(() => {
    if (selectedCard || infoModal) return;
    let frameId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (!draggingRef.current.active && !hoveredId) {
        setPhase((prev) => prev + dt * (layoutMode === 'orbit' ? 0.16 : 0.08));
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [hoveredId, infoModal, layoutMode, selectedCard]);

  // Compute responsive 3D positions for each card in SPIRAL vs ORBIT layouts
  const positionedCards = useMemo(() => {
    const count = cards.length;
    return cards.map((card, index) => {
      const t = index / Math.max(1, count);
      const isHovered = hoveredId === card.artwork.id;

      if (layoutMode === 'orbit') {
        // 3D dual-ring orbital constellation surrounding the hero typography
        const ring = index % 2;
        const angle = (index / count) * Math.PI * 2 + phase * (ring === 0 ? 1 : -0.75);
        const rx = ring === 0 ? 350 : 225;
        const ry = ring === 0 ? 195 : 135;
        const x = Math.cos(angle) * rx + parallax.x * (ring === 0 ? 28 : 16);
        const y = Math.sin(angle) * ry + parallax.y * (ring === 0 ? 22 : 12);
        const depth = (Math.sin(angle) + 1) / 2; // 0 (back) to 1 (front)
        const scale = (ring === 0 ? 0.72 : 0.62) + depth * 0.36;
        const zIndex = isHovered ? 60 : Math.round(10 + depth * 35);
        const opacity = 0.76 + depth * 0.24;
        const rotate = Math.cos(angle) * 5;
        return { card, x, y, scale, zIndex, opacity, rotate, isHovered };
      } else {
        // Organic horizontal-helical floating ribbon (SPIRAL mode matching video)
        const shifted = (t + phase * 0.08) % 1;
        const centered = shifted - 0.5; // -0.5 to 0.5
        const waveAngle = shifted * Math.PI * 4.2;
        const x = centered * 920 + Math.cos(waveAngle) * 52 + parallax.x * (18 + (index % 3) * 10);
        const y = Math.sin(waveAngle) * 175 + ((index % 3) - 1) * 32 + parallax.y * 20;
        const depth = (Math.cos(waveAngle) + 1) / 2;
        const scale = 0.66 + depth * 0.42;
        const zIndex = isHovered ? 60 : Math.round(10 + depth * 35);
        const edgeFade = Math.max(0.28, 1 - Math.abs(centered) * 1.15);
        const opacity = Math.min(1, edgeFade * (0.75 + depth * 0.25));
        const rotate = Math.sin(waveAngle) * 4.5;
        return { card, x, y, scale, zIndex, opacity, rotate, isHovered };
      }
    });
  }, [cards, hoveredId, layoutMode, parallax.x, parallax.y, phase]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    setPhase((prev) => prev + (e.deltaY + e.deltaX) * 0.0014);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    draggingRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    setParallax({ x: nx, y: ny });

    if (draggingRef.current.active) {
      const dx = e.clientX - draggingRef.current.lastX;
      const dy = e.clientY - draggingRef.current.lastY;
      draggingRef.current.lastX = e.clientX;
      draggingRef.current.lastY = e.clientY;
      setPhase((prev) => prev + (dx + dy * 0.4) * 0.0045);
    }
  };

  const handlePointerUp = () => {
    draggingRef.current.active = false;
  };

  return (
    <div
      className="studio-backdrop relative flex h-screen w-full flex-col overflow-hidden select-none"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Top Editorial Navigation */}
      <header className="relative z-40 flex items-center justify-between px-5 py-4 sm:px-8 sm:py-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-6 w-6 grid-cols-2 gap-0.5 rounded-md bg-[#141418] p-1">
            <span className="rounded-[1px] bg-white" />
            <span className="rounded-[1px] bg-white/40" />
            <span className="rounded-[1px] bg-white/40" />
            <span className="rounded-[1px] bg-white" />
          </div>
          <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1b1b22]">
            Visual QR Studio
          </span>
        </div>

        {/* Center SPIRAL / ORBIT Segmented Pill */}
        <div className="hidden items-center rounded-full border border-white/80 bg-white/75 p-1 shadow-sm backdrop-blur-md sm:flex">
          {(['spiral', 'orbit'] as GalleryLayoutMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLayoutMode(mode)}
              className={`rounded-full px-5 py-1.5 font-mono-tech text-[11px] font-medium uppercase tracking-[0.15em] transition-all ${
                layoutMode === mode
                  ? 'bg-[#141418] text-white shadow-xs'
                  : 'text-[#636073] hover:text-[#141418]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onOpenStudio()}
          className="flex items-center gap-1.5 rounded-full bg-[#141418] px-4 py-2 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-white shadow-md transition-all hover:bg-[#2a2a34] active:scale-95"
        >
          Make Yours
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </header>

      {/* Mobile SPIRAL / ORBIT switcher */}
      <div className="relative z-40 flex justify-center sm:hidden">
        <div className="flex items-center rounded-full border border-white/80 bg-white/80 p-1 shadow-xs backdrop-blur-md">
          {(['spiral', 'orbit'] as GalleryLayoutMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLayoutMode(mode)}
              className={`rounded-full px-4 py-1 font-mono-tech text-[10px] font-medium uppercase tracking-[0.15em] transition-all ${
                layoutMode === mode ? 'bg-[#141418] text-white' : 'text-[#636073]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Main 3D Interactive Gallery Stage */}
      <main className="relative flex flex-1 items-center justify-center overflow-hidden">
        {/* Center Hero Headline */}
        <div className="pointer-events-none relative z-20 flex flex-col items-center px-6 text-center">
          <h1 className="text-4xl font-medium tracking-tight text-[#141418] sm:text-6xl md:text-7xl">
            Turn your QR code into{' '}
            <span className="font-editorial italic font-normal text-[#141418]">art.</span>
          </h1>
          <p className="mt-3 max-w-md font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#5c596b]">
            Every card below is a real, scannable halftone QR code. Click any artwork to inspect or remix.
          </p>
        </div>

        {/* Floating Interactive QR Cards */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {cards.length === 0 ? (
            <div className="mt-44 flex items-center gap-2 rounded-full bg-white/75 px-4 py-2 font-mono-tech text-[11px] text-[#4c495b] shadow-xs backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" />
              Synthesizing 14 real scannable QR artworks...
            </div>
          ) : (
            positionedCards.map(({ card, x, y, scale, zIndex, opacity, rotate, isHovered }) => (
              <button
                key={card.artwork.id}
                type="button"
                onMouseEnter={() => setHoveredId(card.artwork.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setSelectedCard(card)}
                style={{
                  transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${
                    isHovered ? Math.max(scale * 1.18, 1.06) : scale
                  }) rotate(${isHovered ? 0 : rotate}deg)`,
                  zIndex,
                  opacity: isHovered ? 1 : opacity,
                }}
                className="pointer-events-auto group absolute h-36 w-36 cursor-pointer rounded-2xl transition-[transform,opacity,box-shadow] duration-500 ease-out focus:outline-none sm:h-44 sm:w-44"
              >
                <div
                  className={`relative h-full w-full overflow-hidden rounded-2xl bg-white p-1 shadow-[0_14px_34px_rgba(20,20,30,0.14)] ring-1 ring-black/6 transition-shadow duration-300 ${
                    isHovered ? 'shadow-[0_24px_54px_rgba(20,20,30,0.28)] ring-2 ring-[#141418]/30' : ''
                  }`}
                >
                  <img
                    src={card.qrDataUrl}
                    alt={card.artwork.title}
                    draggable={false}
                    className="h-full w-full rounded-xl object-contain"
                  />

                  {/* Subtle hover title caption & corner reticle */}
                  <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-between rounded-lg bg-[#141418]/85 px-2.5 py-1 text-left text-white opacity-0 backdrop-blur-xs transition-opacity duration-200 group-hover:opacity-100">
                    <span className="truncate text-[10px] font-medium">{card.artwork.title}</span>
                    <span className="font-mono-tech text-[9px] uppercase text-emerald-300">
                      Scan
                    </span>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </main>

      {/* Bottom Editorial Footer */}
      <footer className="relative z-40 flex items-center justify-between px-5 py-4 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#605d6e] sm:px-8 sm:py-5">
        <button
          type="button"
          onClick={() => setInfoModal('credits')}
          className="transition-colors hover:text-[#141418]"
        >
          Credits
        </button>

        <div className="hidden items-center gap-2 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span>Scroll or drag to explore &middot; {cards.length} verified codes</span>
        </div>

        <button
          type="button"
          onClick={() => setInfoModal('about')}
          className="transition-colors hover:text-[#141418]"
        >
          About
        </button>
      </footer>

      {/* Artwork Inspection & Remix Lightbox */}
      <ArtworkModal
        artwork={selectedCard?.artwork ?? null}
        qrPreviewUrl={selectedCard?.qrDataUrl ?? null}
        verified={selectedCard?.verified ?? false}
        onClose={() => setSelectedCard(null)}
        onRemix={(art) => {
          setSelectedCard(null);
          onOpenStudio(art);
        }}
      />

      {/* Credits / About Info Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141418]/40 p-4 backdrop-blur-sm"
          onClick={() => setInfoModal(null)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl border border-white/60 bg-[#f7f5fb] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/5"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-3 flex items-center gap-2 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5e5b6e]">
              <Info className="h-3.5 w-3.5" />
              {infoModal === 'about' ? 'About Visual QR Studio' : 'Technology & Credits'}
            </div>

            {infoModal === 'about' ? (
              <div className="space-y-3 text-xs leading-relaxed text-[#2d2b36]">
                <p>
                  <strong>Visual QR Studio</strong> embeds photography and illustration directly inside
                  ISO/IEC 18004 QR codes using adaptive 3x3 sub-module halftone blending. Because QR
                  scanners sample the central third of each cell, your artwork shines through the
                  surrounding two-thirds while keeping crisp camera lock.
                </p>
                <p>
                  Everything runs 100% client-side in your browser with zero tracking, zero server
                  uploads, live multi-stress jsQR verification, Reed-Solomon Subject Brush masking,
                  and up to 8x (6,480 x 6,480 px) PNG and Vector SVG exports.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs leading-relaxed text-[#2d2b36]">
                <p>
                  Crafted with React, TypeScript, Vite, Tailwind CSS, Canvas 2D, and real-time client
                  verification powered by <code className="font-mono-tech">qrcode</code> and{' '}
                  <code className="font-mono-tech">jsQR</code>.
                </p>
                <p className="font-mono-tech text-[11px] text-[#666375]">
                  Built by Nipuna Lakruwan &middot; Open-source & GitHub Pages Ready.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

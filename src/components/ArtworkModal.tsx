/*
 * File: src/components/ArtworkModal.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Interactive lightbox modal for inspecting a gallery Visual QR artwork,
 *              showing animated camera scanner reticle corners, real-time jsQR scan confirmation,
 *              and a one-click Remix in Studio action.
 */

import React from 'react';
import { Check, ExternalLink, Sparkles, X } from 'lucide-react';
import type { GalleryArtwork } from '../types/qr';

interface ArtworkModalProps {
  artwork: GalleryArtwork | null;
  qrPreviewUrl: string | null;
  verified: boolean;
  onClose: () => void;
  onRemix: (artwork: GalleryArtwork) => void;
}

export const ArtworkModal: React.FC<ArtworkModalProps> = ({
  artwork,
  qrPreviewUrl,
  verified,
  onClose,
  onRemix,
}) => {
  if (!artwork || !qrPreviewUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141418]/45 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-md flex-col items-center rounded-3xl border border-white/60 bg-[#f6f4fa]/95 p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-[#3a3a45] transition-colors hover:bg-black/10 hover:text-[#141418]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-1 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#6d6a7c]">
          {artwork.category} &middot; {artwork.artist}
        </div>
        <h3 className="mb-5 text-xl font-semibold tracking-tight text-[#141418]">
          {artwork.title}
        </h3>

        {/* Artwork with animated camera scan reticle corners */}
        <div className="relative mb-5 p-3">
          <span className="pointer-events-none absolute left-0 top-0 h-6 w-6 rounded-tl-xl border-l-2 border-t-2 border-[#141418]" />
          <span className="pointer-events-none absolute right-0 top-0 h-6 w-6 rounded-tr-xl border-r-2 border-t-2 border-[#141418]" />
          <span className="pointer-events-none absolute bottom-0 left-0 h-6 w-6 rounded-bl-xl border-b-2 border-l-2 border-[#141418]" />
          <span className="pointer-events-none absolute bottom-0 right-0 h-6 w-6 rounded-br-xl border-b-2 border-r-2 border-[#141418]" />

          <div className="relative overflow-hidden rounded-2xl shadow-xl">
            <img
              src={qrPreviewUrl}
              alt={artwork.title}
              className="h-64 w-64 object-contain sm:h-72 sm:w-72"
            />
            <div className="animate-scan-beam pointer-events-none absolute inset-x-2 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_rgba(16,185,129,0.9)]" />
          </div>
        </div>

        {/* Live verified notification pill matching video aesthetic */}
        <div className="mb-5 flex w-full items-center gap-3 rounded-2xl border border-black/5 bg-white px-4 py-3 shadow-sm">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              verified ? 'bg-[#141418] text-white' : 'bg-amber-500 text-white'
            }`}
          >
            <Check className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#141418]">
              {verified ? 'QR code found & verified' : 'Artistic QR preview'}
            </div>
            <div className="truncate font-mono-tech text-[11px] text-[#6d6a7c]">
              Opens {artwork.url}
            </div>
          </div>
          <a
            href={artwork.url}
            target="_blank"
            rel="noreferrer"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f2f0f7] text-[#454352] transition-colors hover:bg-[#e5e1ef]"
            title="Open target URL"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => onRemix(artwork)}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#141418] px-5 py-3 font-mono-tech text-xs font-semibold uppercase tracking-wider text-white transition-all hover:bg-[#2a2a33] active:scale-[0.98]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Remix This Design in Studio
        </button>
      </div>
    </div>
  );
};

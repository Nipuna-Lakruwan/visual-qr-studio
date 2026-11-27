/*
 * File: src/engine/proceduralArt.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Synthesizes 14 original, high-resolution, CORS-free procedural artworks on
 *              HTML5 Canvas for the interactive 3D Gallery (Spiral & Orbit modes) and Studio
 *              starter presets. Every artwork is cached as a data URL so it loads instantly
 *              on GitHub Pages with zero external network dependencies.
 */

import type { GalleryArtwork } from '../types/qr';

export const GALLERY_ARTWORKS: GalleryArtwork[] = [
  {
    id: 'noir-silhouette',
    title: 'Midnight Stage',
    artist: 'Studio Collection',
    category: 'Editorial',
    url: 'https://github.com',
    palette: ['#0f172a', '#64748b', '#e2e8f0'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'square', dotScale: 0.36, frameStyle: 'card' },
    defaultSubjectRadius: 0.24,
  },
  {
    id: 'crimson-totem',
    title: 'Crimson Oracle',
    artist: 'Pop Archive',
    category: 'Surreal',
    url: 'https://react.dev',
    palette: ['#dc2626', '#18181b', '#fef08a'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'square', dotScale: 0.38, frameStyle: 'card' },
    defaultSubjectRadius: 0.2,
  },
  {
    id: 'ukiyo-wave',
    title: 'Indigo Tide',
    artist: 'Woodblock Lab',
    category: 'Illustration',
    url: 'https://vitejs.dev',
    palette: ['#1d4ed8', '#38bdf8', '#fef3c7'],
    styleOverrides: { blendMode: 'tinted', dotShape: 'rounded', dotScale: 0.38, frameStyle: 'stamp' },
  },
  {
    id: 'prism-botanical',
    title: 'Botanical Bloom',
    artist: 'Flora Press',
    category: 'Botanical',
    url: 'https://tailwindcss.com',
    palette: ['#059669', '#f59e0b', '#ec4899'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'circle', dotScale: 0.37, frameStyle: 'card' },
  },
  {
    id: 'bauhaus-rhythm',
    title: 'Bauhaus Study 04',
    artist: 'Constructivist',
    category: 'Geometric',
    url: 'https://typescriptlang.org',
    palette: ['#ef4444', '#facc15', '#1d4ed8'],
    styleOverrides: { blendMode: 'halftone', dotShape: 'square', dotScale: 0.36, frameStyle: 'card' },
  },
  {
    id: 'solar-mandala',
    title: 'Sunburst Mandala',
    artist: 'Sacred Geometry',
    category: 'Abstract',
    url: 'https://github.com/explore',
    palette: ['#1e1b4b', '#f59e0b', '#fde68a'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'diamond', dotScale: 0.38, frameStyle: 'stamp' },
    defaultSubjectRadius: 0.22,
  },
  {
    id: 'iridescent-aura',
    title: 'Opalescent Silk',
    artist: 'Chroma Field',
    category: 'Gradient',
    url: 'https://developer.mozilla.org',
    palette: ['#a855f7', '#06b6d4', '#f472b6'],
    styleOverrides: { blendMode: 'tinted', dotShape: 'circle', dotScale: 0.39, finderStyle: 'rounded', frameStyle: 'card' },
  },
  {
    id: 'cyber-horizon',
    title: 'Synthwave Dusk',
    artist: 'Neon District',
    category: 'Retro',
    url: 'https://web.dev',
    palette: ['#311042', '#ec4899', '#22d3ee'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'square', dotScale: 0.37, frameStyle: 'card' },
  },
  {
    id: 'stained-cathedral',
    title: 'Rose Window',
    artist: 'Glassworks',
    category: 'Ornament',
    url: 'https://w3.org',
    palette: ['#0f766e', '#f43f5e', '#f59e0b'],
    styleOverrides: { blendMode: 'tinted', dotShape: 'rounded', dotScale: 0.38, finderStyle: 'rounded', frameStyle: 'card' },
  },
  {
    id: 'emerald-forest',
    title: 'Velvet Moss',
    artist: 'Canopy Studio',
    category: 'Organic',
    url: 'https://npmjs.com',
    palette: ['#064e3b', '#34d399', '#d1fae5'],
    styleOverrides: { blendMode: 'dither', dotShape: 'circle', dotScale: 0.4, frameStyle: 'card' },
  },
  {
    id: 'pop-feline',
    title: 'Electric Cat',
    artist: 'Riso Club',
    category: 'Pop Art',
    url: 'https://github.com/trending',
    palette: ['#fb7185', '#38bdf8', '#fde047'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'square', dotScale: 0.37, frameStyle: 'stamp' },
    defaultSubjectRadius: 0.22,
  },
  {
    id: 'alpine-moon',
    title: 'Moonlit Ridge',
    artist: 'Nordic Print',
    category: 'Landscape',
    url: 'https://pages.github.com',
    palette: ['#1e293b', '#818cf8', '#f8fafc'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'square', dotScale: 0.36, frameStyle: 'polaroid' },
  },
  {
    id: 'koi-ripples',
    title: 'Vermilion Koi',
    artist: 'Kyoto Ink',
    category: 'Illustration',
    url: 'https://canvas.dev',
    palette: ['#0c4a6e', '#f97316', '#f8fafc'],
    styleOverrides: { blendMode: 'tinted', dotShape: 'circle', dotScale: 0.38, finderStyle: 'extra-round', frameStyle: 'card' },
  },
  {
    id: 'terrazzo-pop',
    title: 'Confetti Terrazzo',
    artist: 'Milan Craft',
    category: 'Pattern',
    url: 'https://design.systems',
    palette: ['#fdf2f8', '#7c3aed', '#f97316'],
    styleOverrides: { blendMode: 'adaptive', dotShape: 'rounded', dotScale: 0.38, frameStyle: 'card' },
  },
];

const artworkDataUrlCache = new Map<string, string>();

/**
 * Deterministic pseudo-random generator (Mulberry32) so every procedural artwork renders
 * identically across page reloads and export resolutions.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Renders one of the 14 curated procedural artworks onto an offscreen square canvas
 * and returns a cached PNG data URL.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function getProceduralArtworkDataUrl(artworkId: string, size = 720): string {
  const cacheKey = `${artworkId}:${size}`;
  const cached = artworkDataUrlCache.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const s = size;
  const rand = seededRandom(
    artworkId.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 17)
  );

  switch (artworkId) {
    case 'noir-silhouette': {
      // Moody cool-indigo stage spotlight with dramatic editorial silhouette
      const bg = ctx.createRadialGradient(s * 0.5, s * 0.36, s * 0.05, s * 0.5, s * 0.5, s * 0.72);
      bg.addColorStop(0, '#9fb1c8');
      bg.addColorStop(0.42, '#44546b');
      bg.addColorStop(1, '#121824');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      // Soft rim light beams
      ctx.save();
      ctx.globalAlpha = 0.25;
      const beam = ctx.createLinearGradient(0, 0, s, s);
      beam.addColorStop(0, '#e2e8f0');
      beam.addColorStop(0.5, 'transparent');
      beam.addColorStop(1, '#93c5fd');
      ctx.fillStyle = beam;
      ctx.fillRect(0, 0, s, s);
      ctx.restore();

      // Artistic portrait silhouette (head, flowing hair, raised dancer arm, dramatic collar)
      ctx.fillStyle = '#0d111a';
      ctx.beginPath();
      ctx.ellipse(s * 0.5, s * 0.85, s * 0.34, s * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Raised arm arc
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = s * 0.065;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 0.63, s * 0.66);
      ctx.quadraticCurveTo(s * 0.83, s * 0.44, s * 0.72, s * 0.2);
      ctx.stroke();

      // Hair cloud
      ctx.fillStyle = '#090c14';
      ctx.beginPath();
      ctx.ellipse(s * 0.49, s * 0.41, s * 0.19, s * 0.22, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Luminous porcelain face highlight
      const face = ctx.createRadialGradient(s * 0.49, s * 0.39, s * 0.02, s * 0.49, s * 0.41, s * 0.14);
      face.addColorStop(0, '#f1f5f9');
      face.addColorStop(0.7, '#cbd5e1');
      face.addColorStop(1, '#475569');
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.ellipse(s * 0.49, s * 0.41, s * 0.105, s * 0.135, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle bangs & eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(s * 0.45, s * 0.40, s * 0.022, s * 0.013, 0, 0, Math.PI * 2);
      ctx.ellipse(s * 0.53, s * 0.40, s * 0.022, s * 0.013, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.49, s * 0.46, s * 0.024, 0.1, Math.PI - 0.1);
      ctx.fill();
      break;
    }

    case 'crimson-totem': {
      // Surrealist crimson & obsidian editorial totem with concentric eyes
      const bg = ctx.createLinearGradient(0, 0, 0, s);
      bg.addColorStop(0, '#ef4444');
      bg.addColorStop(1, '#991b1b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      // Decorative rays
      ctx.save();
      ctx.translate(s / 2, s / 2);
      for (let i = 0; i < 24; i++) {
        ctx.rotate(Math.PI / 12);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.16)' : 'rgba(0, 0, 0, 0.15)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-s * 0.06, -s * 0.72);
        ctx.lineTo(s * 0.06, -s * 0.72);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Central obsidian pillar
      ctx.fillStyle = '#111116';
      ctx.beginPath();
      ctx.roundRect(s * 0.28, s * 0.1, s * 0.44, s * 0.8, s * 0.22);
      ctx.fill();

      // Three vertical surreal eyes
      const eyeYs = [0.29, 0.5, 0.71];
      for (const ey of eyeYs) {
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.ellipse(s * 0.5, s * ey, s * 0.14, s * 0.072, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(s * 0.5, s * ey, s * 0.056, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#09090b';
        ctx.beginPath();
        ctx.arc(s * 0.5, s * ey, s * 0.028, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'ukiyo-wave': {
      // Stylized woodblock indigo ocean waves with golden sun
      const sky = ctx.createLinearGradient(0, 0, 0, s);
      sky.addColorStop(0, '#fef3c7');
      sky.addColorStop(0.5, '#fde68a');
      sky.addColorStop(1, '#bae6fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, s, s);

      // Vermilion sun
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(s * 0.68, s * 0.26, s * 0.15, 0, Math.PI * 2);
      ctx.fill();

      // Layered scalloped indigo waves
      const waveColors = ['#1e3a8a', '#1d4ed8', '#0284c7', '#0f172a'];
      waveColors.forEach((col, layer) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        const baseY = s * (0.42 + layer * 0.14);
        ctx.moveTo(0, s);
        ctx.lineTo(0, baseY);
        for (let x = 0; x <= s; x += s / 40) {
          const y =
            baseY +
            Math.sin((x / s) * Math.PI * (3 + layer) + layer * 1.4) * (s * 0.065) -
            Math.cos((x / s) * Math.PI * 2) * (s * 0.03);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(s, s);
        ctx.closePath();
        ctx.fill();

        // White foam crest
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = s * 0.016;
        ctx.stroke();
      });
      break;
    }

    case 'prism-botanical': {
      const bg = ctx.createLinearGradient(0, 0, s, s);
      bg.addColorStop(0, '#ecfdf5');
      bg.addColorStop(0.5, '#d1fae5');
      bg.addColorStop(1, '#fef3c7');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      const leafColors = ['#047857', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6'];
      for (let i = 0; i < 26; i++) {
        ctx.save();
        const cx = rand() * s;
        const cy = rand() * s;
        ctx.translate(cx, cy);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = leafColors[i % leafColors.length];
        ctx.globalAlpha = 0.85;
        const rw = s * (0.06 + rand() * 0.09);
        const rh = s * (0.14 + rand() * 0.14);
        ctx.beginPath();
        ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = s * 0.006;
        ctx.beginPath();
        ctx.moveTo(0, -rh * 0.8);
        ctx.lineTo(0, rh * 0.8);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'bauhaus-rhythm': {
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(0, 0, s, s);

      // Bold primary geometric composition
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(0, 0, s * 0.5, s * 0.5);

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.5, s * 0.36, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.15);
      ctx.lineTo(s * 0.92, s * 0.88);
      ctx.lineTo(s * 0.08, s * 0.88);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#141418';
      ctx.fillRect(s * 0.14, s * 0.46, s * 0.72, s * 0.08);
      ctx.beginPath();
      ctx.arc(s * 0.28, s * 0.28, s * 0.11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5f0e6';
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.62, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'solar-mandala': {
      const bg = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.72);
      bg.addColorStop(0, '#312e81');
      bg.addColorStop(1, '#09071a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      ctx.save();
      ctx.translate(s / 2, s / 2);
      const rings = [
        { count: 24, r: s * 0.36, len: s * 0.16, col: '#f59e0b' },
        { count: 16, r: s * 0.25, len: s * 0.13, col: '#fde68a' },
        { count: 12, r: s * 0.15, len: s * 0.09, col: '#fb7185' },
      ];
      for (const ring of rings) {
        for (let i = 0; i < ring.count; i++) {
          ctx.save();
          ctx.rotate((i / ring.count) * Math.PI * 2);
          ctx.fillStyle = ring.col;
          ctx.beginPath();
          ctx.ellipse(0, -ring.r, ring.len * 0.28, ring.len * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'iridescent-aura': {
      const bg = ctx.createLinearGradient(0, 0, s, s);
      bg.addColorStop(0, '#f5d0fe');
      bg.addColorStop(0.5, '#c4b5fd');
      bg.addColorStop(1, '#a5f3fc');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      const blobs: Array<[number, number, number, string]> = [
        [0.28, 0.32, 0.42, 'rgba(168, 85, 247, 0.75)'],
        [0.74, 0.28, 0.38, 'rgba(6, 182, 212, 0.72)'],
        [0.64, 0.74, 0.44, 'rgba(244, 114, 182, 0.78)'],
        [0.32, 0.72, 0.36, 'rgba(250, 204, 21, 0.65)'],
      ];
      for (const [bx, by, br, col] of blobs) {
        const g = ctx.createRadialGradient(s * bx, s * by, 0, s * bx, s * by, s * br);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
      }

      // Silk contour ribbons
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = s * 0.012;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(s * 0.5, s * 0.5, s * (0.1 + i * 0.065), 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'cyber-horizon': {
      const sky = ctx.createLinearGradient(0, 0, 0, s * 0.6);
      sky.addColorStop(0, '#140826');
      sky.addColorStop(0.6, '#581c87');
      sky.addColorStop(1, '#ec4899');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, s, s * 0.6);

      // Retro striped synthwave sun
      const sunGrad = ctx.createLinearGradient(0, s * 0.18, 0, s * 0.58);
      sunGrad.addColorStop(0, '#fef08a');
      sunGrad.addColorStop(0.5, '#fb923c');
      sunGrad.addColorStop(1, '#f43f5e');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.44, s * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Sun scanlines
      ctx.fillStyle = '#581c87';
      for (let i = 0; i < 6; i++) {
        const sy = s * (0.42 + i * 0.032);
        ctx.fillRect(s * 0.24, sy, s * 0.52, s * (0.006 + i * 0.002));
      }

      // Perspective neon grid ground
      ctx.fillStyle = '#0c051a';
      ctx.fillRect(0, s * 0.58, s, s * 0.42);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = s * 0.007;
      for (let i = 0; i < 10; i++) {
        const y = s * 0.58 + Math.pow(i / 9, 1.8) * (s * 0.42);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 0.5 + i * s * 0.04, s * 0.58);
        ctx.lineTo(s * 0.5 + i * s * 0.24, s);
        ctx.stroke();
      }
      break;
    }

    case 'stained-cathedral': {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, s, s);
      const colors = ['#f43f5e', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#eab308'];
      ctx.save();
      ctx.translate(s / 2, s / 2);
      const sectors = 16;
      for (let ring = 4; ring >= 1; ring--) {
        const r = (ring / 4) * s * 0.62;
        for (let i = 0; i < sectors; i++) {
          const a0 = (i / sectors) * Math.PI * 2;
          const a1 = ((i + 1) / sectors) * Math.PI * 2;
          ctx.fillStyle = colors[(i + ring * 2) % colors.length];
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r, a0, a1);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#09090b';
          ctx.lineWidth = s * 0.012;
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }

    case 'emerald-forest': {
      const bg = ctx.createLinearGradient(0, 0, s, s);
      bg.addColorStop(0, '#022c22');
      bg.addColorStop(0.5, '#065f46');
      bg.addColorStop(1, '#10b981');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      for (let i = 0; i < 65; i++) {
        const cx = rand() * s;
        const cy = rand() * s;
        const r = s * (0.04 + rand() * 0.14);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(167, 243, 208, 0.28)' : 'rgba(6, 78, 59, 0.55)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'pop-feline': {
      // Vibrant risograph pop-art cat illustration ("Yes, even your cat!")
      const bg = ctx.createLinearGradient(0, 0, s, s);
      bg.addColorStop(0, '#38bdf8');
      bg.addColorStop(0.5, '#818cf8');
      bg.addColorStop(1, '#fb7185');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      // Halftone sunburst behind cat
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.52, s * 0.36, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(s * 0.26, s * 0.44);
      ctx.lineTo(s * 0.24, s * 0.18);
      ctx.lineTo(s * 0.44, s * 0.32);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(s * 0.74, s * 0.44);
      ctx.lineTo(s * 0.76, s * 0.18);
      ctx.lineTo(s * 0.56, s * 0.32);
      ctx.closePath();
      ctx.fill();

      // Head
      ctx.beginPath();
      ctx.ellipse(s * 0.5, s * 0.55, s * 0.27, s * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Inner pink ears
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(s * 0.29, s * 0.4);
      ctx.lineTo(s * 0.28, s * 0.25);
      ctx.lineTo(s * 0.39, s * 0.33);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.71, s * 0.4);
      ctx.lineTo(s * 0.72, s * 0.25);
      ctx.lineTo(s * 0.61, s * 0.33);
      ctx.closePath();
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(s * 0.39, s * 0.52, s * 0.065, s * 0.055, 0, 0, Math.PI * 2);
      ctx.ellipse(s * 0.61, s * 0.52, s * 0.065, s * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(s * 0.39, s * 0.52, s * 0.025, s * 0.045, 0, 0, Math.PI * 2);
      ctx.ellipse(s * 0.61, s * 0.52, s * 0.025, s * 0.045, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nose & whiskers
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(s * 0.47, s * 0.6);
      ctx.lineTo(s * 0.53, s * 0.6);
      ctx.lineTo(s * 0.5, s * 0.64);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'alpine-moon': {
      const sky = ctx.createLinearGradient(0, 0, 0, s);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.55, '#4338ca');
      sky.addColorStop(1, '#c7d2fe');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, s, s);

      // Crescent moon glow
      const glow = ctx.createRadialGradient(s * 0.5, s * 0.28, s * 0.04, s * 0.5, s * 0.28, s * 0.28);
      glow.addColorStop(0, 'rgba(255,255,255,0.95)');
      glow.addColorStop(0.4, 'rgba(199,210,254,0.45)');
      glow.addColorStop(1, 'rgba(199,210,254,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.28, s * 0.11, 0, Math.PI * 2);
      ctx.fill();

      // Layered alpine mountains
      const drawRidge = (color: string, peaks: Array<[number, number]>) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, s);
        for (const [px, py] of peaks) {
          ctx.lineTo(s * px, s * py);
        }
        ctx.lineTo(s, s);
        ctx.closePath();
        ctx.fill();
      };
      drawRidge('#312e81', [[0, 0.62], [0.25, 0.44], [0.52, 0.58], [0.78, 0.4], [1, 0.56]]);
      drawRidge('#1e1b4b', [[0, 0.74], [0.34, 0.55], [0.62, 0.68], [0.88, 0.52], [1, 0.66]]);
      drawRidge('#0f172a', [[0, 0.85], [0.2, 0.72], [0.55, 0.82], [0.8, 0.68], [1, 0.82]]);
      break;
    }

    case 'koi-ripples': {
      const pond = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.05, s * 0.5, s * 0.5, s * 0.75);
      pond.addColorStop(0, '#0284c7');
      pond.addColorStop(1, '#082f49');
      ctx.fillStyle = pond;
      ctx.fillRect(0, 0, s, s);

      // Ripples
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.lineWidth = s * 0.008;
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.arc(s * 0.5, s * 0.5, s * i * 0.09, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Twin yin-yang koi silhouettes
      const drawKoi = (angle: number, bodyColor: string, spotColor: string) => {
        ctx.save();
        ctx.translate(s / 2, s / 2);
        ctx.rotate(angle);
        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        ctx.ellipse(0, -s * 0.22, s * 0.16, s * 0.075, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = spotColor;
        ctx.beginPath();
        ctx.arc(s * 0.05, -s * 0.22, s * 0.04, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawKoi(0.4, '#f97316', '#ffffff');
      drawKoi(0.4 + Math.PI, '#f8fafc', '#ef4444');
      break;
    }

    case 'terrazzo-pop':
    default: {
      ctx.fillStyle = '#fdf4ff';
      ctx.fillRect(0, 0, s, s);
      const chips = ['#7c3aed', '#f97316', '#ec4899', '#14b8a6', '#facc15', '#1e293b'];
      for (let i = 0; i < 42; i++) {
        ctx.save();
        ctx.translate(rand() * s, rand() * s);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = chips[i % chips.length];
        const w = s * (0.04 + rand() * 0.09);
        const h = s * (0.04 + rand() * 0.08);
        ctx.beginPath();
        ctx.moveTo(-w / 2, -h / 3);
        ctx.lineTo(w / 2, -h / 2);
        ctx.lineTo(w / 3, h / 2);
        ctx.lineTo(-w / 2, h / 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  artworkDataUrlCache.set(cacheKey, dataUrl);
  return dataUrl;
}

/*
 * File: src/components/StudioView.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27 (Modified: 2026-11-28)
 * Action: Modified
 * Previous: Included Preset JSON import/export and Snapshot History drawer without batch CSV,
 *           live webcam/image scanner lab, or shareable URL preset links.
 * Change (2026-11-28 by Nipuna Lakruwan): Added Batch CSV Generator modal, Live Webcam & Image
 *           QR Scanner Lab modal, and Copy Shareable Preset Link (#preset=...) action in the
 *           Studio header so users can generate bulk ZIP campaigns and verify printed/screen
 *           codes directly in the browser.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Brush,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  Eraser,
  Eye,
  FileJson,
  Focus,
  ImagePlus,
  Layers,
  Link2,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  BASE_EXPORT_PX,
  DEFAULT_IMAGE_SETTINGS,
  DEFAULT_STYLE_SETTINGS,
  EXPORT_SCALES,
  type BlendMode,
  type ColorFilterPreset,
  type DotShape,
  type ErrorCorrectionLevel,
  type ExportFormat,
  type FinderStyle,
  type FrameStyle,
  type PayloadMode,
  type SavedSnapshot,
  type StudioConfig,
  type VerificationReport,
} from '../types/qr';
import { buildQRPayload, formatByteSize } from '../engine/payloads';
import { computeSubjectMaskStats, generateAnalyzedQR } from '../engine/qrMatrix';
import {
  buildVisualQRSVG,
  type CanvasLayoutMetrics,
  renderVisualQRToCanvas,
} from '../engine/artworkRenderer';
import { autoOptimizeScannability, verifyVisualQRCanvas } from '../engine/scanVerifier';
import { GALLERY_ARTWORKS, getProceduralArtworkDataUrl } from '../engine/proceduralArt';
import { encodeShareablePreset } from '../engine/batchExport';
import { TactileSlider } from './TactileSlider';
import { HistoryDrawer } from './HistoryDrawer';
import { LiveScannerModal } from './LiveScannerModal';
import { BatchGeneratorModal } from './BatchGeneratorModal';

interface StudioViewProps {
  config: StudioConfig;
  onChangeConfig: React.Dispatch<React.SetStateAction<StudioConfig>>;
  onBackToGallery: () => void;
}

const SNAPSHOT_STORAGE_KEY = 'visual_qr_studio_snapshots_v1';

export const StudioView: React.FC<StudioViewProps> = ({
  config,
  onChangeConfig,
  onBackToGallery,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const layoutRef = useRef<CanvasLayoutMetrics | null>(null);
  const paintingRef = useRef(false);

  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [openSections, setOpenSections] = useState({
    content: true,
    image: true,
    subject: false,
    style: false,
  });
  const [exportFormat, setExportFormat] = useState<ExportFormat>('png');
  const [downloadState, setDownloadState] = useState<'idle' | 'working' | 'done'>('idle');
  const [copiedState, setCopiedState] = useState(false);
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [showReticle, setShowReticle] = useState(false);
  const [showVerifyPopover, setShowVerifyPopover] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [hoverBrushPos, setHoverBrushPos] = useState<{ x: number; y: number } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [snapshotToast, setSnapshotToast] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<SavedSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedSnapshot[]) : [];
    } catch {
      return [];
    }
  });

  const [verification, setVerification] = useState<VerificationReport>({
    status: 'pending',
    score: 0,
    totalTests: 3,
    decodedPayload: null,
    matchesTarget: false,
    tests: [],
    durationMs: 0,
  });

  // Pre-build starter art thumbnails for quick 1-click experimentation
  const starterPresets = useMemo(
    () =>
      GALLERY_ARTWORKS.slice(0, 8).map((art) => ({
        art,
        thumb: getProceduralArtworkDataUrl(art.id, 128),
      })),
    []
  );

  // Compute live payload string and analyzed QR matrix
  const payloadText = useMemo(() => buildQRPayload(config), [config]);
  const matrix = useMemo(
    () => generateAnalyzedQR(payloadText, config.errorCorrection, config.maskPattern),
    [payloadText, config.errorCorrection, config.maskPattern]
  );

  const subjectStats = useMemo(
    () => computeSubjectMaskStats(matrix, config.subject.maskedCells),
    [matrix, config.subject.maskedCells]
  );

  // Load image element whenever config.imageSrc changes
  useEffect(() => {
    if (!config.imageSrc) {
      setLoadedImage(null);
      return;
    }
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (active) setLoadedImage(img);
    };
    img.onerror = () => {
      if (active) setLoadedImage(null);
    };
    img.src = config.imageSrc;
    return () => {
      active = false;
    };
  }, [config.imageSrc]);

  // Render preview canvas whenever matrix, config, image, or compare state changes
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    layoutRef.current = renderVisualQRToCanvas(canvas, matrix, config, {
      width: 680,
      imageElement: loadedImage,
      showSubjectOverlay: true,
      artworkOnly: compareOriginal,
    });
  }, [compareOriginal, config, loadedImage, matrix]);

  // Debounced real-time multi-stress jsQR verification
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const verifyCanvas = document.createElement('canvas');
      renderVisualQRToCanvas(verifyCanvas, matrix, config, {
        width: 580,
        imageElement: loadedImage,
        showSubjectOverlay: false,
        artworkOnly: false,
      });
      const report = verifyVisualQRCanvas(verifyCanvas, payloadText);
      setVerification(report);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [config, loadedImage, matrix, payloadText]);

  // Persist snapshots safely to localStorage
  const persistSnapshots = useCallback((next: SavedSnapshot[]) => {
    setSnapshots(next);
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(next.slice(0, 18)));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setSnapshotToast(msg);
    window.setTimeout(() => setSnapshotToast(null), 2200);
  }, []);

  // Load an uploaded file into StudioConfig
  const handleImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const probe = new Image();
        probe.onload = () => {
          onChangeConfig((prev) => ({
            ...prev,
            imageSrc: dataUrl,
            imageMeta: {
              name: file.name,
              sizeBytes: file.size,
              width: probe.naturalWidth,
              height: probe.naturalHeight,
            },
            image: { ...DEFAULT_IMAGE_SETTINGS },
          }));
        };
        probe.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    [onChangeConfig]
  );

  // Apply one of the built-in procedural artworks
  const applyStarterPreset = useCallback(
    (artId: string) => {
      const art = GALLERY_ARTWORKS.find((a) => a.id === artId);
      if (!art) return;
      const fullUrl = getProceduralArtworkDataUrl(art.id, 720);
      onChangeConfig((prev) => ({
        ...prev,
        imageSrc: fullUrl,
        imageMeta: {
          name: `${art.id}.png`,
          sizeBytes: Math.round((fullUrl.length * 3) / 4),
          width: 720,
          height: 720,
          presetId: art.id,
        },
        image: { ...DEFAULT_IMAGE_SETTINGS, ...(art.imageOverrides ?? {}) },
      }));
    },
    [onChangeConfig]
  );

  // Paint or erase Subject Mask cells directly on the preview canvas
  const applyBrushAtEvent = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!config.subject.enabled) return;
      const canvas = previewCanvasRef.current;
      const layout = layoutRef.current;
      if (!canvas || !layout) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = layout.canvasWidth / rect.width;
      const scaleY = layout.canvasHeight / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;

      const col = (cx - layout.qrX) / layout.moduleSize;
      const row = (cy - layout.qrY) / layout.moduleSize;
      const radius = config.subject.brushSize;
      const painting = config.subject.tool === 'brush';

      onChangeConfig((prev) => {
        const nextMask = { ...prev.subject.maskedCells };
        let changed = false;
        const minR = Math.max(0, Math.floor(row - radius));
        const maxR = Math.min(matrix.size - 1, Math.ceil(row + radius));
        const minC = Math.max(0, Math.floor(col - radius));
        const maxC = Math.min(matrix.size - 1, Math.ceil(col + radius));

        for (let r = minR; r <= maxR; r++) {
          for (let c = minC; c <= maxC; c++) {
            if (matrix.roles[r * matrix.size + c] !== 'data') continue;
            if (Math.hypot(r + 0.5 - row, c + 0.5 - col) <= radius) {
              const key = `${r},${c}`;
              if (painting && !nextMask[key]) {
                nextMask[key] = true;
                changed = true;
              } else if (!painting && nextMask[key]) {
                delete nextMask[key];
                changed = true;
              }
            }
          }
        }

        if (!changed) return prev;
        return {
          ...prev,
          subject: { ...prev.subject, maskedCells: nextMask },
        };
      });
    },
    [config.subject.brushSize, config.subject.enabled, config.subject.tool, matrix, onChangeConfig]
  );

  // Auto-focus circular mask right over the center of the artwork
  const handleAutoCenterSubject = () => {
    const cells: Record<string, boolean> = {};
    const center = (matrix.size - 1) / 2;
    const radius = matrix.size * 0.22;
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (matrix.roles[r * matrix.size + c] === 'data' && Math.hypot(r - center, c - center) <= radius) {
          cells[`${r},${c}`] = true;
        }
      }
    }
    onChangeConfig((prev) => ({
      ...prev,
      subject: { ...prev.subject, enabled: true, maskedCells: cells },
    }));
  };

  // Auto-Optimize Scannability button handler
  const handleAutoOptimize = () => {
    const { optimizedConfig, report } = autoOptimizeScannability(
      matrix,
      config,
      payloadText,
      loadedImage
    );
    onChangeConfig(optimizedConfig);
    setVerification(report);
    showToast(
      report.score === 3
        ? 'Optimized to pass 3/3 scan stress tests'
        : `Improved scannability (${report.score}/3 tests)`
    );
  };

  // High-resolution PNG / WebP / Vector SVG export
  const handleDownload = async () => {
    setDownloadState('working');
    const targetPx = BASE_EXPORT_PX * config.exportScale;
    const stamp = new Date().toISOString().slice(0, 10);
    const filenameBase = `visual-qr-${config.style.frameStyle}-${config.exportScale}x-${stamp}`;

    await new Promise((r) => window.setTimeout(r, 40));

    try {
      if (exportFormat === 'svg') {
        const svgMarkup = buildVisualQRSVG(matrix, config, loadedImage);
        const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filenameBase}.svg`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const outCanvas = document.createElement('canvas');
        renderVisualQRToCanvas(outCanvas, matrix, config, {
          width: targetPx,
          imageElement: loadedImage,
          showSubjectOverlay: false,
          artworkOnly: false,
        });
        const mime = exportFormat === 'webp' ? 'image/webp' : 'image/png';
        const dataUrl = outCanvas.toDataURL(mime, 0.96);
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `${filenameBase}.${exportFormat}`;
        a.click();
      }
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 1900);
    } catch {
      setDownloadState('idle');
    }
  };

  // Copy crisp 2x PNG directly to clipboard
  const handleCopyImage = async () => {
    const outCanvas = document.createElement('canvas');
    renderVisualQRToCanvas(outCanvas, matrix, config, {
      width: BASE_EXPORT_PX * 2,
      imageElement: loadedImage,
      showSubjectOverlay: false,
    });
    outCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedState(true);
        window.setTimeout(() => setCopiedState(false), 1800);
      } catch {
        showToast('Clipboard image copy unavailable in this browser');
      }
    }, 'image/png');
  };

  // Save current studio state as a local snapshot
  const handleSaveSnapshot = () => {
    const thumbCanvas = document.createElement('canvas');
    renderVisualQRToCanvas(thumbCanvas, matrix, config, {
      width: 240,
      imageElement: loadedImage,
      showSubjectOverlay: false,
    });
    const newSnap: SavedSnapshot = {
      id: `${Date.now()}`,
      createdAt: new Date().toISOString(),
      label: config.imageMeta?.name?.replace(/\.[^.]+$/, '') || config.urlText.slice(0, 22) || 'Untitled QR',
      thumbnailDataUrl: thumbCanvas.toDataURL('image/png'),
      config,
    };
    persistSnapshots([newSnap, ...snapshots]);
    showToast('Snapshot saved to History');
  };

  // Export & import studio preset JSON
  const handleExportPresetJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'visual-qr-preset.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Preset JSON exported');
  };

  const handleImportPresetJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StudioConfig;
        if (parsed && parsed.style && parsed.image) {
          onChangeConfig(parsed);
          showToast('Preset JSON loaded');
        }
      } catch {
        showToast('Invalid preset JSON file');
      }
    };
    reader.readAsText(file);
  };

  /*
   * Copies a shareable GitHub Pages URL containing the encoded Studio style/content preset.
   * Author: Nipuna Lakruwan | Date: 2026-11-28
   */
  const handleCopyShareLink = async () => {
    const token = encodeShareablePreset(config);
    const shareUrl = `${window.location.origin}${window.location.pathname}#preset=${token}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      window.history.replaceState(null, '', `#preset=${token}`);
      showToast('Shareable preset link copied');
    } catch {
      window.location.hash = `preset=${token}`;
      showToast('URL hash updated with shareable preset');
    }
  };

  const exportPixels = BASE_EXPORT_PX * config.exportScale;
  const exportHeightPixels =
    config.style.frameStyle === 'polaroid' ? Math.round(exportPixels * 1.16) : exportPixels;

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="studio-backdrop flex min-h-screen w-full flex-col lg:h-screen lg:overflow-hidden">
      {/* Top Studio Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onBackToGallery}
          className="group flex items-center gap-2 rounded-full px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#22212b] transition-colors hover:bg-white/70"
        >
          <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
          Visual QR Studio
        </button>

        {/* Center Real-Time Verification Status Bar */}
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVerifyPopover((v) => !v)}
            className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono-tech text-[11px] font-medium shadow-xs backdrop-blur-md transition-all ${
              verification.status === 'verified'
                ? 'border-emerald-200 bg-emerald-50/90 text-emerald-800 hover:bg-emerald-100/80'
                : verification.status === 'borderline'
                ? 'border-amber-200 bg-amber-50/90 text-amber-800 hover:bg-amber-100/80'
                : verification.status === 'failed'
                ? 'border-rose-200 bg-rose-50/90 text-rose-800 hover:bg-rose-100/80'
                : 'border-black/10 bg-white/80 text-[#555264]'
            }`}
          >
            {verification.status === 'verified' ? (
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5" />
            )}
            <span>
              {verification.status === 'verified'
                ? `Verified Scannable (${verification.score}/${verification.totalTests})`
                : verification.status === 'borderline'
                ? `Borderline Scan (${verification.score}/${verification.totalTests})`
                : verification.status === 'failed'
                ? 'Low Contrast Warning (0/3)'
                : 'Verifying...'}
            </span>
          </button>

          {verification.status !== 'verified' && verification.status !== 'pending' && (
            <button
              type="button"
              onClick={handleAutoOptimize}
              className="flex items-center gap-1.5 rounded-full bg-[#141418] px-3 py-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-white shadow-xs transition-all hover:bg-[#2c2c36]"
            >
              <Wand2 className="h-3 w-3" />
              Auto-Fix
            </button>
          )}

          {/* Detailed 3-Tier Scan Stress Popover */}
          {showVerifyPopover && (
            <div className="absolute left-1/2 top-11 z-50 w-72 -translate-x-1/2 rounded-2xl border border-black/10 bg-white/95 p-4 shadow-xl backdrop-blur-md">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#5f5c6e]">
                  Live jsQR Stress Diagnostics
                </span>
                <span className="font-mono-tech text-[10px] text-[#848094]">
                  {verification.durationMs}ms
                </span>
              </div>
              <div className="space-y-2">
                {verification.tests.map((test) => (
                  <div
                    key={test.label}
                    className="flex items-center justify-between rounded-xl bg-[#f5f3f9] px-3 py-2 text-xs"
                  >
                    <span className="text-[#23222c]">{test.label}</span>
                    <span
                      className={`font-mono-tech text-[10px] font-semibold uppercase ${
                        test.passed ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {test.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 truncate rounded-lg bg-[#faf9fc] px-2.5 py-1.5 font-mono-tech text-[10px] text-[#666375]">
                Target: {payloadText}
              </div>
            </div>
          )}
        </div>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBatchOpen(true)}
            title="Batch CSV Generator"
            className="flex h-8 items-center gap-1.5 rounded-full bg-white/75 px-3 font-mono-tech text-[10px] font-medium uppercase tracking-wider text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-white"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Batch CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            title="Live Webcam & Image QR Scanner"
            className="flex h-8 items-center gap-1.5 rounded-full bg-white/75 px-3 font-mono-tech text-[10px] font-medium uppercase tracking-wider text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-white"
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Live Scan</span>
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            title="Copy Shareable Preset Link"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/75 text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-white"
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportPresetJson}
            title="Export Preset JSON"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/75 text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-white"
          >
            <FileJson className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            title="Import Preset JSON"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/75 text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-white"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportPresetJson(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="flex h-8 items-center gap-1.5 rounded-full bg-white/75 px-3 font-mono-tech text-[10px] font-medium uppercase tracking-wider text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-white"
          >
            <Clock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">History</span>
            {snapshots.length > 0 && (
              <span className="rounded-full bg-[#141418] px-1.5 py-0.5 text-[9px] text-white">
                {snapshots.length}
              </span>
            )}
          </button>
          <span className="ml-1 hidden font-mono-tech text-[10px] tracking-[0.18em] text-[#78748a] xl:inline">
            &copy;2026
          </span>
        </div>
      </header>

      {/*
       * Modified by Nipuna Lakruwan on 2026-11-27
       * Previously: className="flex flex-1 flex-col gap-3 px-4 pb-4 lg:min-h-0 lg:flex-row lg:px-6 lg:pb-6"
       * Changed to flex-col-reverse on small/tablet viewports so the live QR preview stays above
       * the inspector controls instead of below the fold, while keeping side-by-side layout on lg+.
       */}
      <div className="flex flex-1 flex-col-reverse gap-3 px-4 pb-4 lg:min-h-0 lg:flex-row lg:px-6 lg:pb-6">
        {/* LEFT INSPECTOR SIDEBAR */}
        <aside className="thin-scrollbar flex w-full shrink-0 flex-col rounded-3xl border border-white/80 bg-white/92 shadow-[0_10px_40px_rgba(20,20,35,0.06)] backdrop-blur-xl lg:w-[348px] lg:overflow-y-auto">
          {/* 01 CONTENT */}
          <section className="border-b border-black/6 px-4 py-3.5">
            <button
              type="button"
              onClick={() => toggleSection('content')}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4e4b5e]">
                01 Content
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#7c788d] transition-transform ${
                  openSections.content ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.content && (
              <div className="mt-3.5 space-y-3">
                {/* Multi-format payload selector */}
                <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#f1eff7] p-1">
                  {(
                    [
                      ['url', 'Link'],
                      ['wifi', 'Wi-Fi'],
                      ['vcard', 'vCard'],
                      ['email', 'Email'],
                      ['text', 'Text'],
                    ] as Array<[PayloadMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeConfig((prev) => ({ ...prev, payloadMode: mode }))}
                      className={`rounded-lg py-1.5 font-mono-tech text-[10px] font-medium transition-all ${
                        config.payloadMode === mode
                          ? 'bg-white text-[#141418] shadow-2xs'
                          : 'text-[#6c687c] hover:text-[#141418]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Live Matrix Size + Density Warning */}
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#22212b]">
                    {config.payloadMode === 'url'
                      ? 'Link'
                      : config.payloadMode === 'wifi'
                      ? 'Wi-Fi Credentials'
                      : config.payloadMode === 'vcard'
                      ? 'Contact Card'
                      : config.payloadMode === 'email'
                      ? 'Email Action'
                      : 'Plain Text'}
                  </span>
                  <span
                    className={`font-mono-tech text-[10px] ${
                      matrix.densityStatus === 'dense'
                        ? 'font-semibold text-amber-600'
                        : 'text-[#7b778c]'
                    }`}
                  >
                    {matrix.size}&times;{matrix.size}
                    {matrix.densityStatus === 'dense' ? ' - shorten the link' : ''}
                  </span>
                </div>

                {/* Payload Inputs */}
                {config.payloadMode === 'url' && (
                  <input
                    type="url"
                    value={config.urlText}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({ ...prev, urlText: e.target.value }))
                    }
                    placeholder="https://example.com"
                    className="w-full rounded-xl border border-black/8 bg-[#f4f2f8] px-3 py-2.5 font-mono-tech text-xs text-[#141418] outline-none transition-all focus:border-[#141418]/35 focus:bg-white"
                  />
                )}

                {config.payloadMode === 'text' && (
                  <textarea
                    rows={2}
                    value={config.rawText}
                    onChange={(e) =>
                      onChangeConfig((prev) => ({ ...prev, rawText: e.target.value }))
                    }
                    placeholder="Enter text..."
                    className="w-full resize-none rounded-xl border border-black/8 bg-[#f4f2f8] px-3 py-2 font-mono-tech text-xs text-[#141418] outline-none focus:border-[#141418]/35 focus:bg-white"
                  />
                )}

                {config.payloadMode === 'wifi' && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={config.wifi.ssid}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          wifi: { ...prev.wifi, ssid: e.target.value },
                        }))
                      }
                      placeholder="Network Name (SSID)"
                      className="w-full rounded-xl border border-black/8 bg-[#f4f2f8] px-3 py-2 text-xs outline-none focus:bg-white"
                    />
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={config.wifi.password}
                        onChange={(e) =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            wifi: { ...prev.wifi, password: e.target.value },
                          }))
                        }
                        placeholder="Password"
                        className="flex-1 rounded-xl border border-black/8 bg-[#f4f2f8] px-3 py-2 text-xs outline-none focus:bg-white"
                      />
                      <select
                        value={config.wifi.encryption}
                        onChange={(e) =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            wifi: {
                              ...prev.wifi,
                              encryption: e.target.value as 'WPA' | 'WEP' | 'nopass',
                            },
                          }))
                        }
                        className="rounded-xl border border-black/8 bg-[#f4f2f8] px-2.5 py-2 font-mono-tech text-[11px]"
                      >
                        <option value="WPA">WPA/2</option>
                        <option value="WEP">WEP</option>
                        <option value="nopass">Open</option>
                      </select>
                    </div>
                  </div>
                )}

                {config.payloadMode === 'vcard' && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={config.vcard.firstName}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          vcard: { ...prev.vcard, firstName: e.target.value },
                        }))
                      }
                      placeholder="First name"
                      className="rounded-xl border border-black/8 bg-[#f4f2f8] px-2.5 py-2 text-xs outline-none focus:bg-white"
                    />
                    <input
                      type="text"
                      value={config.vcard.lastName}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          vcard: { ...prev.vcard, lastName: e.target.value },
                        }))
                      }
                      placeholder="Last name"
                      className="rounded-xl border border-black/8 bg-[#f4f2f8] px-2.5 py-2 text-xs outline-none focus:bg-white"
                    />
                    <input
                      type="tel"
                      value={config.vcard.phone}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          vcard: { ...prev.vcard, phone: e.target.value },
                        }))
                      }
                      placeholder="Phone"
                      className="rounded-xl border border-black/8 bg-[#f4f2f8] px-2.5 py-2 text-xs outline-none focus:bg-white"
                    />
                    <input
                      type="email"
                      value={config.vcard.email}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          vcard: { ...prev.vcard, email: e.target.value },
                        }))
                      }
                      placeholder="Email"
                      className="rounded-xl border border-black/8 bg-[#f4f2f8] px-2.5 py-2 text-xs outline-none focus:bg-white"
                    />
                  </div>
                )}

                {config.payloadMode === 'email' && (
                  <div className="space-y-2">
                    <input
                      type="email"
                      value={config.email.to}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          email: { ...prev.email, to: e.target.value },
                        }))
                      }
                      placeholder="recipient@example.com"
                      className="w-full rounded-xl border border-black/8 bg-[#f4f2f8] px-3 py-2 text-xs outline-none focus:bg-white"
                    />
                    <input
                      type="text"
                      value={config.email.subject}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          email: { ...prev.email, subject: e.target.value },
                        }))
                      }
                      placeholder="Subject line"
                      className="w-full rounded-xl border border-black/8 bg-[#f4f2f8] px-3 py-2 text-xs outline-none focus:bg-white"
                    />
                  </div>
                )}

                {/* Error Correction & Mask Pattern Row */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex-1">
                    <div className="mb-1 font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                      Error Correction
                    </div>
                    <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#f1eff7] p-0.5">
                      {(['L', 'M', 'Q', 'H'] as ErrorCorrectionLevel[]).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({ ...prev, errorCorrection: lvl }))
                          }
                          className={`rounded-md py-1 font-mono-tech text-[10px] font-semibold transition-all ${
                            config.errorCorrection === lvl
                              ? 'bg-[#141418] text-white'
                              : 'text-[#6c687c] hover:text-[#141418]'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="w-24">
                    <div className="mb-1 font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                      QR Mask
                    </div>
                    <select
                      value={config.maskPattern}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeConfig((prev) => ({
                          ...prev,
                          maskPattern: val === 'auto' ? 'auto' : Number(val),
                        }));
                      }}
                      className="w-full rounded-lg border border-black/8 bg-[#f1eff7] px-2 py-1.5 font-mono-tech text-[10px] font-medium text-[#141418]"
                    >
                      <option value="auto">Auto</option>
                      {[0, 1, 2, 3, 4, 5, 6, 7].map((m) => (
                        <option key={m} value={m}>
                          Mask {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 02 IMAGE */}
          <section className="border-b border-black/6 px-4 py-3.5">
            <button
              type="button"
              onClick={() => toggleSection('image')}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4e4b5e]">
                02 Image
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#7c788d] transition-transform ${
                  openSections.image ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.image && (
              <div className="mt-3.5 space-y-2.5">
                {/* Upload Dropzone or Active Image Info Card */}
                {!config.imageSrc ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#c7c2d6] bg-[#f6f4fa] px-4 py-5 text-center transition-colors hover:border-[#141418]/40 hover:bg-[#efecf6]"
                  >
                    <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-2xs">
                      <ImagePlus className="h-4 w-4 text-[#343240]" />
                    </div>
                    <span className="text-xs font-semibold text-[#18181f]">
                      Drag an image here
                    </span>
                    <span className="mt-0.5 text-[11px] text-[#757186]">
                      or click to browse - PNG, JPG, WebP, SVG
                    </span>
                  </button>
                ) : (
                  <div className="flex items-center gap-3 rounded-2xl border border-black/6 bg-[#f5f3f9] p-2.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Replace image"
                      className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-white shadow-2xs ring-1 ring-black/6"
                    >
                      <img
                        src={config.imageSrc}
                        alt="Uploaded artwork"
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-[#191922]">
                        {config.imageMeta?.name || 'artwork.png'}
                      </div>
                      <div className="font-mono-tech text-[10px] text-[#736f85]">
                        {config.imageMeta
                          ? `${formatByteSize(config.imageMeta.sizeBytes)} · ${config.imageMeta.width}×${config.imageMeta.height}`
                          : 'Ready'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          imageSrc: null,
                          imageMeta: null,
                        }))
                      }
                      title="Remove image"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6a667a] transition-colors hover:bg-black/8 hover:text-[#141418]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageFile(f);
                    e.target.value = '';
                  }}
                />

                {/* Quick 1-click Starter Art Strip */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                      Starter Art Presets
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="font-mono-tech text-[9px] font-semibold uppercase text-[#4338ca] hover:underline"
                    >
                      Upload Own
                    </button>
                  </div>
                  <div className="thin-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                    {starterPresets.map(({ art, thumb }) => {
                      const active = config.imageMeta?.presetId === art.id;
                      return (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => applyStarterPreset(art.id)}
                          title={art.title}
                          className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-xl transition-all ${
                            active
                              ? 'ring-2 ring-[#141418] ring-offset-1'
                              : 'opacity-85 ring-1 ring-black/10 hover:opacity-100'
                          }`}
                        >
                          <img src={thumb} alt={art.title} className="h-full w-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tactile Image Transform & Grading Sliders */}
                <div className="space-y-1.5 pt-1">
                  <TactileSlider
                    label="Zoom"
                    value={config.image.zoom}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.zoom}
                    min={0.5}
                    max={3.0}
                    step={0.01}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    onChange={(zoom) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, zoom } }))
                    }
                  />
                  <TactileSlider
                    label="Position X"
                    value={config.image.positionX}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.positionX}
                    min={-100}
                    max={100}
                    step={1}
                    formatValue={(v) => `${Math.round(v)}%`}
                    onChange={(positionX) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, positionX } }))
                    }
                  />
                  <TactileSlider
                    label="Position Y"
                    value={config.image.positionY}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.positionY}
                    min={-100}
                    max={100}
                    step={1}
                    formatValue={(v) => `${Math.round(v)}%`}
                    onChange={(positionY) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, positionY } }))
                    }
                  />
                  <TactileSlider
                    label="Rotation"
                    value={config.image.rotation}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.rotation}
                    min={-180}
                    max={180}
                    step={1}
                    formatValue={(v) => `${Math.round(v)}°`}
                    onChange={(rotation) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, rotation } }))
                    }
                  />
                  <TactileSlider
                    label="Brightness"
                    value={config.image.brightness}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.brightness}
                    min={0.25}
                    max={2.0}
                    step={0.01}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    onChange={(brightness) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, brightness } }))
                    }
                  />
                  <TactileSlider
                    label="Contrast"
                    value={config.image.contrast}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.contrast}
                    min={0.25}
                    max={2.0}
                    step={0.01}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    onChange={(contrast) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, contrast } }))
                    }
                  />
                  <TactileSlider
                    label="Saturation"
                    value={config.image.saturation}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.saturation}
                    min={0}
                    max={2.0}
                    step={0.01}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    onChange={(saturation) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, saturation } }))
                    }
                  />
                  <TactileSlider
                    label="Opacity"
                    value={config.image.opacity}
                    defaultValue={DEFAULT_IMAGE_SETTINGS.opacity}
                    min={0}
                    max={100}
                    step={1}
                    formatValue={(v) => `${Math.round(v)}%`}
                    onChange={(opacity) =>
                      onChangeConfig((prev) => ({ ...prev, image: { ...prev.image, opacity } }))
                    }
                  />
                </div>

                {/* Color Filter Presets */}
                <div className="pt-1">
                  <div className="mb-1.5 font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                    Color Grade
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      ['original', 'noir', 'duotone', 'vintage', 'cyber', 'warm'] as ColorFilterPreset[]
                    ).map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            image: { ...prev.image, filter },
                          }))
                        }
                        className={`rounded-lg py-1.5 font-mono-tech text-[10px] capitalize transition-all ${
                          config.image.filter === filter
                            ? 'bg-[#141418] text-white'
                            : 'bg-[#f1eff7] text-[#5e5b6e] hover:bg-[#e7e3f1]'
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 03 SUBJECT (Interactive Brush Mask + Reed-Solomon ECC Safety Meter) */}
          <section className="border-b border-black/6 px-4 py-3.5">
            <button
              type="button"
              onClick={() => toggleSection('subject')}
              className="flex w-full items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4e4b5e]">
                  03 Subject
                </span>
                {config.subject.enabled && (
                  <span className="rounded-full bg-violet-100 px-2 py-0.5 font-mono-tech text-[9px] font-semibold text-violet-700">
                    Active
                  </span>
                )}
              </div>
              <ChevronDown
                className={`h-4 w-4 text-[#7c788d] transition-transform ${
                  openSections.subject ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.subject && (
              <div className="mt-3 space-y-3">
                <p className="text-[11px] leading-relaxed text-[#6b677c]">
                  Mark the part of your image that matters most (like a face or logo). Paint directly
                  on the preview canvas while staying inside the Reed-Solomon error-correction budget.
                </p>

                <div className="flex items-center justify-between rounded-xl bg-[#f4f2f8] px-3 py-2">
                  <span className="text-xs font-medium text-[#1b1b22]">Enable Subject Brush</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.subject.enabled}
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        subject: { ...prev.subject, enabled: !prev.subject.enabled },
                      }))
                    }
                    className={`relative h-5 w-9 rounded-full transition-colors ${
                      config.subject.enabled ? 'bg-[#141418]' : 'bg-[#cfc9dc]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                        config.subject.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Protection Mode */}
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#f1eff7] p-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        subject: { ...prev.subject, mode: 'subtle' },
                      }))
                    }
                    className={`rounded-lg py-1.5 text-[11px] font-medium transition-all ${
                      config.subject.mode === 'subtle'
                        ? 'bg-white text-[#141418] shadow-2xs'
                        : 'text-[#6c687c]'
                    }`}
                  >
                    Subtle Dots
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        subject: { ...prev.subject, mode: 'clear' },
                      }))
                    }
                    className={`rounded-lg py-1.5 text-[11px] font-medium transition-all ${
                      config.subject.mode === 'clear'
                        ? 'bg-white text-[#141418] shadow-2xs'
                        : 'text-[#6c687c]'
                    }`}
                  >
                    Clear (ECC Safe)
                  </button>
                </div>

                {/* Brush / Eraser + Quick Focus Actions */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        subject: { ...prev.subject, enabled: true, tool: 'brush' },
                      }))
                    }
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition-all ${
                      config.subject.tool === 'brush'
                        ? 'bg-[#141418] text-white'
                        : 'bg-[#f1eff7] text-[#555264]'
                    }`}
                  >
                    <Brush className="h-3.5 w-3.5" />
                    Brush
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        subject: { ...prev.subject, enabled: true, tool: 'eraser' },
                      }))
                    }
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium transition-all ${
                      config.subject.tool === 'eraser'
                        ? 'bg-[#141418] text-white'
                        : 'bg-[#f1eff7] text-[#555264]'
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Eraser
                  </button>
                </div>

                <TactileSlider
                  label="Brush Radius"
                  value={config.subject.brushSize}
                  defaultValue={2.5}
                  min={1}
                  max={6}
                  step={0.5}
                  formatValue={(v) => `${v.toFixed(1)} mod`}
                  onChange={(brushSize) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      subject: { ...prev.subject, brushSize },
                    }))
                  }
                />

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleAutoCenterSubject}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#f1eff7] py-2 font-mono-tech text-[10px] font-medium text-[#2c2a35] transition-colors hover:bg-[#e6e2f0]"
                  >
                    <Focus className="h-3.5 w-3.5" />
                    Auto-Center
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        subject: { ...prev.subject, maskedCells: {} },
                      }))
                    }
                    className="flex items-center justify-center gap-1 rounded-xl bg-[#f1eff7] px-3 py-2 font-mono-tech text-[10px] font-medium text-[#6c687c] transition-colors hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                </div>

                {/* Reed-Solomon ECC Safety Budget Meter */}
                <div className="rounded-xl border border-black/6 bg-[#faf9fd] p-2.5">
                  <div className="mb-1.5 flex items-center justify-between font-mono-tech text-[10px]">
                    <span className="text-[#5e5b6e]">ECC Safety Budget ({config.errorCorrection})</span>
                    <span
                      className={`font-semibold ${
                        subjectStats.isOverBudget ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {(subjectStats.usedRatio * 100).toFixed(1)}% /{' '}
                      {(subjectStats.maxSafeRatio * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6e3ef]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        subjectStats.isOverBudget
                          ? 'bg-rose-500'
                          : subjectStats.usedRatio > subjectStats.maxSafeRatio * 0.75
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          (subjectStats.usedRatio / Math.max(0.01, subjectStats.maxSafeRatio)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  {subjectStats.isOverBudget && config.subject.mode === 'clear' && (
                    <p className="mt-1.5 text-[10px] text-rose-600">
                      Over safe Clear limit. Switch to Subtle Dots or erase outer mask strokes.
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 04 STYLE & MODULES */}
          <section className="px-4 py-3.5">
            <button
              type="button"
              onClick={() => toggleSection('style')}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4e4b5e]">
                04 Style &amp; Modules
              </span>
              <ChevronDown
                className={`h-4 w-4 text-[#7c788d] transition-transform ${
                  openSections.style ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.style && (
              <div className="mt-3.5 space-y-3">
                {/* Blend Engine */}
                <div>
                  <div className="mb-1.5 font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                    Blending Algorithm
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        ['adaptive', 'Adaptive'],
                        ['halftone', 'Halftone 3x3'],
                        ['tinted', 'Color Tinted'],
                        ['dither', 'Dithered'],
                      ] as Array<[BlendMode, string]>
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            style: { ...prev.style, blendMode: mode },
                          }))
                        }
                        className={`rounded-lg py-1.5 font-mono-tech text-[10px] font-medium transition-all ${
                          config.style.blendMode === mode
                            ? 'bg-[#141418] text-white'
                            : 'bg-[#f1eff7] text-[#5e5b6e] hover:bg-[#e6e2f0]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dot Shape */}
                <div>
                  <div className="mb-1.5 font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                    Dot Geometry
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(['square', 'circle', 'rounded', 'diamond'] as DotShape[]).map((shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            style: { ...prev.style, dotShape: shape },
                          }))
                        }
                        className={`rounded-lg py-1.5 font-mono-tech text-[10px] capitalize transition-all ${
                          config.style.dotShape === shape
                            ? 'bg-[#141418] text-white'
                            : 'bg-[#f1eff7] text-[#5e5b6e]'
                        }`}
                      >
                        {shape}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Finder Style */}
                <div>
                  <div className="mb-1.5 font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                    Finder Corners
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['classic', 'Classic'],
                        ['rounded', 'Rounded'],
                        ['extra-round', 'Pill'],
                        ['dots', 'Dot Matrix'],
                        ['minimal', 'Minimal'],
                      ] as Array<[FinderStyle, string]>
                    ).map(([fs, label]) => (
                      <button
                        key={fs}
                        type="button"
                        onClick={() =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            style: { ...prev.style, finderStyle: fs },
                          }))
                        }
                        className={`rounded-lg py-1.5 font-mono-tech text-[10px] transition-all ${
                          config.style.finderStyle === fs
                            ? 'bg-[#141418] text-white'
                            : 'bg-[#f1eff7] text-[#5e5b6e]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dot Scale, Contrast Boost, Quiet Zone Sliders */}
                <div className="space-y-1.5">
                  <TactileSlider
                    label="Dot Scale"
                    value={config.style.dotScale}
                    defaultValue={DEFAULT_STYLE_SETTINGS.dotScale}
                    min={0.24}
                    max={0.68}
                    step={0.01}
                    formatValue={(v) => `${Math.round(v * 100)}%`}
                    onChange={(dotScale) =>
                      onChangeConfig((prev) => ({ ...prev, style: { ...prev.style, dotScale } }))
                    }
                  />
                  <TactileSlider
                    label="Contrast Boost"
                    value={config.style.contrastBoost}
                    defaultValue={DEFAULT_STYLE_SETTINGS.contrastBoost}
                    min={0}
                    max={100}
                    step={1}
                    formatValue={(v) => `${Math.round(v)}%`}
                    onChange={(contrastBoost) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        style: { ...prev.style, contrastBoost },
                      }))
                    }
                  />
                  <TactileSlider
                    label="Quiet Zone"
                    value={config.style.quietZoneModules}
                    defaultValue={DEFAULT_STYLE_SETTINGS.quietZoneModules}
                    min={2}
                    max={5}
                    step={0.5}
                    formatValue={(v) => `${v.toFixed(1)} mod`}
                    onChange={(quietZoneModules) =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        style: { ...prev.style, quietZoneModules },
                      }))
                    }
                  />
                </div>

                {/* Timing Guides Toggle */}
                <div className="flex items-center justify-between rounded-xl bg-[#f4f2f8] px-3 py-2">
                  <span className="text-xs font-medium text-[#1b1b22]">Crisp Timing Guides</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.style.showTimingGuides}
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        style: { ...prev.style, showTimingGuides: !prev.style.showTimingGuides },
                      }))
                    }
                    className={`relative h-5 w-9 rounded-full transition-colors ${
                      config.style.showTimingGuides ? 'bg-[#141418]' : 'bg-[#cfc9dc]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                        config.style.showTimingGuides ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Color Pickers */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['darkColor', 'Dark Ink'],
                      ['lightColor', 'Light Ink'],
                      ['cardColor', 'Frame'],
                    ] as const
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex cursor-pointer flex-col items-center gap-1.5 rounded-xl bg-[#f4f2f8] p-2 text-center"
                    >
                      <input
                        type="color"
                        value={config.style[field]}
                        onChange={(e) =>
                          onChangeConfig((prev) => ({
                            ...prev,
                            style: { ...prev.style, [field]: e.target.value },
                          }))
                        }
                        className="h-6 w-10 cursor-pointer rounded-md border-0 bg-transparent"
                      />
                      <span className="font-mono-tech text-[9px] uppercase text-[#666276]">
                        {label}
                      </span>
                    </label>
                  ))}
                </div>

                {/* Polaroid Caption */}
                {config.style.frameStyle === 'polaroid' && (
                  <div>
                    <div className="mb-1 font-mono-tech text-[9px] uppercase tracking-wider text-[#787489]">
                      Polaroid Caption
                    </div>
                    <input
                      type="text"
                      maxLength={32}
                      value={config.style.polaroidCaption}
                      onChange={(e) =>
                        onChangeConfig((prev) => ({
                          ...prev,
                          style: { ...prev.style, polaroidCaption: e.target.value },
                        }))
                      }
                      className="w-full rounded-xl border border-black/8 bg-[#f4f2f8] px-3 py-2 font-mono-tech text-xs outline-none focus:bg-white"
                    />
                  </div>
                )}
              </div>
            )}
          </section>
        </aside>

        {/* RIGHT PREVIEW STAGE + BOTTOM EXPORT BAR */}
        <main
          className={`relative flex flex-1 flex-col rounded-3xl border bg-[#f9f8fc]/90 shadow-[0_10px_40px_rgba(20,20,35,0.05)] backdrop-blur-xl transition-colors ${
            dragOver ? 'border-violet-500 bg-violet-50/70' : 'border-white/80'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleImageFile(file);
          }}
        >
          {/* Preview Sub-header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
            <div className="flex items-center gap-2.5">
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-[#747085]">
                Preview
              </span>
              {config.subject.enabled && (
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-mono-tech text-[10px] text-violet-800">
                  {config.subject.tool === 'brush' ? 'Brush Mode' : 'Eraser Mode'} - Paint on QR
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {config.imageSrc && (
                <button
                  type="button"
                  onPointerDown={() => setCompareOriginal(true)}
                  onPointerUp={() => setCompareOriginal(false)}
                  onPointerLeave={() => setCompareOriginal(false)}
                  className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-mono-tech text-[10px] font-medium text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-[#f1eff7]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Hold Original
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowReticle((v) => !v)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono-tech text-[10px] font-medium shadow-2xs ring-1 transition-colors ${
                  showReticle
                    ? 'bg-[#141418] text-white ring-[#141418]'
                    : 'bg-white text-[#3b3947] ring-black/6 hover:bg-[#f1eff7]'
                }`}
              >
                <ScanLine className="h-3.5 w-3.5" />
                Reticle
              </button>

              <button
                type="button"
                onClick={handleSaveSnapshot}
                className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-mono-tech text-[10px] font-medium text-[#3b3947] shadow-2xs ring-1 ring-black/6 transition-colors hover:bg-[#f1eff7]"
              >
                <Camera className="h-3.5 w-3.5" />
                Snapshot
              </button>
            </div>
          </div>

          {/* Center Interactive Canvas Area */}
          <div className="relative flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
            <div className="relative flex items-center justify-center">
              {/* Optional Animated Camera Reticle Overlay (inspired by video 00:04) */}
              {showReticle && (
                <>
                  <span className="pointer-events-none absolute -left-3 -top-3 h-7 w-7 rounded-tl-xl border-l-2 border-t-2 border-[#141418]" />
                  <span className="pointer-events-none absolute -right-3 -top-3 h-7 w-7 rounded-tr-xl border-r-2 border-t-2 border-[#141418]" />
                  <span className="pointer-events-none absolute -bottom-3 -left-3 h-7 w-7 rounded-bl-xl border-b-2 border-l-2 border-[#141418]" />
                  <span className="pointer-events-none absolute -bottom-3 -right-3 h-7 w-7 rounded-br-xl border-b-2 border-r-2 border-[#141418]" />
                </>
              )}

              <div
                className={`relative overflow-hidden transition-shadow duration-300 ${
                  config.style.frameStyle === 'stamp'
                    ? 'drop-shadow-[0_18px_36px_rgba(20,20,32,0.16)]'
                    : 'rounded-2xl shadow-[0_22px_55px_rgba(20,20,35,0.12)]'
                }`}
              >
                <canvas
                  ref={previewCanvasRef}
                  onPointerDown={(e) => {
                    if (!config.subject.enabled) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    paintingRef.current = true;
                    applyBrushAtEvent(e);
                  }}
                  onPointerMove={(e) => {
                    if (!config.subject.enabled) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoverBrushPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
                    if (paintingRef.current) {
                      applyBrushAtEvent(e);
                    }
                  }}
                  onPointerUp={() => {
                    paintingRef.current = false;
                  }}
                  onPointerLeave={() => {
                    paintingRef.current = false;
                    setHoverBrushPos(null);
                  }}
                  className={`block max-h-[54vh] w-auto max-w-[min(430px,82vw)] object-contain ${
                    config.subject.enabled ? 'cursor-crosshair touch-none' : ''
                  }`}
                />

                {/* Scanning beam when Reticle is enabled */}
                {showReticle && (
                  <div className="animate-scan-beam pointer-events-none absolute inset-x-3 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_rgba(16,185,129,0.9)]" />
                )}

                {/* Visual brush reticle circle when Subject Brush is enabled */}
                {config.subject.enabled && hoverBrushPos && (
                  <div
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-violet-600 bg-violet-500/15"
                    style={{
                      left: hoverBrushPos.x,
                      top: hoverBrushPos.y,
                      width: `${config.subject.brushSize * 20}px`,
                      height: `${config.subject.brushSize * 20}px`,
                    }}
                  />
                )}
              </div>
            </div>

            {/* Video-inspired "QR code found" toast pill when Reticle is toggled on */}
            {showReticle && (
              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-black/6 bg-white px-4 py-2.5 shadow-md">
                <div
                  className={`flex h-6 w-6 items-center justify-center rounded-md ${
                    verification.matchesTarget ? 'bg-[#141418] text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-[#141418]">
                    {verification.matchesTarget ? 'QR code found' : 'Scanning contrast...'}
                  </div>
                  <div className="max-w-[260px] truncate font-mono-tech text-[10px] text-[#6d697e]">
                    {verification.decodedPayload || payloadText}
                  </div>
                </div>
              </div>
            )}

            {/* Ephemeral feedback toast */}
            {snapshotToast && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-[#141418] px-4 py-1.5 font-mono-tech text-[11px] text-white shadow-lg">
                {snapshotToast}
              </div>
            )}
          </div>

          {/* BOTTOM EXPORT BAR (Matches studio2.png & studio3.png + Vector SVG / WebP) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/6 px-4 py-3 sm:px-5">
            {/* Frame Style Segmented Switcher */}
            <div className="flex items-center rounded-full bg-[#ece9f2] p-1">
              {(
                [
                  ['card', 'Card'],
                  ['stamp', 'Stamp'],
                  ['polaroid', 'Polaroid'],
                  ['raw', 'Raw'],
                ] as Array<[FrameStyle, string]>
              ).map(([frame, label]) => (
                <button
                  key={frame}
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      style: { ...prev.style, frameStyle: frame },
                    }))
                  }
                  className={`rounded-full px-3 py-1 font-mono-tech text-[10px] font-semibold uppercase tracking-wider transition-all ${
                    config.style.frameStyle === frame
                      ? 'bg-white text-[#141418] shadow-2xs'
                      : 'text-[#6c687c] hover:text-[#141418]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Resolution Multiplier Pills + Live Pixel Dimensions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center rounded-full bg-[#ece9f2] p-1">
                {EXPORT_SCALES.map(({ scale }) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => onChangeConfig((prev) => ({ ...prev, exportScale: scale }))}
                    className={`rounded-full px-2.5 py-1 font-mono-tech text-[10px] font-semibold transition-all ${
                      config.exportScale === scale
                        ? 'bg-white text-[#141418] shadow-2xs'
                        : 'text-[#6c687c] hover:text-[#141418]'
                    }`}
                  >
                    {scale}&times;
                  </button>
                ))}
              </div>

              <span className="font-mono-tech text-[11px] font-medium text-[#686478]">
                {exportFormat === 'svg'
                  ? 'VECTOR SVG'
                  : `${exportPixels.toLocaleString()} × ${exportHeightPixels.toLocaleString()} PX`}
              </span>
            </div>

            {/* Format Selector + Copy + Download CTA */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded-full bg-[#ece9f2] p-0.5">
                {(['png', 'svg', 'webp'] as ExportFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setExportFormat(fmt)}
                    className={`rounded-full px-2.5 py-1 font-mono-tech text-[10px] font-semibold uppercase transition-all ${
                      exportFormat === fmt
                        ? 'bg-white text-[#141418] shadow-2xs'
                        : 'text-[#6c687c] hover:text-[#141418]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCopyImage}
                title="Copy PNG to Clipboard"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ece9f2] text-[#282732] transition-colors hover:bg-[#dfdae9]"
              >
                {copiedState ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={handleDownload}
                disabled={downloadState === 'working'}
                className={`flex h-9 items-center gap-2 rounded-full px-5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.12em] text-white shadow-md transition-all active:scale-95 ${
                  downloadState === 'done'
                    ? 'bg-emerald-600 hover:bg-emerald-600'
                    : 'bg-[#141418] hover:bg-[#2a2a35]'
                }`}
              >
                {downloadState === 'done' ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Downloaded
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    Download {exportFormat.toUpperCase()}
                  </>
                )}
              </button>
            </div>
          </div>
        </main>
      </div>

      {/* Saved Snapshots Drawer */}
      <HistoryDrawer
        open={historyOpen}
        snapshots={snapshots}
        onClose={() => setHistoryOpen(false)}
        onRestore={(snap) => {
          onChangeConfig(snap.config);
          setHistoryOpen(false);
          showToast(`Restored "${snap.label}"`);
        }}
        onDelete={(id) => {
          persistSnapshots(snapshots.filter((s) => s.id !== id));
        }}
      />

      {/* Live Webcam & Image QR Scanner Lab Modal (Added 2026-11-28 by Nipuna Lakruwan) */}
      <LiveScannerModal
        open={scannerOpen}
        expectedPayload={payloadText}
        onClose={() => setScannerOpen(false)}
      />

      {/* Batch CSV Bulk Visual QR Generator Modal (Added 2026-11-28 by Nipuna Lakruwan) */}
      <BatchGeneratorModal
        open={batchOpen}
        config={config}
        imageElement={loadedImage}
        onClose={() => setBatchOpen(false)}
      />
    </div>
  );
};

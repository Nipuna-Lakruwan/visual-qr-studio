/*
 * File: src/components/BatchGeneratorModal.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Bulk CSV Visual QR Code generator modal. Applies the active Studio artwork,
 *              blending style, subject mask, and frame settings to every row in an uploaded or
 *              pasted CSV list, verifies each code via jsQR, and exports a client-side ZIP
 *              archive (PNG or Vector SVG + manifest.csv).
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderArchive,
  Layers,
  Play,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { ExportScale, StudioConfig } from '../types/qr';
import {
  type BatchGeneratedItem,
  exportBatchAsZip,
  generateBatchPreviews,
  parseBatchCsv,
  SAMPLE_BATCH_CSV,
  sanitizeFilename,
} from '../engine/batchExport';

interface BatchGeneratorModalProps {
  open: boolean;
  config: StudioConfig;
  imageElement: HTMLImageElement | null;
  onClose: () => void;
}

export const BatchGeneratorModal: React.FC<BatchGeneratorModalProps> = ({
  open,
  config,
  imageElement,
  onClose,
}) => {
  const [csvText, setCsvText] = useState(SAMPLE_BATCH_CSV);
  const [items, setItems] = useState<BatchGeneratedItem[]>([]);
  const [busyMode, setBusyMode] = useState<'idle' | 'previewing' | 'zipping'>('idle');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [zipFormat, setZipFormat] = useState<'png' | 'svg'>('png');
  const [zipScale, setZipScale] = useState<ExportScale>(2);
  const [zipSuccess, setZipSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsedRows = useMemo(() => parseBatchCsv(csvText), [csvText]);

  if (!open) return null;

  const handleUploadCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result));
    };
    reader.readAsText(file);
  };

  const handleGeneratePreviews = async () => {
    if (parsedRows.length === 0) return;
    setBusyMode('previewing');
    setProgress({ done: 0, total: parsedRows.length });
    const generated = await generateBatchPreviews(
      parsedRows,
      config,
      imageElement,
      (done, total) => setProgress({ done, total })
    );
    setItems(generated);
    setBusyMode('idle');
  };

  const handleDownloadZip = async () => {
    if (parsedRows.length === 0) return;
    setBusyMode('zipping');
    setZipSuccess(false);
    setProgress({ done: 0, total: parsedRows.length });

    try {
      const zipBlob = await exportBatchAsZip(
        parsedRows,
        config,
        imageElement,
        zipFormat,
        zipScale,
        (done, total) => setProgress({ done, total })
      );
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `visual-qr-batch-${parsedRows.length}-codes-${zipFormat}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setZipSuccess(true);
      window.setTimeout(() => setZipSuccess(false), 2200);
    } finally {
      setBusyMode('idle');
    }
  };

  const verifiedCount = items.filter((item) => item.verifiedScore >= 2).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141418]/45 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/75 bg-[#f7f5fb] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-black/8 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141418] text-white">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#141418]">
                Batch CSV Visual QR Generator
              </h2>
              <p className="font-mono-tech text-[10px] text-[#6d697e]">
                Applies your active Studio artwork, style, and {config.style.frameStyle.toUpperCase()} frame to every row
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close batch generator"
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/6"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Split Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 lg:grid-cols-12 lg:overflow-hidden">
          {/* Left: CSV Input Panel */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em] text-[#555264]">
                CSV Input ({parsedRows.length} rows detected)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCsvText(SAMPLE_BATCH_CSV)}
                  className="rounded-lg bg-[#ece9f2] px-2.5 py-1 font-mono-tech text-[10px] font-medium text-[#3b3947] hover:bg-[#e1dce9]"
                >
                  Sample
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 rounded-lg bg-[#ece9f2] px-2.5 py-1 font-mono-tech text-[10px] font-medium text-[#3b3947] hover:bg-[#e1dce9]"
                >
                  <Upload className="h-3 w-3" />
                  Upload CSV
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadCsv(f);
                  e.target.value = '';
                }}
              />
            </div>

            <textarea
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              spellCheck={false}
              rows={11}
              placeholder={`label,url\nPoster A,https://example.com/a\nPoster B,https://example.com/b`}
              className="thin-scrollbar flex-1 resize-none rounded-2xl border border-black/10 bg-white p-3.5 font-mono-tech text-[11px] leading-relaxed text-[#141418] outline-none focus:border-[#141418]/40"
            />

            <div className="rounded-xl bg-[#efecf6] px-3 py-2 font-mono-tech text-[10px] text-[#5f5b70]">
              Supports <code className="font-semibold">label,url</code> pairs or one URL/text per
              line. Polaroid frames automatically stamp each row label as the caption.
            </div>

            <button
              type="button"
              disabled={parsedRows.length === 0 || busyMode !== 'idle'}
              onClick={handleGeneratePreviews}
              className="flex items-center justify-center gap-2 rounded-full bg-[#141418] py-2.5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] text-white shadow-sm transition-all hover:bg-[#2a2a35] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {busyMode === 'previewing'
                ? `Rendering ${progress.done}/${progress.total}...`
                : `Render & Verify ${parsedRows.length} Previews`}
            </button>
          </div>

          {/* Right: Live Verified Preview Grid */}
          <div className="flex min-h-[280px] flex-col rounded-2xl border border-black/8 bg-white/85 p-4 lg:col-span-7 lg:min-h-0">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.16em] text-[#555264]">
                Batch Preview Sheet
              </span>
              {items.length > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  {verifiedCount}/{items.length} Verified Scannable
                </span>
              )}
            </div>

            <div className="thin-scrollbar flex-1 overflow-y-auto pr-1">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center text-xs text-[#6d697e]">
                  <Layers className="mb-3 h-8 w-8 opacity-35" />
                  <p className="font-semibold text-[#23222c]">Ready to render campaign sheet</p>
                  <p className="mt-1 max-w-sm leading-relaxed">
                    Click &ldquo;Render &amp; Verify Previews&rdquo; to inspect and scan-verify all{' '}
                    {parsedRows.length} codes, or jump straight to downloading the ZIP archive below.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {items.map((item, idx) => (
                    <div
                      key={item.row.id}
                      className="flex flex-col rounded-2xl border border-black/6 bg-[#faf9fd] p-2.5 transition-shadow hover:shadow-md"
                    >
                      <div className="relative aspect-square overflow-hidden rounded-xl bg-white p-1">
                        <img
                          src={item.previewDataUrl}
                          alt={item.row.label}
                          className="h-full w-full object-contain"
                        />
                        <span
                          className={`absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 font-mono-tech text-[9px] font-semibold ${
                            item.verifiedScore === 3
                              ? 'bg-emerald-600 text-white'
                              : item.verifiedScore >= 1
                              ? 'bg-amber-500 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {item.verifiedScore}/3
                        </span>
                      </div>
                      <div className="mt-2 truncate text-xs font-semibold text-[#18181f]">
                        {item.row.label}
                      </div>
                      <div className="truncate font-mono-tech text-[10px] text-[#757186]">
                        {item.row.payload}
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-mono-tech text-[9px] text-[#837f94]">
                          {item.matrixSize}&times;{item.matrixSize}
                        </span>
                        <a
                          href={item.previewDataUrl}
                          download={`${sanitizeFilename(item.row.label, idx)}.png`}
                          className="flex items-center gap-1 rounded-md bg-[#ece9f2] px-2 py-1 font-mono-tech text-[9px] font-semibold text-[#23222c] hover:bg-[#ded9e8]"
                        >
                          <Download className="h-2.5 w-2.5" />
                          PNG
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer ZIP Export Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/8 bg-white/80 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center rounded-full bg-[#ece9f2] p-0.5">
              {(['png', 'svg'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setZipFormat(fmt)}
                  className={`rounded-full px-3 py-1 font-mono-tech text-[10px] font-semibold uppercase transition-all ${
                    zipFormat === fmt ? 'bg-white text-[#141418] shadow-2xs' : 'text-[#6c687c]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            {zipFormat === 'png' && (
              <div className="flex items-center rounded-full bg-[#ece9f2] p-0.5">
                {([1, 2, 4] as ExportScale[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setZipScale(s)}
                    className={`rounded-full px-2.5 py-1 font-mono-tech text-[10px] font-semibold transition-all ${
                      zipScale === s ? 'bg-white text-[#141418] shadow-2xs' : 'text-[#6c687c]'
                    }`}
                  >
                    {s}&times;
                  </button>
                ))}
              </div>
            )}

            {busyMode !== 'idle' && progress.total > 0 && (
              <span className="font-mono-tech text-[10px] text-[#555264]">
                Processing {progress.done} of {progress.total}...
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={parsedRows.length === 0 || busyMode !== 'idle'}
            onClick={handleDownloadZip}
            className={`flex items-center gap-2 rounded-full px-5 py-2.5 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.12em] text-white shadow-md transition-all active:scale-95 disabled:opacity-50 ${
              zipSuccess ? 'bg-emerald-600' : 'bg-[#141418] hover:bg-[#2a2a35]'
            }`}
          >
            {zipSuccess ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                ZIP Exported
              </>
            ) : (
              <>
                <FolderArchive className="h-3.5 w-3.5" />
                {busyMode === 'zipping'
                  ? `Packing ZIP (${progress.done}/${progress.total})...`
                  : `Download ZIP (${parsedRows.length} ${zipFormat.toUpperCase()})`}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

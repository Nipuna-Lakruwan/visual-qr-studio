/*
 * File: src/components/LiveScannerModal.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Interactive Live Webcam and Image-Drop QR Scanner Test modal powered by jsQR.
 *              Supports real-time camera stream scanning with live quadrilateral corner tracking,
 *              camera toggle, uploaded/pasted image decoding with polarity fallback, and automatic
 *              match verification against the active Studio payload.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR, { type QRCode as JsQRResult } from 'jsqr';
import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  ExternalLink,
  ImageUp,
  RefreshCw,
  ScanLine,
  VideoOff,
  X,
} from 'lucide-react';

interface LiveScannerModalProps {
  open: boolean;
  expectedPayload?: string;
  onClose: () => void;
}

type ScannerTab = 'camera' | 'image';

export const LiveScannerModal: React.FC<LiveScannerModalProps> = ({
  open,
  expectedPayload,
  onClose,
}) => {
  const [tab, setTab] = useState<ScannerTab>('camera');
  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [decodedText, setDecodedText] = useState<string | null>(null);
  const [decodeMs, setDecodeMs] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [imageStatus, setImageStatus] = useState<'idle' | 'found' | 'not-found'>('idle');

  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('idle');
  }, []);

  /**
   * Draws a crisp emerald bounding polygon around the detected QR code coordinates.
   * Author: Nipuna Lakruwan | Date: 2026-11-28
   */
  const drawDetectionBox = (
    ctx: CanvasRenderingContext2D,
    location: JsQRResult['location']
  ) => {
    const pts = [
      location.topLeftCorner,
      location.topRightCorner,
      location.bottomRightCorner,
      location.bottomLeftCorner,
    ];
    ctx.save();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = Math.max(3, ctx.canvas.width * 0.008);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    pts.slice(1).forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.fill();
    ctx.restore();
  };

  // Start live webcam scanning loop
  const startCamera = useCallback(async () => {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError('Webcam API is unavailable in this browser context. Use Image Test tab instead.');
      return;
    }

    setCameraState('starting');
    setCameraError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCamera();
        return;
      }

      video.srcObject = stream;
      await video.play();
      setCameraState('active');

      const scanFrame = () => {
        if (!videoRef.current || !streamRef.current) return;
        const vid = videoRef.current;

        if (vid.readyState === vid.HAVE_ENOUGH_DATA && vid.videoWidth > 0) {
          if (!scratchCanvasRef.current) {
            scratchCanvasRef.current = document.createElement('canvas');
          }
          const scratch = scratchCanvasRef.current;
          if (scratch.width !== vid.videoWidth || scratch.height !== vid.videoHeight) {
            scratch.width = vid.videoWidth;
            scratch.height = vid.videoHeight;
          }

          const sctx = scratch.getContext('2d', { willReadFrequently: true });
          const oCanvas = overlayCanvasRef.current;
          const octx = oCanvas?.getContext('2d');

          if (oCanvas && (oCanvas.width !== vid.videoWidth || oCanvas.height !== vid.videoHeight)) {
            oCanvas.width = vid.videoWidth;
            oCanvas.height = vid.videoHeight;
          }

          if (sctx) {
            sctx.drawImage(vid, 0, 0, scratch.width, scratch.height);
            const imgData = sctx.getImageData(0, 0, scratch.width, scratch.height);
            const t0 = performance.now();
            const found = jsQR(imgData.data, scratch.width, scratch.height, {
              inversionAttempts: 'attemptBoth',
            });

            if (octx && oCanvas) {
              octx.clearRect(0, 0, oCanvas.width, oCanvas.height);
              if (found) {
                drawDetectionBox(octx, found.location);
                setDecodedText(found.data);
                setDecodeMs(Math.max(1, Math.round(performance.now() - t0)));
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      setCameraState('error');
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera permission was denied or no camera device was found.';
      setCameraError(msg);
    }
  }, [facingMode, stopCamera]);

  // Decode an uploaded or pasted image file
  const decodeImageFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = imageCanvasRef.current;
        if (!canvas) return;
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const t0 = performance.now();
        const found = jsQR(imgData.data, canvas.width, canvas.height, {
          inversionAttempts: 'attemptBoth',
        });

        if (found) {
          drawDetectionBox(ctx, found.location);
          setDecodedText(found.data);
          setDecodeMs(Math.max(1, Math.round(performance.now() - t0)));
          setImageStatus('found');
        } else {
          setDecodedText(null);
          setDecodeMs(null);
          setImageStatus('not-found');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }, []);

  // Stop camera automatically when closing modal or switching to Image tab
  useEffect(() => {
    if (!open || tab !== 'camera') {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, stopCamera, tab]);

  // Support Ctrl+V / Cmd+V image paste while modal is open on Image tab
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            setTab('image');
            window.setTimeout(() => decodeImageFile(file), 60);
          }
          break;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [decodeImageFile, open]);

  if (!open) return null;

  const matchesStudio = Boolean(decodedText && expectedPayload && decodedText === expectedPayload);
  const isLink = Boolean(decodedText && /^https?:\/\//i.test(decodedText));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141418]/45 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-white/70 bg-[#f7f5fb] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/8 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#141418] text-white">
              <ScanLine className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#141418]">Live QR Scanner Test</h2>
              <p className="font-mono-tech text-[10px] text-[#6d697e]">
                Verify printed or exported QR codes via webcam or image drop
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/6"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center justify-between gap-3 px-6 pt-4">
          <div className="grid w-full grid-cols-2 gap-1 rounded-full bg-[#e9e5f2] p-1">
            <button
              type="button"
              onClick={() => setTab('camera')}
              className={`flex items-center justify-center gap-2 rounded-full py-2 font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-all ${
                tab === 'camera' ? 'bg-white text-[#141418] shadow-2xs' : 'text-[#625e73]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Live Webcam
            </button>
            <button
              type="button"
              onClick={() => setTab('image')}
              className={`flex items-center justify-center gap-2 rounded-full py-2 font-mono-tech text-[11px] font-semibold uppercase tracking-wider transition-all ${
                tab === 'image' ? 'bg-white text-[#141418] shadow-2xs' : 'text-[#625e73]'
              }`}
            >
              <ImageUp className="h-3.5 w-3.5" />
              Upload / Paste Image
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {tab === 'camera' ? (
            <div className="space-y-3">
              <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-[#141418]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${
                    cameraState === 'active' ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <canvas
                  ref={overlayCanvasRef}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />

                {cameraState === 'active' && (
                  <>
                    <span className="pointer-events-none absolute left-6 top-6 h-6 w-6 rounded-tl-lg border-l-2 border-t-2 border-white/80" />
                    <span className="pointer-events-none absolute right-6 top-6 h-6 w-6 rounded-tr-lg border-r-2 border-t-2 border-white/80" />
                    <span className="pointer-events-none absolute bottom-6 left-6 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-white/80" />
                    <span className="pointer-events-none absolute bottom-6 right-6 h-6 w-6 rounded-br-lg border-b-2 border-r-2 border-white/80" />
                  </>
                )}

                {cameraState !== 'active' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
                    {cameraState === 'error' ? (
                      <>
                        <VideoOff className="mb-3 h-8 w-8 text-rose-400" />
                        <p className="text-xs font-medium text-white">Camera Unavailable</p>
                        <p className="mt-1 max-w-sm text-[11px] text-white/70">{cameraError}</p>
                      </>
                    ) : (
                      <>
                        <Camera className="mb-3 h-8 w-8 text-white/75" />
                        <p className="text-xs font-medium text-white">
                          Hold any printed or on-screen QR code in front of your webcam
                        </p>
                        <p className="mt-1 font-mono-tech text-[10px] text-white/60">
                          100% local decoding via jsQR. Video never leaves your device.
                        </p>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={startCamera}
                      className="mt-4 flex items-center gap-2 rounded-full bg-white px-5 py-2 font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#141418] transition-transform hover:scale-[1.02]"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {cameraState === 'starting' ? 'Starting Camera...' : 'Start Webcam Scan'}
                    </button>
                  </div>
                )}
              </div>

              {cameraState === 'active' && (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
                      window.setTimeout(() => startCamera(), 50);
                    }}
                    className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-mono-tech text-[10px] font-medium text-[#2c2a35] ring-1 ring-black/8 hover:bg-[#efecf6]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Switch Camera
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="rounded-full bg-rose-50 px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                  >
                    Stop Camera
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div
                onClick={() => imageFileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) decodeImageFile(f);
                }}
                className="relative flex min-h-[240px] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#c5bfd6] bg-white p-4 text-center transition-colors hover:border-[#141418]/45"
              >
                <canvas
                  ref={imageCanvasRef}
                  className={`max-h-[260px] w-auto rounded-xl object-contain ${
                    imageStatus === 'idle' ? 'hidden' : 'block'
                  }`}
                />
                {imageStatus === 'idle' && (
                  <>
                    <ImageUp className="mb-2.5 h-8 w-8 text-[#5c586e]" />
                    <p className="text-xs font-semibold text-[#18181f]">
                      Drop an exported QR image, click to browse, or press Ctrl+V / Cmd+V
                    </p>
                    <p className="mt-1 font-mono-tech text-[10px] text-[#7a768a]">
                      Tests PNG, JPG, WebP, or screenshots with live bounding-box overlay
                    </p>
                  </>
                )}
              </div>

              <input
                ref={imageFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) decodeImageFile(f);
                  e.target.value = '';
                }}
              />

              {imageStatus === 'not-found' && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    No QR code detected in that image. Try increasing Dot Scale or Contrast Boost in
                    Studio.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Live Decode Result Banner */}
          {decodedText && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-xs">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Check className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#141418]">
                    QR Decoded {decodeMs ? `(${decodeMs}ms)` : ''}
                  </span>
                  {matchesStudio && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase text-emerald-800">
                      Matches Studio
                    </span>
                  )}
                </div>
                <div className="truncate font-mono-tech text-[11px] text-[#5e5a70]">
                  {decodedText}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(decodedText);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  }}
                  title="Copy decoded text"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f0f8] text-[#353342] hover:bg-[#e5e0f0]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                {isLink && (
                  <a
                    href={decodedText}
                    target="_blank"
                    rel="noreferrer"
                    title="Open URL"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f0f8] text-[#353342] hover:bg-[#e5e0f0]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/*
 * File: src/types/qr.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Defines all TypeScript interfaces, enums, default studio configuration,
 *              color filter presets, and export scale specifications for Visual QR Studio.
 */

export type PayloadMode = 'url' | 'wifi' | 'vcard' | 'email' | 'text';

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export type DotShape = 'square' | 'circle' | 'rounded' | 'diamond';

export type FinderStyle = 'classic' | 'rounded' | 'extra-round' | 'dots' | 'minimal';

export type BlendMode = 'halftone' | 'tinted' | 'adaptive' | 'dither';

export type FrameStyle = 'card' | 'stamp' | 'polaroid' | 'raw';

export type ColorFilterPreset = 'original' | 'noir' | 'duotone' | 'vintage' | 'cyber' | 'warm';

export type SubjectMode = 'subtle' | 'clear';

export type ExportScale = 1 | 2 | 4 | 6 | 8;

export type ExportFormat = 'png' | 'svg' | 'webp';

export type GalleryLayoutMode = 'spiral' | 'orbit';

export interface WifiPayload {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface VCardPayload {
  firstName: string;
  lastName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
}

export interface EmailPayload {
  to: string;
  subject: string;
  body: string;
}

export interface ImageTransformSettings {
  zoom: number;        // 0.5 to 3.0
  positionX: number;   // -100 to 100 (%)
  positionY: number;   // -100 to 100 (%)
  rotation: number;    // -180 to 180 (deg)
  brightness: number;  // 0.2 to 2.0
  contrast: number;    // 0.2 to 2.0
  saturation: number;  // 0.0 to 2.0
  opacity: number;     // 0 to 100 (%)
  filter: ColorFilterPreset;
}

export interface SubjectMaskSettings {
  enabled: boolean;
  mode: SubjectMode;
  brushSize: number;     // radius in QR modules (1 to 6)
  tool: 'brush' | 'eraser';
  showOverlay: boolean;
  /**
   * Normalized coordinates stored as a flat boolean map keyed by "row,col"
   * so subject masks remain crisp and serializable across renders and JSON exports.
   * Author: Nipuna Lakruwan | Date: 2026-11-27
   */
  maskedCells: Record<string, boolean>;
}

export interface StyleSettings {
  dotShape: DotShape;
  dotScale: number;        // 0.22 to 0.68 (fraction of full module width)
  finderStyle: FinderStyle;
  blendMode: BlendMode;
  contrastBoost: number;   // 0 to 100 (adaptive contrast enforcement)
  showTimingGuides: boolean;
  darkColor: string;
  lightColor: string;
  cardColor: string;
  frameStyle: FrameStyle;
  polaroidCaption: string;
  quietZoneModules: number; // 2 to 5 modules
}

export interface StudioConfig {
  payloadMode: PayloadMode;
  urlText: string;
  rawText: string;
  wifi: WifiPayload;
  vcard: VCardPayload;
  email: EmailPayload;
  errorCorrection: ErrorCorrectionLevel;
  maskPattern: number | 'auto';
  imageSrc: string | null;
  imageMeta: {
    name: string;
    sizeBytes: number;
    width: number;
    height: number;
    presetId?: string;
  } | null;
  image: ImageTransformSettings;
  subject: SubjectMaskSettings;
  style: StyleSettings;
  exportScale: ExportScale;
}

export type ModuleRole =
  | 'finder'
  | 'separator'
  | 'timing'
  | 'alignment'
  | 'format'
  | 'dark-module'
  | 'data';

export interface AnalyzedQRMatrix {
  size: number;
  version: number;
  errorCorrection: ErrorCorrectionLevel;
  modules: boolean[];       // flat row-major boolean array (true = dark)
  roles: ModuleRole[];      // structural role per module
  dataModuleCount: number;
  maxSafeMaskRatio: number; // conservative Reed-Solomon safe ratio
  densityStatus: 'optimal' | 'balanced' | 'dense';
}

export interface ScanStressResult {
  label: string;
  passed: boolean;
  decodedText: string | null;
}

export interface VerificationReport {
  status: 'verified' | 'borderline' | 'failed' | 'pending';
  score: number;         // 0 to 3 passed tests
  totalTests: number;    // 3
  decodedPayload: string | null;
  matchesTarget: boolean;
  tests: ScanStressResult[];
  durationMs: number;
}

export interface SavedSnapshot {
  id: string;
  createdAt: string;
  label: string;
  thumbnailDataUrl: string;
  config: StudioConfig;
}

export interface GalleryArtwork {
  id: string;
  title: string;
  artist: string;
  category: string;
  url: string;
  palette: [string, string, string];
  styleOverrides: Partial<StyleSettings>;
  imageOverrides?: Partial<ImageTransformSettings>;
  /** Center circular subject protection radius (fraction of matrix) */
  defaultSubjectRadius?: number;
}

export const BASE_EXPORT_PX = 810;

export const EXPORT_SCALES: { scale: ExportScale; pixels: number }[] = [
  { scale: 1, pixels: BASE_EXPORT_PX * 1 },
  { scale: 2, pixels: BASE_EXPORT_PX * 2 },
  { scale: 4, pixels: BASE_EXPORT_PX * 4 },
  { scale: 6, pixels: BASE_EXPORT_PX * 6 },
  { scale: 8, pixels: BASE_EXPORT_PX * 8 },
];

export const DEFAULT_IMAGE_SETTINGS: ImageTransformSettings = {
  zoom: 1.0,
  positionX: 0,
  positionY: 0,
  rotation: 0,
  brightness: 1.0,
  contrast: 1.05,
  saturation: 1.0,
  opacity: 100,
  filter: 'original',
};

export const DEFAULT_STYLE_SETTINGS: StyleSettings = {
  dotShape: 'square',
  dotScale: 0.36,
  finderStyle: 'classic',
  blendMode: 'adaptive',
  contrastBoost: 68,
  showTimingGuides: true,
  darkColor: '#0e0e12',
  lightColor: '#ffffff',
  cardColor: '#ffffff',
  frameStyle: 'card',
  polaroidCaption: 'VISUAL QR STUDIO',
  quietZoneModules: 3,
};

export const DEFAULT_STUDIO_CONFIG: StudioConfig = {
  payloadMode: 'url',
  urlText: 'https://example.com',
  rawText: 'Turn your QR code into scannable art.',
  wifi: {
    ssid: 'Studio_Guest_5G',
    password: '',
    encryption: 'WPA',
    hidden: false,
  },
  vcard: {
    firstName: 'Alex',
    lastName: 'Rivera',
    organization: 'Visual QR Studio',
    title: 'Creative Technologist',
    phone: '+1 555 0199',
    email: 'hello@example.com',
    website: 'https://example.com',
  },
  email: {
    to: 'hello@example.com',
    subject: 'Visual QR Inquiry',
    body: 'Scanned from your visual QR code.',
  },
  errorCorrection: 'H',
  maskPattern: 'auto',
  imageSrc: null,
  imageMeta: null,
  image: { ...DEFAULT_IMAGE_SETTINGS },
  subject: {
    enabled: false,
    mode: 'subtle',
    brushSize: 2.5,
    tool: 'brush',
    showOverlay: true,
    maskedCells: {},
  },
  style: { ...DEFAULT_STYLE_SETTINGS },
  exportScale: 4,
};

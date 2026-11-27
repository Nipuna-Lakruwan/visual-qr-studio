/*
 * File: src/engine/qrMatrix.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-27
 * Action: Added (new file; previously none)
 * Description: Generates ISO/IEC 18004 QR matrices using `qrcode`, classifies every module's
 *              exact structural role (finder, separator, alignment, timing, format/version,
 *              dark module, data), and computes Reed-Solomon Subject Mask safety budgets.
 */

import QRCode from 'qrcode';
import type {
  AnalyzedQRMatrix,
  ErrorCorrectionLevel,
  ModuleRole,
} from '../types/qr';

/**
 * Standard ISO/IEC 18004 alignment pattern center coordinates by QR version (1..40).
 * Used to preserve alignment markers cleanly so phone cameras maintain perspective lock.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
const ALIGNMENT_PATTERN_COORDS: number[][] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
  [6, 28, 50, 72, 94],
  [6, 26, 50, 74, 98],
  [6, 30, 54, 78, 102],
  [6, 28, 54, 80, 106],
  [6, 32, 58, 84, 110],
  [6, 30, 58, 86, 114],
  [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122],
  [6, 30, 54, 78, 102, 126],
  [6, 26, 52, 78, 104, 130],
  [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138],
  [6, 30, 58, 86, 114, 142],
  [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150],
  [6, 24, 50, 76, 102, 128, 154],
  [6, 28, 54, 80, 106, 132, 158],
  [6, 32, 58, 84, 110, 136, 162],
  [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170],
];

/**
 * Conservative safe data-module occlusion budgets for Clear Subject Mode per EC level.
 * Theoretical Reed-Solomon limits are L=7%, M=15%, Q=25%, H=30%; we reserve a safety margin
 * so real-world camera noise and compression do not break decoding.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export const SAFE_ECC_BUDGET: Record<ErrorCorrectionLevel, number> = {
  L: 0.04,
  M: 0.10,
  Q: 0.18,
  H: 0.22,
};

/**
 * Returns all valid 5x5 alignment pattern center coordinates for a given QR version.
 * Filters out centers that collide with the three 7x7 finder corners.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function getAlignmentCenters(version: number, size: number): Array<[number, number]> {
  const coords = ALIGNMENT_PATTERN_COORDS[version - 1] ?? [];
  const centers: Array<[number, number]> = [];

  for (const r of coords) {
    for (const c of coords) {
      const hitsTopLeft = r <= 8 && c <= 8;
      const hitsTopRight = r <= 8 && c >= size - 9;
      const hitsBottomLeft = r >= size - 9 && c <= 8;
      if (!hitsTopLeft && !hitsTopRight && !hitsBottomLeft) {
        centers.push([r, c]);
      }
    }
  }
  return centers;
}

/**
 * Classifies every module in an N x N QR matrix into its ISO/IEC 18004 functional role.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function classifyMatrixRoles(version: number, size: number): ModuleRole[] {
  const roles: ModuleRole[] = new Array(size * size).fill('data');
  const setRole = (r: number, c: number, role: ModuleRole) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      roles[r * size + c] = role;
    }
  };

  // 1. Finder patterns (7x7) and 1-module white separators around them
  const finderOrigins: Array<[number, number]> = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];

  for (const [or, oc] of finderOrigins) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = or + dr;
        const c = oc + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const isFinderCore = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        setRole(r, c, isFinderCore ? 'finder' : 'separator');
      }
    }
  }

  // 2. Timing patterns on row 6 and col 6 between separators
  for (let i = 8; i < size - 8; i++) {
    setRole(6, i, 'timing');
    setRole(i, 6, 'timing');
  }

  // 3. Format information strips around finders
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setRole(8, i, 'format');
      setRole(i, 8, 'format');
    }
  }
  for (let i = 0; i < 8; i++) {
    setRole(8, size - 1 - i, 'format');
    if (i < 7) {
      setRole(size - 1 - i, 8, 'format');
    }
  }

  // 4. Fixed dark module at (size - 8, 8)
  setRole(size - 8, 8, 'dark-module');

  // 5. Version information blocks for version >= 7
  if (version >= 7) {
    for (let r = 0; r < 6; r++) {
      for (let c = size - 11; c < size - 8; c++) {
        setRole(r, c, 'format');
        setRole(c, r, 'format');
      }
    }
  }

  // 6. Alignment patterns (5x5 around each valid center)
  const centers = getAlignmentCenters(version, size);
  for (const [cr, cc] of centers) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        setRole(cr + dr, cc + dc, 'alignment');
      }
    }
  }

  return roles;
}

/**
 * Generates and analyzes a QR code matrix for the given text, error correction level,
 * and optional explicit mask pattern (0..7).
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function generateAnalyzedQR(
  payload: string,
  errorCorrection: ErrorCorrectionLevel,
  maskPattern: number | 'auto' = 'auto'
): AnalyzedQRMatrix {
  const safePayload = payload.trim().length > 0 ? payload : 'https://example.com';

  const qr = QRCode.create(safePayload, {
    errorCorrectionLevel: errorCorrection,
    ...(maskPattern !== 'auto' ? { maskPattern: maskPattern as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 } : {}),
  });

  const size = qr.modules.size;
  const version = Math.max(1, Math.round((size - 17) / 4));
  const modules: boolean[] = new Array(size * size);

  for (let i = 0; i < size * size; i++) {
    modules[i] = Boolean(qr.modules.data[i]);
  }

  const roles = classifyMatrixRoles(version, size);
  const dataModuleCount = roles.reduce((acc, role) => acc + (role === 'data' ? 1 : 0), 0);

  let densityStatus: 'optimal' | 'balanced' | 'dense' = 'optimal';
  if (size > 33) {
    densityStatus = 'dense';
  } else if (size > 29) {
    densityStatus = 'balanced';
  }

  return {
    size,
    version,
    errorCorrection,
    modules,
    roles,
    dataModuleCount,
    maxSafeMaskRatio: SAFE_ECC_BUDGET[errorCorrection],
    densityStatus,
  };
}

/**
 * Calculates how much of the Reed-Solomon error-correction budget is consumed
 * by the currently painted Subject Mask cells.
 * Author: Nipuna Lakruwan | Date: 2026-11-27
 */
export function computeSubjectMaskStats(
  matrix: AnalyzedQRMatrix,
  maskedCells: Record<string, boolean>
): {
  maskedDataCount: number;
  usedRatio: number;
  maxSafeRatio: number;
  isOverBudget: boolean;
} {
  let maskedDataCount = 0;

  for (const key of Object.keys(maskedCells)) {
    if (!maskedCells[key]) continue;
    const [rStr, cStr] = key.split(',');
    const r = Number(rStr);
    const c = Number(cStr);
    if (r >= 0 && r < matrix.size && c >= 0 && c < matrix.size) {
      if (matrix.roles[r * matrix.size + c] === 'data') {
        maskedDataCount++;
      }
    }
  }

  const usedRatio = matrix.dataModuleCount > 0 ? maskedDataCount / matrix.dataModuleCount : 0;

  return {
    maskedDataCount,
    usedRatio,
    maxSafeRatio: matrix.maxSafeMaskRatio,
    isOverBudget: usedRatio > matrix.maxSafeMaskRatio,
  };
}

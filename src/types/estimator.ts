// ─── Thread type ────────────────────────────────────────────────────────────

export type ThreadType = 'polyester' | 'rayon';

// ─── Pricing config (saved once in Settings, reused across all designs) ──────

export interface PricingConfig {
  threadType: ThreadType;

  // Thread pricing — separate values per thread type
  polyesterPricePerGram: number;   // ₹ per gram
  polyesterMetersPerGram: number;  // e.g. 130

  rayonPricePerGram: number;
  rayonMetersPerGram: number;      // e.g. 110

  wasteFactor: number;             // e.g. 0.15 means 15% extra

  // Other materials — ₹ per unit
  beadPricePerPiece: number;
  sequinPricePerPiece: number;
  fabricPricePerCm2: number;
  foamPricePerCm2: number;
  backingPricePerCm2: number;
}

export const DEFAULT_PRICING: PricingConfig = {
  threadType: 'polyester',
  polyesterPricePerGram: 1.5,
  polyesterMetersPerGram: 130,
  rayonPricePerGram: 2.0,
  rayonMetersPerGram: 110,
  wasteFactor: 0.15,
  beadPricePerPiece: 0.5,
  sequinPricePerPiece: 0.3,
  fabricPricePerCm2: 0.8,
  foamPricePerCm2: 0.6,
  backingPricePerCm2: 0.2,
};

// ─── Per-colour thread estimate ──────────────────────────────────────────────

export interface ThreadEstimate {
  colorIndex: number;
  colorHex: string;       // e.g. "#e63946"
  stitchCount: number;
  meters: number;         // raw stitched length
  metersWithWaste: number;
  grams: number;
  cost: number;           // ₹
}

// ─── Non-thread material line item ──────────────────────────────────────────

export type MaterialKind =
  | 'beads'
  | 'sequins'
  | 'fabric'
  | 'foam'
  | 'backing';

export interface MaterialLineItem {
  kind: MaterialKind;
  label: string;          // e.g. "Backing / Stabilizer"
  quantity: number;       // pieces, or cm²
  unit: string;           // "pieces" | "cm²"
  pricePerUnit: number;
  lineTotal: number;
}

// ─── Full estimate for one design ───────────────────────────────────────────

export interface CostEstimate {
  threadEstimates: ThreadEstimate[];
  threadTotal: number;

  materials: MaterialLineItem[];
  materialsTotal: number;

  grandTotal: number;
  profitMarginPct: number; // e.g. 20 for 20%
  totalWithMargin: number;
}

// ─── Job record (saved to history) ──────────────────────────────────────────

export interface JobRecord {
  id: string;             // timestamp-based unique id
  date: string;           // ISO 8601
  fileName: string;

  // Design metadata snapshot
  stitchCount: number;
  colorCount: number;
  widthMm: number;
  heightMm: number;

  // Pricing snapshot (what was used at the time of the estimate)
  pricingUsed: PricingConfig;

  estimate: CostEstimate;

  notes: string;          // free text — client name, order details, etc.
}

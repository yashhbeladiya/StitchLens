import type { ColorThread } from '../parsers/dstParser';
import type {
  PricingConfig,
  ThreadEstimate,
  MaterialLineItem,
  MaterialKind,
  CostEstimate,
} from '../types/estimator';

// ─── Thread ──────────────────────────────────────────────────────────────────

// Sums the Euclidean distance between consecutive non-move stitches.
// Coordinates are in 0.1 mm units (DST spec), so we divide by 10 000 to get meters.
function stitchedMeters(thread: ColorThread): number {
  const { stitches } = thread;
  let totalUnits = 0;
  for (let i = 1; i < stitches.length; i++) {
    const prev = stitches[i - 1];
    const curr = stitches[i];
    // Skip the first stitch of every jump-separated segment
    if (curr.isMove || prev.isMove) { continue; }
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    totalUnits += Math.sqrt(dx * dx + dy * dy);
  }
  return totalUnits / 10_000; // 0.1 mm units → meters
}

export function estimateThread(
  thread: ColorThread,
  colorHex: string,
  pricing: PricingConfig,
): ThreadEstimate {
  const meters = stitchedMeters(thread);
  const metersWithWaste = meters * (1 + pricing.wasteFactor);

  const metersPerGram =
    pricing.threadType === 'polyester'
      ? pricing.polyesterMetersPerGram
      : pricing.rayonMetersPerGram;

  const pricePerGram =
    pricing.threadType === 'polyester'
      ? pricing.polyesterPricePerGram
      : pricing.rayonPricePerGram;

  const grams = metersWithWaste / metersPerGram;
  const cost = grams * pricePerGram;

  return {
    colorIndex: thread.colorIndex,
    colorHex,
    stitchCount: thread.stitches.filter(s => !s.isMove).length,
    meters: round2(meters),
    metersWithWaste: round2(metersWithWaste),
    grams: round2(grams),
    cost: round2(cost),
  };
}

// ─── Other materials ─────────────────────────────────────────────────────────

const MATERIAL_META: Record<MaterialKind, { label: string; unit: string }> = {
  beads:   { label: 'Beads',               unit: 'pieces' },
  sequins: { label: 'Sequins',             unit: 'pieces' },
  fabric:  { label: 'Fabric / Patches',    unit: 'cm²'    },
  foam:    { label: 'Foam (3D puff)',       unit: 'cm²'    },
  backing: { label: 'Backing / Stabilizer', unit: 'cm²'   },
};

function priceForKind(kind: MaterialKind, pricing: PricingConfig): number {
  switch (kind) {
    case 'beads':   return pricing.beadPricePerPiece;
    case 'sequins': return pricing.sequinPricePerPiece;
    case 'fabric':  return pricing.fabricPricePerCm2;
    case 'foam':    return pricing.foamPricePerCm2;
    case 'backing': return pricing.backingPricePerCm2;
  }
}

export function buildMaterialItem(
  kind: MaterialKind,
  quantity: number,
  pricing: PricingConfig,
): MaterialLineItem {
  const { label, unit } = MATERIAL_META[kind];
  const pricePerUnit = priceForKind(kind, pricing);
  return {
    kind,
    label,
    quantity: round2(quantity),
    unit,
    pricePerUnit: round2(pricePerUnit),
    lineTotal: round2(quantity * pricePerUnit),
  };
}

// Backing area auto-calculated from design dimensions.
// mm² → cm²: divide by 100. Add 20% hooping margin.
export function estimateBacking(
  widthMm: number,
  heightMm: number,
  pricing: PricingConfig,
): MaterialLineItem {
  const areaCm2 = (widthMm * heightMm) / 100 * 1.2;
  return buildMaterialItem('backing', areaCm2, pricing);
}

// ─── Full estimate ────────────────────────────────────────────────────────────

export interface EstimatorInput {
  threads: ColorThread[];
  threadColorHexes: string[];  // parallel array — one hex per thread
  widthMm: number;
  heightMm: number;
  pricing: PricingConfig;

  // Manual quantities — pass 0 to exclude a material
  beadCount: number;
  sequinCount: number;
  fabricAreaCm2: number;
  foamAreaCm2: number;
  includeBacking: boolean;

  profitMarginPct: number; // e.g. 20 for 20%, 0 for no margin
}

export function computeEstimate(input: EstimatorInput): CostEstimate {
  const {
    threads, threadColorHexes, widthMm, heightMm, pricing,
    beadCount, sequinCount, fabricAreaCm2, foamAreaCm2,
    includeBacking, profitMarginPct,
  } = input;

  const threadEstimates = threads.map((t, i) =>
    estimateThread(t, threadColorHexes[i] ?? '#888888', pricing),
  );
  const threadTotal = round2(threadEstimates.reduce((s, e) => s + e.cost, 0));

  const materials: MaterialLineItem[] = [];
  if (beadCount > 0)      { materials.push(buildMaterialItem('beads',   beadCount,       pricing)); }
  if (sequinCount > 0)    { materials.push(buildMaterialItem('sequins', sequinCount,     pricing)); }
  if (fabricAreaCm2 > 0)  { materials.push(buildMaterialItem('fabric',  fabricAreaCm2,   pricing)); }
  if (foamAreaCm2 > 0)    { materials.push(buildMaterialItem('foam',    foamAreaCm2,     pricing)); }
  if (includeBacking)     { materials.push(estimateBacking(widthMm, heightMm, pricing)); }

  const materialsTotal = round2(materials.reduce((s, m) => s + m.lineTotal, 0));
  const grandTotal = round2(threadTotal + materialsTotal);
  const totalWithMargin = round2(grandTotal * (1 + profitMarginPct / 100));

  return {
    threadEstimates,
    threadTotal,
    materials,
    materialsTotal,
    grandTotal,
    profitMarginPct,
    totalWithMargin,
  };
}

// ─── Share text ───────────────────────────────────────────────────────────────

export function buildShareText(
  fileName: string,
  estimate: CostEstimate,
  pricing: PricingConfig,
): string {
  const lines: string[] = [
    `StitchLens — Cost Estimate`,
    `Design: ${fileName}`,
    `Thread type: ${pricing.threadType === 'polyester' ? 'Polyester' : 'Rayon'}`,
    ``,
    `── Thread ──`,
  ];

  for (const t of estimate.threadEstimates) {
    lines.push(
      `  Color ${t.colorIndex + 1}: ${t.grams.toFixed(1)}g` +
      ` × ₹${t.colorIndex === 0 ? (pricing.threadType === 'polyester' ? pricing.polyesterPricePerGram : pricing.rayonPricePerGram).toFixed(2) : '—'}` +
      ` = ₹${t.cost.toFixed(2)}`,
    );
  }
  lines.push(`  Thread total: ₹${estimate.threadTotal.toFixed(2)}`);

  if (estimate.materials.length > 0) {
    lines.push(``, `── Materials ──`);
    for (const m of estimate.materials) {
      lines.push(
        `  ${m.label}: ${m.quantity.toFixed(1)} ${m.unit}` +
        ` × ₹${m.pricePerUnit.toFixed(2)} = ₹${m.lineTotal.toFixed(2)}`,
      );
    }
    lines.push(`  Materials total: ₹${estimate.materialsTotal.toFixed(2)}`);
  }

  lines.push(``, `── Total ──`);
  lines.push(`  Grand total: ₹${estimate.grandTotal.toFixed(2)}`);
  if (estimate.profitMarginPct > 0) {
    lines.push(
      `  + ${estimate.profitMarginPct}% margin: ₹${estimate.totalWithMargin.toFixed(2)}`,
    );
  }

  return lines.join('\n');
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import Share from 'react-native-share';
import { loadPricing } from '../estimator/PricingConfig';
import { computeEstimate, buildShareText } from '../estimator/MaterialEstimator';
import { saveJob, makeJobId } from '../estimator/JobStore';
import type { ColorThread, DstMetadata } from '../parsers/dstParser';
import type { PricingConfig, ThreadType, CostEstimate } from '../types/estimator';

// Fallback palette for DST/formats that don't embed colour names
const THREAD_PALETTE = [
  '#e63946', '#457b9d', '#2a9d8f', '#e9c46a',
  '#f4a261', '#264653', '#8338ec', '#fb5607',
  '#06d6a0', '#118ab2',
];

// Route params passed from ViewerScreen
type EstimatorParams = {
  fileName: string;
  threads: ColorThread[];
  metadata: DstMetadata;
};
type EstimatorRoute = RouteProp<{ Estimator: EstimatorParams }, 'Estimator'>;

export default function EstimatorScreen() {
  const route = useRoute<EstimatorRoute>();
  const { fileName, threads, metadata } = route.params;

  const [pricing, setPricing] = useState<PricingConfig | null>(null);
  const [threadType, setThreadType] = useState<ThreadType>('polyester');

  // Material quantity inputs — kept as strings so TextInput works naturally
  const [beadCount, setBeadCount]     = useState('0');
  const [sequinCount, setSequinCount] = useState('0');
  const [fabricArea, setFabricArea]   = useState('0');
  const [foamArea, setFoamArea]       = useState('0');
  const [includeBacking, setIncludeBacking] = useState(true);
  const [marginPct, setMarginPct]     = useState('0');
  const [notes, setNotes]             = useState('');

  const [saving, setSaving]           = useState(false);
  const [savedFlash, setSavedFlash]   = useState(false);

  useEffect(() => {
    loadPricing().then(p => {
      setPricing(p);
      setThreadType(p.threadType); // default to whatever father set in Settings
    });
  }, []);

  // Hex colour per thread — use embedded colour if parser found one, else palette
  const threadColorHexes = threads.map(
    (t, i) => t.hexColor ?? THREAD_PALETTE[i % THREAD_PALETTE.length],
  );

  // Merge the screen-level thread type override into pricing
  const activePricing: PricingConfig | null =
    pricing ? { ...pricing, threadType } : null;

  // Compute the estimate inline — pure synchronous math, fast enough to run on every render
  const estimate: CostEstimate | null = activePricing
    ? computeEstimate({
        threads,
        threadColorHexes,
        widthMm:       metadata.widthMm,
        heightMm:      metadata.heightMm,
        pricing:       activePricing,
        beadCount:     p2f(beadCount, 0),
        sequinCount:   p2f(sequinCount, 0),
        fabricAreaCm2: p2f(fabricArea, 0),
        foamAreaCm2:   p2f(foamArea, 0),
        includeBacking,
        profitMarginPct: p2f(marginPct, 0),
      })
    : null;

  async function handleSave() {
    if (!estimate || !activePricing) { return; }
    setSaving(true);
    try {
      await saveJob({
        id:          makeJobId(),
        date:        new Date().toISOString(),
        fileName,
        stitchCount: metadata.stitchCount,
        colorCount:  threads.length,
        widthMm:     metadata.widthMm,
        heightMm:    metadata.heightMm,
        pricingUsed: activePricing,
        estimate,
        notes,
      });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  async function handleShare() {
    if (!estimate || !activePricing) { return; }
    const text = buildShareText(fileName, estimate, activePricing);
    try {
      await Share.open({ message: text });
    } catch {
      // user dismissed the share sheet — do nothing
    }
  }

  if (!pricing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading pricing…</Text>
      </View>
    );
  }

  const backingArea = (metadata.widthMm * metadata.heightMm) / 100 * 1.2;
  const backingItem = estimate?.materials.find(m => m.kind === 'backing');

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">

      {/* ── Thread type ─────────────────────────────────────────── */}
      <SectionHeader title="Thread Type" />
      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <ToggleButton
            label="Polyester"
            active={threadType === 'polyester'}
            onPress={() => setThreadType('polyester')}
          />
          <ToggleButton
            label="Rayon"
            active={threadType === 'rayon'}
            onPress={() => setThreadType('rayon')}
          />
        </View>
      </View>

      {/* ── Thread breakdown ─────────────────────────────────────── */}
      <SectionHeader title="Thread Breakdown" />
      <View style={styles.card}>
        {estimate?.threadEstimates.map((te, i) => (
          <View key={te.colorIndex} style={styles.threadRow}>
            <View style={[styles.colorSwatch, { backgroundColor: threadColorHexes[i] }]} />
            <View style={styles.threadInfo}>
              <Text style={styles.threadLabel}>Color {te.colorIndex + 1}</Text>
              <Text style={styles.threadSub}>
                {te.stitchCount.toLocaleString()} st · {te.metersWithWaste.toFixed(1)} m · {te.grams.toFixed(1)} g
              </Text>
            </View>
            <Text style={styles.lineTotal}>₹{te.cost.toFixed(2)}</Text>
          </View>
        ))}
        <SubtotalRow label="Thread total" value={estimate?.threadTotal ?? 0} />
      </View>

      {/* ── Other materials ──────────────────────────────────────── */}
      <SectionHeader title="Other Materials" />
      <View style={styles.card}>
        <MaterialInputRow
          label="Beads"
          unit="pieces"
          value={beadCount}
          lineTotal={estimate?.materials.find(m => m.kind === 'beads')?.lineTotal}
          onChange={setBeadCount}
        />
        <MaterialInputRow
          label="Sequins"
          unit="pieces"
          value={sequinCount}
          lineTotal={estimate?.materials.find(m => m.kind === 'sequins')?.lineTotal}
          onChange={setSequinCount}
        />
        <MaterialInputRow
          label="Fabric / Patches"
          unit="cm²"
          value={fabricArea}
          lineTotal={estimate?.materials.find(m => m.kind === 'fabric')?.lineTotal}
          onChange={setFabricArea}
        />
        <MaterialInputRow
          label="Foam (3D puff)"
          unit="cm²"
          value={foamArea}
          lineTotal={estimate?.materials.find(m => m.kind === 'foam')?.lineTotal}
          onChange={setFoamArea}
        />

        {/* Backing — toggled, auto-calculated from design dimensions */}
        <View style={styles.backingRow}>
          <TouchableOpacity
            onPress={() => setIncludeBacking(b => !b)}
            style={styles.checkboxWrap}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <View style={[styles.checkbox, includeBacking && styles.checkboxOn]}>
              {includeBacking && <Text style={styles.checkmark}>✓</Text>}
            </View>
          </TouchableOpacity>
          <View style={styles.backingMeta}>
            <Text style={styles.rowLabel}>Backing / Stabilizer</Text>
            <Text style={styles.backingAutoLabel}>
              Auto: {backingArea.toFixed(1)} cm² (design + 20% margin)
            </Text>
          </View>
          <Text style={[styles.lineTotal, !includeBacking && styles.dimmed]}>
            {includeBacking && backingItem ? `₹${backingItem.lineTotal.toFixed(2)}` : '—'}
          </Text>
        </View>

        {estimate && estimate.materialsTotal > 0 && (
          <SubtotalRow label="Materials total" value={estimate.materialsTotal} />
        )}
      </View>

      {/* ── Grand total ───────────────────────────────────────────── */}
      <SectionHeader title="Total" />
      <View style={styles.card}>
        <View style={styles.priceRow}>
          <Text style={styles.rowLabel}>Subtotal</Text>
          <Text style={styles.rowValue}>₹{estimate?.grandTotal.toFixed(2) ?? '—'}</Text>
        </View>

        <View style={styles.priceRow}>
          <Text style={styles.rowLabel}>Profit margin</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={marginPct}
              onChangeText={setMarginPct}
              keyboardType="decimal-pad"
              selectTextOnFocus
            />
            <Text style={styles.suffix}>%</Text>
          </View>
        </View>

        <View style={styles.grandTotalRow}>
          <Text style={styles.grandTotalLabel}>Final price</Text>
          <Text style={styles.grandTotalValue}>
            ₹{estimate?.totalWithMargin.toFixed(2) ?? '—'}
          </Text>
        </View>
      </View>

      {/* ── Notes ────────────────────────────────────────────────── */}
      <SectionHeader title="Notes (optional)" />
      <View style={styles.card}>
        <TextInput
          style={styles.notesInput}
          placeholder="Client name, order details…"
          placeholderTextColor="#bbb"
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />
      </View>

      {/* ── Actions ──────────────────────────────────────────────── */}
      <View style={styles.actions}>
        <TouchableOpacity style={[styles.actionBtn, styles.shareBtn]} onPress={handleShare}>
          <Text style={styles.actionBtnText}>Share</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.saveBtn, savedFlash && styles.saveBtnFlash]}
          onPress={handleSave}
          disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.actionBtnText}>{savedFlash ? 'Saved!' : 'Save Job'}</Text>
          }
        </TouchableOpacity>
      </View>

      <View style={styles.bottomPad} />
    </ScrollView>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

function ToggleButton({
  label, active, onPress,
}: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.toggleBtn, active && styles.toggleBtnActive]}
      onPress={onPress}>
      <Text style={[styles.toggleBtnText, active && styles.toggleBtnTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function MaterialInputRow({
  label, unit, value, lineTotal, onChange,
}: {
  label: string; unit: string; value: string;
  lineTotal: number | undefined; onChange: (v: string) => void;
}) {
  return (
    <View style={styles.priceRow}>
      <Text style={[styles.rowLabel, { flex: 1 }]}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          selectTextOnFocus
          placeholder="0"
          placeholderTextColor="#ccc"
        />
        <Text style={styles.suffix}>{unit}</Text>
      </View>
      <Text style={[styles.lineTotal, { minWidth: 60 }]}>
        {lineTotal && lineTotal > 0 ? `₹${lineTotal.toFixed(2)}` : '—'}
      </Text>
    </View>
  );
}

function SubtotalRow({ label, value }: { label: string; value: number }) {
  return (
    <View style={[styles.priceRow, styles.subtotalRow]}>
      <Text style={styles.subtotalLabel}>{label}</Text>
      <Text style={styles.subtotalValue}>₹{value.toFixed(2)}</Text>
    </View>
  );
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function p2f(s: string, fallback: number): number {
  const n = parseFloat(s);
  return isNaN(n) ? fallback : n;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 16 },
  center:  { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, color: '#666', fontSize: 16 },

  sectionHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 16,
    marginBottom: 6,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 4,
  },

  // Thread type toggle
  toggleRow: { flexDirection: 'row', gap: 10 },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#d1d5db',
    alignItems: 'center',
  },
  toggleBtnActive:     { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  toggleBtnText:       { fontSize: 14, color: '#666', fontWeight: '500' },
  toggleBtnTextActive: { color: '#2563eb', fontWeight: '700' },

  // Thread breakdown rows
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  colorSwatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 10,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  threadInfo:  { flex: 1 },
  threadLabel: { fontSize: 14, color: '#1a1a1a', fontWeight: '500' },
  threadSub:   { fontSize: 11, color: '#888', marginTop: 1 },
  lineTotal:   { fontSize: 14, fontWeight: '600', color: '#1a1a1a', textAlign: 'right' },
  dimmed:      { color: '#ccc' },

  // Material input rows
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  rowLabel: { fontSize: 14, color: '#374151' },
  rowValue:  { fontSize: 14, fontWeight: '500', color: '#1a1a1a' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: {
    width: 72,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 13,
    color: '#111827',
    textAlign: 'right',
    backgroundColor: '#f9fafb',
  },
  suffix: { width: 44, fontSize: 11, color: '#9ca3af' },

  // Backing row (toggle + auto label)
  backingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  checkboxWrap:     { marginRight: 10 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#d1d5db',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxOn:       { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  checkmark:        { color: '#fff', fontSize: 12, fontWeight: '700', lineHeight: 14 },
  backingMeta:      { flex: 1 },
  backingAutoLabel: { fontSize: 11, color: '#aaa', marginTop: 1 },

  // Subtotal row
  subtotalRow:   { borderTopWidth: 1, borderTopColor: '#f0f0f0', marginTop: 4 },
  subtotalLabel: { flex: 1, fontSize: 13, color: '#555', fontWeight: '600' },
  subtotalValue: { fontSize: 13, fontWeight: '700', color: '#1a1a1a' },

  // Grand total
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1.5,
    borderTopColor: '#e5e7eb',
  },
  grandTotalLabel: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  grandTotalValue: { fontSize: 22, fontWeight: '800', color: '#2563eb' },

  marginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },

  // Notes
  notesInput: {
    fontSize: 14,
    color: '#374151',
    minHeight: 64,
    paddingTop: 4,
  },

  // Action buttons
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  shareBtn:     { backgroundColor: '#6b7280' },
  saveBtn:      { backgroundColor: '#2563eb' },
  saveBtnFlash: { backgroundColor: '#16a34a' },
  actionBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  bottomPad: { height: 32 },
});

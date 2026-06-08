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
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

const THREAD_PALETTE = [
  '#e63946', '#457b9d', '#2a9d8f', '#e9c46a',
  '#f4a261', '#264653', '#8338ec', '#fb5607',
  '#06d6a0', '#118ab2',
];

type EstimatorParams = {
  fileName: string;
  threads: ColorThread[];
  metadata: DstMetadata;
};
type EstimatorRoute = RouteProp<{ Estimator: EstimatorParams }, 'Estimator'>;

export default function EstimatorScreen() {
  const route = useRoute<EstimatorRoute>();
  const { fileName, threads, metadata } = route.params;

  const [pricing, setPricing]           = useState<PricingConfig | null>(null);
  const [threadType, setThreadType]     = useState<ThreadType>('polyester');
  const [beadCount, setBeadCount]       = useState('0');
  const [sequinCount, setSequinCount]   = useState('0');
  const [fabricArea, setFabricArea]     = useState('0');
  const [foamArea, setFoamArea]         = useState('0');
  const [includeBacking, setIncludeBacking] = useState(true);
  const [marginPct, setMarginPct]       = useState('0');
  const [notes, setNotes]               = useState('');
  const [saving, setSaving]             = useState(false);
  const [savedFlash, setSavedFlash]     = useState(false);

  useEffect(() => {
    loadPricing().then(p => {
      setPricing(p);
      setThreadType(p.threadType);
    });
  }, []);

  const threadColorHexes = threads.map(
    (t, i) => t.hexColor ?? THREAD_PALETTE[i % THREAD_PALETTE.length],
  );

  const activePricing: PricingConfig | null =
    pricing ? { ...pricing, threadType } : null;

  const estimate: CostEstimate | null = activePricing
    ? computeEstimate({
        threads,
        threadColorHexes,
        widthMm:         metadata.widthMm,
        heightMm:        metadata.heightMm,
        pricing:         activePricing,
        beadCount:       p2f(beadCount, 0),
        sequinCount:     p2f(sequinCount, 0),
        fabricAreaCm2:   p2f(fabricArea, 0),
        foamAreaCm2:     p2f(foamArea, 0),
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
      // user dismissed
    }
  }

  if (!pricing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading pricing…</Text>
      </View>
    );
  }

  const backingArea = (metadata.widthMm * metadata.heightMm) / 100 * 1.2;
  const backingItem = estimate?.materials.find(m => m.kind === 'backing');

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">

      {/* ── Design summary banner ────────────────────────── */}
      <View style={styles.summaryBanner}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{metadata.stitchCount.toLocaleString()}</Text>
          <Text style={styles.summaryLabel}>Stitches</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{threads.length}</Text>
          <Text style={styles.summaryLabel}>Colors</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{metadata.widthMm}×{metadata.heightMm}</Text>
          <Text style={styles.summaryLabel}>mm</Text>
        </View>
      </View>

      {/* ── Thread type toggle ────────────────────────────── */}
      <SectionLabel title="Thread Type" />
      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <ToggleBtn label="Polyester" active={threadType === 'polyester'} onPress={() => setThreadType('polyester')} />
          <ToggleBtn label="Rayon"     active={threadType === 'rayon'}     onPress={() => setThreadType('rayon')} />
        </View>
      </View>

      {/* ── Thread breakdown ─────────────────────────────── */}
      <SectionLabel title="Thread Breakdown" />
      <View style={styles.card}>
        {estimate?.threadEstimates.map((te, i) => (
          <View key={te.colorIndex} style={[styles.threadRow, i === (estimate.threadEstimates.length - 1) && styles.lastRow]}>
            {/* Large color swatch */}
            <View style={[styles.threadSwatch, { backgroundColor: threadColorHexes[i] }]} />
            <View style={styles.threadMeta}>
              <Text style={styles.threadName}>Thread {te.colorIndex + 1}</Text>
              <Text style={styles.threadDetail}>
                {te.stitchCount.toLocaleString()} st · {te.metersWithWaste.toFixed(1)} m · {te.grams.toFixed(1)} g
              </Text>
            </View>
            <Text style={styles.lineTotal}>₹{te.cost.toFixed(2)}</Text>
          </View>
        ))}
        <SubtotalRow label="Thread subtotal" value={estimate?.threadTotal ?? 0} />
      </View>

      {/* ── Other materials ───────────────────────────────── */}
      <SectionLabel title="Other Materials" />
      <View style={styles.card}>
        <MaterialRow label="Beads"          unit="pieces"  value={beadCount}   lineTotal={estimate?.materials.find(m => m.kind === 'beads')?.lineTotal}   onChange={setBeadCount} />
        <MaterialRow label="Sequins"        unit="pieces"  value={sequinCount} lineTotal={estimate?.materials.find(m => m.kind === 'sequins')?.lineTotal} onChange={setSequinCount} />
        <MaterialRow label="Fabric / Patch" unit="cm²"     value={fabricArea}  lineTotal={estimate?.materials.find(m => m.kind === 'fabric')?.lineTotal}  onChange={setFabricArea} />
        <MaterialRow label="Foam (3D puff)" unit="cm²"     value={foamArea}    lineTotal={estimate?.materials.find(m => m.kind === 'foam')?.lineTotal}    onChange={setFoamArea} />

        {/* Backing row */}
        <View style={styles.backingRow}>
          <TouchableOpacity
            onPress={() => setIncludeBacking(b => !b)}
            style={styles.checkboxWrap}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <View style={[styles.checkbox, includeBacking && styles.checkboxActive]}>
              {includeBacking && <Text style={styles.checkmark}>✓</Text>}
            </View>
          </TouchableOpacity>
          <View style={styles.backingMeta}>
            <Text style={styles.backingLabel}>Backing / Stabilizer</Text>
            <Text style={styles.backingAuto}>Auto: {backingArea.toFixed(1)} cm² (+20%)</Text>
          </View>
          <Text style={[styles.lineTotal, !includeBacking && styles.dimmed]}>
            {includeBacking && backingItem ? `₹${backingItem.lineTotal.toFixed(2)}` : '—'}
          </Text>
        </View>

        {estimate && estimate.materialsTotal > 0 && (
          <SubtotalRow label="Materials subtotal" value={estimate.materialsTotal} />
        )}
      </View>

      {/* ── Grand total card ─────────────────────────────── */}
      <SectionLabel title="Total" />
      <View style={styles.card}>
        {/* Subtotal row */}
        <View style={styles.priceRow}>
          <Text style={styles.priceLabel}>Subtotal</Text>
          <Text style={styles.priceVal}>₹{estimate?.grandTotal.toFixed(2) ?? '—'}</Text>
        </View>

        {/* Margin input */}
        <View style={styles.priceRow}>
          <Text style={styles.priceLabel}>Profit margin</Text>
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

        {/* Final price — prominent */}
        <View style={styles.grandTotal}>
          <Text style={styles.grandTotalLabel}>Final Price</Text>
          <Text style={styles.grandTotalValue}>
            ₹{estimate?.totalWithMargin.toFixed(2) ?? '—'}
          </Text>
        </View>
      </View>

      {/* ── Notes ───────────────────────────────────────── */}
      <SectionLabel title="Notes (optional)" />
      <View style={styles.card}>
        <TextInput
          style={styles.notesInput}
          placeholder="Client name, order details…"
          placeholderTextColor={Colors.textTertiary}
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />
      </View>

      {/* ── Actions ─────────────────────────────────────── */}
      <View style={styles.actions}>
        <TouchableOpacity style={[styles.actionBtn, styles.shareBtn]} onPress={handleShare}>
          <Text style={styles.actionBtnText}>Share</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.saveBtn, savedFlash && styles.saveBtnFlash]}
          onPress={handleSave}
          disabled={saving}>
          {saving
            ? <ActivityIndicator color={Colors.surface} />
            : <Text style={styles.actionBtnText}>{savedFlash ? 'Saved!' : 'Save Job'}</Text>
          }
        </TouchableOpacity>
      </View>

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function SectionLabel({ title }: { title: string }) {
  return <Text style={styles.sectionLabel}>{title}</Text>;
}

function ToggleBtn({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.toggleBtn, active && styles.toggleBtnActive]}
      onPress={onPress}
      activeOpacity={0.8}>
      <Text style={[styles.toggleBtnText, active && styles.toggleBtnTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

function MaterialRow({
  label, unit, value, lineTotal, onChange,
}: { label: string; unit: string; value: string; lineTotal: number | undefined; onChange: (v: string) => void }) {
  return (
    <View style={styles.priceRow}>
      <Text style={[styles.priceLabel, { flex: 1 }]}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          selectTextOnFocus
          placeholder="0"
          placeholderTextColor={Colors.textTertiary}
        />
        <Text style={styles.suffix}>{unit}</Text>
      </View>
      <Text style={[styles.lineTotal, { minWidth: 64 }]}>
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

function p2f(s: string, fallback: number): number {
  const n = parseFloat(s);
  return isNaN(n) ? fallback : n;
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll:      { flex: 1, backgroundColor: Colors.background },
  content:     { padding: Spacing.md },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: Spacing.sm, ...Typography.bodySmall },

  // Summary banner
  summaryBanner: {
    flexDirection: 'row',
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    alignItems: 'center',
    ...Shadows.md,
  },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryValue: { fontSize: 18, fontWeight: '800', color: Colors.surface },
  summaryLabel: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginTop: 2, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  summaryDivider: { width: 1, height: 32, backgroundColor: 'rgba(255,255,255,0.25)' },

  // Section label
  sectionLabel: {
    ...Typography.label,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
    marginLeft: 2,
  },

  // Card
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 4,
    ...Shadows.sm,
  },

  // Thread type toggle
  toggleRow:          { flexDirection: 'row', gap: 10 },
  toggleBtn:          { flex: 1, paddingVertical: 11, borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' },
  toggleBtnActive:    { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  toggleBtnText:      { fontSize: 14, color: Colors.textSecondary, fontWeight: '500' },
  toggleBtnTextActive:{ color: Colors.primary, fontWeight: '700' },

  // Thread breakdown
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
    gap: 10,
  },
  lastRow:      { borderBottomWidth: 0 },
  threadSwatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  threadMeta:   { flex: 1 },
  threadName:   { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  threadDetail: { fontSize: 11, color: Colors.textTertiary, marginTop: 1 },
  lineTotal:    { fontSize: 13, fontWeight: '700', color: Colors.textPrimary, textAlign: 'right' },
  dimmed:       { color: Colors.textTertiary },

  // Material / price rows
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
  },
  priceLabel: { fontSize: 14, color: Colors.textSecondary },
  priceVal:   { fontSize: 14, fontWeight: '600', color: Colors.textPrimary },
  inputWrap:  { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: {
    width: 72,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 13,
    color: Colors.textPrimary,
    textAlign: 'right',
    backgroundColor: Colors.background,
  },
  suffix: { width: 46, fontSize: 11, color: Colors.textTertiary },

  // Backing
  backingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
  },
  checkboxWrap: { marginRight: 10 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkmark:      { color: Colors.surface, fontSize: 13, fontWeight: '700', lineHeight: 15 },
  backingMeta:    { flex: 1 },
  backingLabel:   { fontSize: 14, color: Colors.textSecondary },
  backingAuto:    { fontSize: 11, color: Colors.textTertiary, marginTop: 1 },

  // Subtotal
  subtotalRow:   { borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 4 },
  subtotalLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  subtotalValue: { fontSize: 13, fontWeight: '700', color: Colors.textPrimary },

  // Grand total
  grandTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 2,
    borderTopColor: Colors.primaryLight,
  },
  grandTotalLabel: { ...Typography.h4 },
  grandTotalValue: { fontSize: 28, fontWeight: '800', color: Colors.primary },

  // Notes
  notesInput: {
    fontSize: 14,
    color: Colors.textPrimary,
    minHeight: 64,
    paddingTop: 4,
  },

  // Action buttons
  actions:       { flexDirection: 'row', gap: 12, marginTop: Spacing.lg },
  actionBtn:     { flex: 1, paddingVertical: 16, borderRadius: Radius.md, alignItems: 'center', ...Shadows.sm },
  shareBtn:      { backgroundColor: Colors.textSecondary },
  saveBtn:       { backgroundColor: Colors.primary },
  saveBtnFlash:  { backgroundColor: Colors.success },
  actionBtnText: { fontSize: 15, fontWeight: '700', color: Colors.surface },
});

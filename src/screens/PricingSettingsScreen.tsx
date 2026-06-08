import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { loadPricing, savePricing } from '../estimator/PricingConfig';
import type { ThreadType } from '../types/estimator';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

interface DraftConfig {
  threadType: ThreadType;
  polyesterPricePerGram:  string;
  polyesterMetersPerGram: string;
  rayonPricePerGram:      string;
  rayonMetersPerGram:     string;
  wastePct:               string;
  beadPricePerPiece:      string;
  sequinPricePerPiece:    string;
  fabricPricePerCm2:      string;
  foamPricePerCm2:        string;
  backingPricePerCm2:     string;
}

export default function PricingSettingsScreen() {
  const [draft, setDraft]         = useState<DraftConfig | null>(null);
  const [saving, setSaving]       = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    loadPricing().then(p => {
      setDraft({
        threadType:              p.threadType,
        polyesterPricePerGram:   String(p.polyesterPricePerGram),
        polyesterMetersPerGram:  String(p.polyesterMetersPerGram),
        rayonPricePerGram:       String(p.rayonPricePerGram),
        rayonMetersPerGram:      String(p.rayonMetersPerGram),
        wastePct:                String(Math.round(p.wasteFactor * 100)),
        beadPricePerPiece:       String(p.beadPricePerPiece),
        sequinPricePerPiece:     String(p.sequinPricePerPiece),
        fabricPricePerCm2:       String(p.fabricPricePerCm2),
        foamPricePerCm2:         String(p.foamPricePerCm2),
        backingPricePerCm2:      String(p.backingPricePerCm2),
      });
    });
  }, []);

  function set(field: keyof DraftConfig, value: string) {
    setDraft(prev => prev ? { ...prev, [field]: value } : prev);
  }

  async function handleSave() {
    if (!draft) { return; }
    setSaving(true);
    try {
      await savePricing({
        threadType:             draft.threadType,
        polyesterPricePerGram:  parseFloatOr(draft.polyesterPricePerGram, 1.5),
        polyesterMetersPerGram: parseFloatOr(draft.polyesterMetersPerGram, 130),
        rayonPricePerGram:      parseFloatOr(draft.rayonPricePerGram, 2.0),
        rayonMetersPerGram:     parseFloatOr(draft.rayonMetersPerGram, 110),
        wasteFactor:            parseFloatOr(draft.wastePct, 15) / 100,
        beadPricePerPiece:      parseFloatOr(draft.beadPricePerPiece, 0.5),
        sequinPricePerPiece:    parseFloatOr(draft.sequinPricePerPiece, 0.3),
        fabricPricePerCm2:      parseFloatOr(draft.fabricPricePerCm2, 0.8),
        foamPricePerCm2:        parseFloatOr(draft.foamPricePerCm2, 0.6),
        backingPricePerCm2:     parseFloatOr(draft.backingPricePerCm2, 0.2),
      });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  if (!draft) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* ── Default thread type ──────────────────────────── */}
        <SectionLabel title="Default Thread Type" />
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <ToggleBtn label="Polyester" active={draft.threadType === 'polyester'} onPress={() => set('threadType', 'polyester')} />
            <ToggleBtn label="Rayon"     active={draft.threadType === 'rayon'}     onPress={() => set('threadType', 'rayon')} />
          </View>
          <Text style={styles.hint}>Override per design on the estimator screen.</Text>
        </View>

        {/* ── Polyester ────────────────────────────────────── */}
        <SectionLabel title="Polyester Thread" />
        <View style={styles.card}>
          <PriceRow label="Price per gram"   suffix="₹/g"  value={draft.polyesterPricePerGram}  onChange={v => set('polyesterPricePerGram', v)} />
          <PriceRow label="Meters per gram"  suffix="m/g"  value={draft.polyesterMetersPerGram} onChange={v => set('polyesterMetersPerGram', v)} isLast />
        </View>

        {/* ── Rayon ────────────────────────────────────────── */}
        <SectionLabel title="Rayon Thread" />
        <View style={styles.card}>
          <PriceRow label="Price per gram"   suffix="₹/g"  value={draft.rayonPricePerGram}  onChange={v => set('rayonPricePerGram', v)} />
          <PriceRow label="Meters per gram"  suffix="m/g"  value={draft.rayonMetersPerGram} onChange={v => set('rayonMetersPerGram', v)} isLast />
        </View>

        {/* ── Waste factor ─────────────────────────────────── */}
        <SectionLabel title="Waste Factor" />
        <View style={styles.card}>
          <PriceRow label="Waste percentage" suffix="%"    value={draft.wastePct} onChange={v => set('wastePct', v)} isLast />
          <Text style={styles.hint}>
            Extra thread for tails, trims, and tension. 15% is a good default.
          </Text>
        </View>

        {/* ── Other materials ───────────────────────────────── */}
        <SectionLabel title="Other Materials" />
        <View style={styles.card}>
          <PriceRow label="Bead price"           suffix="₹/pc"  value={draft.beadPricePerPiece}    onChange={v => set('beadPricePerPiece', v)} />
          <PriceRow label="Sequin price"          suffix="₹/pc"  value={draft.sequinPricePerPiece}  onChange={v => set('sequinPricePerPiece', v)} />
          <PriceRow label="Fabric / patch"        suffix="₹/cm²" value={draft.fabricPricePerCm2}    onChange={v => set('fabricPricePerCm2', v)} />
          <PriceRow label="Foam (3D puff)"        suffix="₹/cm²" value={draft.foamPricePerCm2}      onChange={v => set('foamPricePerCm2', v)} />
          <PriceRow label="Backing / stabilizer"  suffix="₹/cm²" value={draft.backingPricePerCm2}   onChange={v => set('backingPricePerCm2', v)} isLast />
        </View>

        {/* ── Save button ───────────────────────────────────── */}
        <TouchableOpacity
          style={[styles.saveBtn, savedFlash && styles.saveBtnFlash]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.88}>
          {saving
            ? <ActivityIndicator color={Colors.surface} />
            : <Text style={styles.saveBtnText}>{savedFlash ? '✓  Saved!' : 'Save Settings'}</Text>
          }
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </KeyboardAvoidingView>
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

function PriceRow({
  label, suffix, value, onChange, isLast,
}: { label: string; suffix: string; value: string; onChange: (v: string) => void; isLast?: boolean }) {
  return (
    <View style={[styles.priceRow, isLast && styles.lastRow]}>
      <Text style={styles.priceLabel}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          selectTextOnFocus
        />
        <Text style={styles.suffix}>{suffix}</Text>
      </View>
    </View>
  );
}

function parseFloatOr(s: string, fallback: number): number {
  const n = parseFloat(s);
  return isNaN(n) ? fallback : n;
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md },
  center:  { flex: 1, justifyContent: 'center', alignItems: 'center' },

  sectionLabel: {
    ...Typography.label,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
    marginLeft: 2,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 4,
    ...Shadows.sm,
  },
  hint: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: 8,
    lineHeight: 16,
  },

  // Toggle
  toggleRow:           { flexDirection: 'row', gap: 10, marginBottom: 4 },
  toggleBtn:           { flex: 1, paddingVertical: 11, borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border, alignItems: 'center' },
  toggleBtnActive:     { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  toggleBtnText:       { fontSize: 14, color: Colors.textSecondary, fontWeight: '500' },
  toggleBtnTextActive: { color: Colors.primary, fontWeight: '700' },

  // Price rows
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
  },
  lastRow:   { borderBottomWidth: 0 },
  priceLabel:{ flex: 1, fontSize: 14, color: Colors.textSecondary },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: {
    width: 84,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 14,
    color: Colors.textPrimary,
    textAlign: 'right',
    backgroundColor: Colors.background,
  },
  suffix: { width: 48, fontSize: 12, color: Colors.textTertiary },

  // Save button
  saveBtn: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: Radius.md,
    alignItems: 'center',
    ...Shadows.md,
  },
  saveBtnFlash: { backgroundColor: Colors.success },
  saveBtnText:  { fontSize: 16, fontWeight: '700', color: Colors.surface },
});

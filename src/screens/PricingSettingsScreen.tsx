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

// All numeric fields are kept as strings while the user types.
// We only convert to numbers at save time.
interface DraftConfig {
  threadType: ThreadType;
  polyesterPricePerGram: string;
  polyesterMetersPerGram: string;
  rayonPricePerGram: string;
  rayonMetersPerGram: string;
  wastePct: string;           // user sees "15", we store 0.15
  beadPricePerPiece: string;
  sequinPricePerPiece: string;
  fabricPricePerCm2: string;
  foamPricePerCm2: string;
  backingPricePerCm2: string;
}

export default function PricingSettingsScreen() {
  const [draft, setDraft] = useState<DraftConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  // Load saved pricing on mount and populate draft strings
  useEffect(() => {
    loadPricing().then(p => {
      setDraft({
        threadType: p.threadType,
        polyesterPricePerGram:  String(p.polyesterPricePerGram),
        polyesterMetersPerGram: String(p.polyesterMetersPerGram),
        rayonPricePerGram:      String(p.rayonPricePerGram),
        rayonMetersPerGram:     String(p.rayonMetersPerGram),
        wastePct:               String(Math.round(p.wasteFactor * 100)),
        beadPricePerPiece:      String(p.beadPricePerPiece),
        sequinPricePerPiece:    String(p.sequinPricePerPiece),
        fabricPricePerCm2:      String(p.fabricPricePerCm2),
        foamPricePerCm2:        String(p.foamPricePerCm2),
        backingPricePerCm2:     String(p.backingPricePerCm2),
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
        threadType:              draft.threadType,
        polyesterPricePerGram:   parseFloatOr(draft.polyesterPricePerGram, 1.5),
        polyesterMetersPerGram:  parseFloatOr(draft.polyesterMetersPerGram, 130),
        rayonPricePerGram:       parseFloatOr(draft.rayonPricePerGram, 2.0),
        rayonMetersPerGram:      parseFloatOr(draft.rayonMetersPerGram, 110),
        wasteFactor:             parseFloatOr(draft.wastePct, 15) / 100,
        beadPricePerPiece:       parseFloatOr(draft.beadPricePerPiece, 0.5),
        sequinPricePerPiece:     parseFloatOr(draft.sequinPricePerPiece, 0.3),
        fabricPricePerCm2:       parseFloatOr(draft.fabricPricePerCm2, 0.8),
        foamPricePerCm2:         parseFloatOr(draft.foamPricePerCm2, 0.6),
        backingPricePerCm2:      parseFloatOr(draft.backingPricePerCm2, 0.2),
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
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">

        {/* Thread type toggle */}
        <SectionHeader title="Default Thread Type" />
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <ToggleButton
              label="Polyester"
              active={draft.threadType === 'polyester'}
              onPress={() => set('threadType', 'polyester')}
            />
            <ToggleButton
              label="Rayon"
              active={draft.threadType === 'rayon'}
              onPress={() => set('threadType', 'rayon')}
            />
          </View>
          <Text style={styles.hint}>
            You can override this per design on the estimator screen.
          </Text>
        </View>

        {/* Polyester */}
        <SectionHeader title="Polyester Thread" />
        <View style={styles.card}>
          <PriceRow
            label="Price per gram"
            suffix="₹/g"
            value={draft.polyesterPricePerGram}
            onChange={v => set('polyesterPricePerGram', v)}
          />
          <PriceRow
            label="Meters per gram"
            suffix="m/g"
            value={draft.polyesterMetersPerGram}
            onChange={v => set('polyesterMetersPerGram', v)}
          />
        </View>

        {/* Rayon */}
        <SectionHeader title="Rayon Thread" />
        <View style={styles.card}>
          <PriceRow
            label="Price per gram"
            suffix="₹/g"
            value={draft.rayonPricePerGram}
            onChange={v => set('rayonPricePerGram', v)}
          />
          <PriceRow
            label="Meters per gram"
            suffix="m/g"
            value={draft.rayonMetersPerGram}
            onChange={v => set('rayonMetersPerGram', v)}
          />
        </View>

        {/* Waste */}
        <SectionHeader title="Waste Factor" />
        <View style={styles.card}>
          <PriceRow
            label="Waste %"
            suffix="%"
            value={draft.wastePct}
            onChange={v => set('wastePct', v)}
          />
          <Text style={styles.hint}>
            Extra thread for tails, trims, and tension. 15% is a good default.
          </Text>
        </View>

        {/* Other materials */}
        <SectionHeader title="Other Materials" />
        <View style={styles.card}>
          <PriceRow
            label="Bead price"
            suffix="₹/piece"
            value={draft.beadPricePerPiece}
            onChange={v => set('beadPricePerPiece', v)}
          />
          <PriceRow
            label="Sequin price"
            suffix="₹/piece"
            value={draft.sequinPricePerPiece}
            onChange={v => set('sequinPricePerPiece', v)}
          />
          <PriceRow
            label="Fabric / patch"
            suffix="₹/cm²"
            value={draft.fabricPricePerCm2}
            onChange={v => set('fabricPricePerCm2', v)}
          />
          <PriceRow
            label="Foam (3D puff)"
            suffix="₹/cm²"
            value={draft.foamPricePerCm2}
            onChange={v => set('foamPricePerCm2', v)}
          />
          <PriceRow
            label="Backing / stabilizer"
            suffix="₹/cm²"
            value={draft.backingPricePerCm2}
            onChange={v => set('backingPricePerCm2', v)}
          />
        </View>

        <TouchableOpacity
          style={[styles.saveButton, savedFlash && styles.saveButtonFlash]}
          onPress={handleSave}
          disabled={saving}>
          {saving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.saveButtonText}>
                {savedFlash ? 'Saved!' : 'Save Settings'}
              </Text>
          }
        </TouchableOpacity>

        <View style={styles.bottomPad} />
      </ScrollView>
    </KeyboardAvoidingView>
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

function PriceRow({
  label, suffix, value, onChange,
}: { label: string; suffix: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={styles.priceRow}>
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseFloatOr(s: string, fallback: number): number {
  const n = parseFloat(s);
  return isNaN(n) ? fallback : n;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex:          { flex: 1, backgroundColor: '#f5f5f5' },
  content:       { padding: 16 },
  center:        { flex: 1, justifyContent: 'center', alignItems: 'center' },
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
  hint: {
    fontSize: 12,
    color: '#aaa',
    marginTop: 6,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#d1d5db',
    alignItems: 'center',
  },
  toggleBtnActive: {
    borderColor: '#2563eb',
    backgroundColor: '#eff6ff',
  },
  toggleBtnText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  toggleBtnTextActive: {
    color: '#2563eb',
    fontWeight: '700',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  priceLabel: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    width: 80,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 14,
    color: '#111827',
    textAlign: 'right',
    backgroundColor: '#f9fafb',
  },
  suffix: {
    width: 52,
    fontSize: 12,
    color: '#9ca3af',
  },
  saveButton: {
    marginTop: 24,
    backgroundColor: '#2563eb',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonFlash: {
    backgroundColor: '#16a34a',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  bottomPad: { height: 32 },
});

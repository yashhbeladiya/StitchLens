import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import Share from 'react-native-share';
import { loadJobs, deleteJob, exportJobsAsJson } from '../estimator/JobStore';
import type { JobRecord } from '../types/estimator';
import EmptyState from '../components/EmptyState';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

const THREAD_PALETTE = [
  '#e63946', '#457b9d', '#2a9d8f', '#e9c46a',
  '#f4a261', '#264653', '#8338ec', '#fb5607',
  '#06d6a0', '#118ab2',
];

export default function JobHistoryScreen() {
  const [jobs, setJobs]             = useState<JobRecord[]>([]);
  const [loading, setLoading]       = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setJobs(await loadJobs());
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  function toggleExpand(id: string) {
    setExpandedId(prev => (prev === id ? null : id));
  }

  function confirmDelete(job: JobRecord) {
    Alert.alert(
      'Delete job record?',
      `"${job.fileName}" on ${formatDate(job.date)}\n\nThis cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const updated = await deleteJob(job.id);
            setJobs(updated);
            if (expandedId === job.id) { setExpandedId(null); }
          },
        },
      ],
    );
  }

  async function handleExport() {
    const json = await exportJobsAsJson();
    try {
      await Share.open({
        message: json,
        title: 'StitchLens job records',
        filename: 'stitchlens_jobs.json',
        type: 'application/json',
      });
    } catch {
      // user dismissed
    }
  }

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading history…</Text>
      </View>
    );
  }

  // ── Empty state ────────────────────────────────────────────────────────────
  if (jobs.length === 0) {
    return (
      <View style={styles.centerFull}>
        <EmptyState
          variant="history"
          title="No saved jobs yet"
          subtitle={'Open a design, estimate its cost,\nthen tap "Save Job" to record it here.'}
        />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      {/* Summary banner */}
      <View style={styles.summaryBanner}>
        <Text style={styles.summaryText}>
          {jobs.length} saved {jobs.length === 1 ? 'record' : 'records'}
        </Text>
        <Text style={styles.summaryTotal}>
          Total: ₹{jobs.reduce((s, j) => s + j.estimate.totalWithMargin, 0).toFixed(2)}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {jobs.map(job => (
          <JobCard
            key={job.id}
            job={job}
            expanded={expandedId === job.id}
            onToggle={() => toggleExpand(job.id)}
            onDelete={() => confirmDelete(job)}
          />
        ))}
        <View style={{ height: 8 }} />
      </ScrollView>

      {/* Export bar */}
      <View style={styles.exportBar}>
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport} activeOpacity={0.8}>
          <Text style={styles.exportBtnText}>Export {jobs.length} records as JSON</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Job card ───────────────────────────────────────────────────────────────────

function JobCard({
  job, expanded, onToggle, onDelete,
}: {
  job: JobRecord;
  expanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { estimate } = job;
  // Build a tiny color swatch from thread estimates (use palette index as fallback)
  const swatches = estimate.threadEstimates.slice(0, 8).map(
    (_te, i) => THREAD_PALETTE[i % THREAD_PALETTE.length],
  );

  return (
    <View style={styles.card}>
      {/* Collapsed header */}
      <TouchableOpacity onPress={onToggle} activeOpacity={0.75}>
        <View style={styles.cardHeader}>
          {/* Left: color dots + name + date */}
          <View style={styles.cardLeft}>
            <View style={styles.swatchRow}>
              {swatches.map((color, i) => (
                <View key={i} style={[styles.swatch, { backgroundColor: color }]} />
              ))}
            </View>
            <Text style={styles.cardFileName} numberOfLines={1}>{job.fileName}</Text>
            <Text style={styles.cardDate}>{formatDate(job.date)}</Text>
            {job.notes ? <Text style={styles.cardNotes} numberOfLines={1}>{job.notes}</Text> : null}
          </View>

          {/* Right: price + chevron */}
          <View style={styles.cardRight}>
            <Text style={styles.cardTotal}>₹{estimate.totalWithMargin.toFixed(2)}</Text>
            {estimate.profitMarginPct > 0 && (
              <Text style={styles.cardMarginHint}>+{estimate.profitMarginPct}% margin</Text>
            )}
            <Text style={[styles.chevron, expanded && styles.chevronUp]}>▾</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Expanded detail */}
      {expanded && (
        <View style={styles.detail}>
          {/* Design snapshot */}
          <DetailSection label="Design" />
          <DetailRow label="Stitches"   value={job.stitchCount.toLocaleString()} />
          <DetailRow label="Colors"     value={String(job.colorCount)} />
          <DetailRow label="Dimensions" value={`${job.widthMm} × ${job.heightMm} mm`} />
          <DetailRow label="Thread"     value={job.pricingUsed.threadType === 'polyester' ? 'Polyester' : 'Rayon'} />

          {/* Thread costs */}
          <DetailSection label="Thread Cost" />
          {estimate.threadEstimates.map((te, i) => (
            <DetailRow
              key={te.colorIndex}
              label={
                <View style={styles.detailThreadLabel}>
                  <View style={[styles.detailSwatch, { backgroundColor: THREAD_PALETTE[i % THREAD_PALETTE.length] }]} />
                  <Text style={styles.detailLabelText}>Thread {te.colorIndex + 1}</Text>
                </View>
              }
              value={`${te.grams.toFixed(1)} g → ₹${te.cost.toFixed(2)}`}
            />
          ))}
          <DetailRow label="Thread total" value={`₹${estimate.threadTotal.toFixed(2)}`} bold />

          {/* Materials */}
          {estimate.materials.length > 0 && (
            <>
              <DetailSection label="Materials" />
              {estimate.materials.map(m => (
                <DetailRow key={m.kind} label={m.label} value={`${m.quantity.toFixed(1)} ${m.unit} → ₹${m.lineTotal.toFixed(2)}`} />
              ))}
              <DetailRow label="Materials total" value={`₹${estimate.materialsTotal.toFixed(2)}`} bold />
            </>
          )}

          {/* Totals */}
          <DetailSection label="Total" />
          <DetailRow label="Grand total" value={`₹${estimate.grandTotal.toFixed(2)}`} bold />
          {estimate.profitMarginPct > 0 && (
            <DetailRow label={`+ ${estimate.profitMarginPct}% margin`} value={`₹${estimate.totalWithMargin.toFixed(2)}`} bold />
          )}

          {/* Delete */}
          <TouchableOpacity style={styles.deleteBtn} onPress={onDelete} activeOpacity={0.8}>
            <Text style={styles.deleteBtnText}>Delete this record</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ── Small helpers ──────────────────────────────────────────────────────────────

function DetailSection({ label }: { label: string }) {
  return <Text style={styles.detailSection}>{label}</Text>;
}

function DetailRow({
  label, value, bold = false,
}: {
  label: string | React.ReactNode;
  value: string;
  bold?: boolean;
}) {
  return (
    <View style={styles.detailRow}>
      {typeof label === 'string'
        ? <Text style={[styles.detailLabel, bold && styles.bold]}>{label}</Text>
        : label
      }
      <Text style={[styles.detailValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  }) + ', ' + d.toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit',
  });
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex:        { flex: 1, backgroundColor: Colors.background },
  content:     { padding: 12 },
  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  centerFull:  { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  loadingText: { marginTop: Spacing.sm, ...Typography.bodySmall },

  // Summary banner
  summaryBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  summaryText:  { ...Typography.bodySmall, fontWeight: '600' as const },
  summaryTotal: { fontSize: 15, fontWeight: '700', color: Colors.primary },

  // Job card
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    marginBottom: 10,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  cardHeader:   { flexDirection: 'row', padding: 14, alignItems: 'flex-start' },
  cardLeft:     { flex: 1, marginRight: 8 },

  swatchRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 3, marginBottom: 6 },
  swatch:       { width: 10, height: 10, borderRadius: 5, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },

  cardFileName: { fontSize: 14, fontWeight: '700', color: Colors.textPrimary },
  cardDate:     { fontSize: 11, color: Colors.textTertiary, marginTop: 2 },
  cardNotes:    { fontSize: 12, color: Colors.textSecondary, marginTop: 3, fontStyle: 'italic' },

  cardRight:      { alignItems: 'flex-end' },
  cardTotal:      { fontSize: 20, fontWeight: '800', color: Colors.primary },
  cardMarginHint: { fontSize: 11, color: Colors.textTertiary, marginTop: 1 },
  chevron:        { fontSize: 14, color: Colors.textTertiary, marginTop: 6 },
  chevronUp:      { transform: [{ rotate: '180deg' }] },

  // Expanded detail
  detail: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  detailSection: {
    ...Typography.label,
    marginTop: 12,
    marginBottom: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
  },
  detailLabel:     { fontSize: 12, color: Colors.textSecondary, flex: 1 },
  detailLabelText: { fontSize: 12, color: Colors.textSecondary },
  detailValue:     { fontSize: 12, color: Colors.textPrimary, fontWeight: '500', textAlign: 'right' },
  bold:            { fontWeight: '700', color: Colors.textPrimary, fontSize: 13 },

  detailThreadLabel: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 6 },
  detailSwatch:      { width: 10, height: 10, borderRadius: 5 },

  // Delete button
  deleteBtn: {
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.errorLight,
    alignItems: 'center',
    backgroundColor: '#FFF5F5',
  },
  deleteBtnText: { color: Colors.error, fontSize: 13, fontWeight: '600' },

  // Export bar
  exportBar: {
    padding: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  exportBtn: {
    backgroundColor: Colors.background,
    paddingVertical: 14,
    borderRadius: Radius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  exportBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
});

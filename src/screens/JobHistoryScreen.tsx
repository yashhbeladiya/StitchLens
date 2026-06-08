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

export default function JobHistoryScreen() {
  const [jobs, setJobs]       = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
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
      // user dismissed share sheet
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  if (jobs.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>No saved jobs yet</Text>
        <Text style={styles.emptySubtitle}>
          Open a design, estimate its cost, and tap "Save Job".
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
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
        <View style={styles.bottomPad} />
      </ScrollView>

      {/* Export button — fixed at bottom */}
      <View style={styles.exportBar}>
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
          <Text style={styles.exportBtnText}>
            Export all {jobs.length} records as JSON
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── Job card ─────────────────────────────────────────────────────────────────

function JobCard({
  job, expanded, onToggle, onDelete,
}: {
  job: JobRecord;
  expanded: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { estimate } = job;

  return (
    <View style={styles.card}>
      {/* Collapsed header — always visible */}
      <TouchableOpacity onPress={onToggle} activeOpacity={0.7}>
        <View style={styles.cardHeader}>
          <View style={styles.cardMeta}>
            <Text style={styles.cardFileName} numberOfLines={1}>{job.fileName}</Text>
            <Text style={styles.cardDate}>{formatDate(job.date)}</Text>
            {job.notes ? <Text style={styles.cardNotes} numberOfLines={1}>{job.notes}</Text> : null}
          </View>
          <View style={styles.cardRight}>
            <Text style={styles.cardTotal}>₹{estimate.totalWithMargin.toFixed(2)}</Text>
            {estimate.profitMarginPct > 0 && (
              <Text style={styles.cardMarginHint}>+{estimate.profitMarginPct}% margin</Text>
            )}
            <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Expanded detail */}
      {expanded && (
        <View style={styles.detail}>
          {/* Design snapshot */}
          <Row label="Stitches"     value={job.stitchCount.toLocaleString()} />
          <Row label="Colors"       value={String(job.colorCount)} />
          <Row label="Dimensions"   value={`${job.widthMm} × ${job.heightMm} mm`} />
          <Row label="Thread type"  value={job.pricingUsed.threadType === 'polyester' ? 'Polyester' : 'Rayon'} />

          <Divider label="Thread" />
          {estimate.threadEstimates.map(te => (
            <Row
              key={te.colorIndex}
              label={`Color ${te.colorIndex + 1}`}
              value={`${te.grams.toFixed(1)} g → ₹${te.cost.toFixed(2)}`}
            />
          ))}
          <Row label="Thread total" value={`₹${estimate.threadTotal.toFixed(2)}`} bold />

          {estimate.materials.length > 0 && (
            <>
              <Divider label="Materials" />
              {estimate.materials.map(m => (
                <Row
                  key={m.kind}
                  label={m.label}
                  value={`${m.quantity.toFixed(1)} ${m.unit} → ₹${m.lineTotal.toFixed(2)}`}
                />
              ))}
              <Row label="Materials total" value={`₹${estimate.materialsTotal.toFixed(2)}`} bold />
            </>
          )}

          <Divider label="Total" />
          <Row label="Grand total" value={`₹${estimate.grandTotal.toFixed(2)}`} bold />
          {estimate.profitMarginPct > 0 && (
            <Row
              label={`+ ${estimate.profitMarginPct}% margin`}
              value={`₹${estimate.totalWithMargin.toFixed(2)}`}
              bold
            />
          )}

          <TouchableOpacity style={styles.deleteBtn} onPress={onDelete}>
            <Text style={styles.deleteBtnText}>Delete this record</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// ─── Small shared components ──────────────────────────────────────────────────

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.bold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

function Divider({ label }: { label: string }) {
  return <Text style={styles.dividerLabel}>{label}</Text>;
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  }) + ', ' + d.toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit',
  });
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex:    { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 12 },
  center:  { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },

  emptyTitle:    { fontSize: 18, fontWeight: '600', color: '#374151', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#9ca3af', textAlign: 'center' },

  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    marginBottom: 10,
    overflow: 'hidden',
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    padding: 14,
    alignItems: 'flex-start',
  },
  cardMeta:     { flex: 1, marginRight: 8 },
  cardFileName: { fontSize: 15, fontWeight: '600', color: '#111827' },
  cardDate:     { fontSize: 12, color: '#9ca3af', marginTop: 3 },
  cardNotes:    { fontSize: 12, color: '#6b7280', marginTop: 3, fontStyle: 'italic' },
  cardRight:    { alignItems: 'flex-end' },
  cardTotal:    { fontSize: 18, fontWeight: '800', color: '#2563eb' },
  cardMarginHint: { fontSize: 11, color: '#9ca3af', marginTop: 1 },
  chevron:      { fontSize: 10, color: '#9ca3af', marginTop: 6 },

  detail: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f3f4f6',
  },
  rowLabel: { fontSize: 13, color: '#6b7280', flex: 1 },
  rowValue:  { fontSize: 13, color: '#111827', fontWeight: '500', textAlign: 'right' },
  bold:      { fontWeight: '700', color: '#111827' },

  dividerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 4,
  },

  deleteBtn: {
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fca5a5',
    alignItems: 'center',
  },
  deleteBtnText: { color: '#dc2626', fontSize: 13, fontWeight: '600' },

  exportBar: {
    padding: 12,
    backgroundColor: '#fff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e7eb',
  },
  exportBtn: {
    backgroundColor: '#f3f4f6',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  exportBtnText: { fontSize: 14, fontWeight: '600', color: '#374151' },

  bottomPad: { height: 8 },
});

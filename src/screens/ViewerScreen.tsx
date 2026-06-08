import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  type LayoutChangeEvent,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import RNFS from 'react-native-fs';
import { parseDst } from '../parsers/dstParser';
import { parsePes } from '../parsers/pesParser';
import { parseJef } from '../parsers/jefParser';
import { parseVp3 } from '../parsers/vp3Parser';
import { parseXxx } from '../parsers/xxxParser';
import { parseSew } from '../parsers/sewParser';
import { parseHus } from '../parsers/husParser';
import type { DstParseResult } from '../parsers/dstParser';
import StitchCanvas from '../components/StitchCanvas';
import { saveRecentFile, makeRecentFileId } from '../store/RecentFilesStore';
import { generateThumbnail } from '../utils/ThumbnailGenerator';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

type ViewerRouteProp = RouteProp<RootStackParamList, 'Viewer'>;
type ViewerNavProp  = StackNavigationProp<RootStackParamList, 'Viewer'>;

const THREAD_PALETTE = [
  '#e63946', '#457b9d', '#2a9d8f', '#e9c46a',
  '#f4a261', '#264653', '#8338ec', '#fb5607',
  '#06d6a0', '#118ab2',
];

// Decode base64 without relying on atob (Hermes can silently truncate on line breaks)
function decodeBase64(b64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) { lookup[chars.charCodeAt(i)] = i; }
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const byteLen = Math.floor(clean.length * 3 / 4);
  const out = new Uint8Array(byteLen);
  let j = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const rem = clean.length - i;
    const a = lookup[clean.charCodeAt(i)] ?? 0;
    const b = lookup[clean.charCodeAt(i + 1)] ?? 0;
    const c = rem > 2 ? (lookup[clean.charCodeAt(i + 2)] ?? 0) : 0;
    const d = rem > 3 ? (lookup[clean.charCodeAt(i + 3)] ?? 0) : 0;
    if (j < out.length) { out[j++] = (a << 2) | (b >> 4); }
    if (rem > 2 && j < out.length) { out[j++] = ((b & 0xf) << 4) | (c >> 2); }
    if (rem > 3 && j < out.length) { out[j++] = ((c & 0x3) << 6) | d; }
  }
  return out.slice(0, j);
}

export default function ViewerScreen() {
  const route = useRoute<ViewerRouteProp>();
  const navigation = useNavigation<ViewerNavProp>();
  const { fileName, fileUri } = route.params;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DstParseResult | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    async function loadAndParse() {
      try {
        setLoading(true);
        setError(null);
        const base64 = await RNFS.readFile(fileUri, 'base64');
        const bytes = decodeBase64(base64);
        const ext = fileName.toLowerCase().split('.').pop() ?? '';
        let parsed: DstParseResult;
        if (ext === 'pes')      { parsed = parsePes(bytes); }
        else if (ext === 'jef') { parsed = parseJef(bytes); }
        else if (ext === 'vp3') { parsed = parseVp3(bytes); }
        else if (ext === 'xxx') { parsed = parseXxx(bytes); }
        else if (ext === 'sew') { parsed = parseSew(bytes); }
        else if (ext === 'hus') { parsed = parseHus(bytes); }
        else                    { parsed = parseDst(bytes); }

        // Build color list the same way the estimator does
        const colors = parsed.threads.map(
          (t, i) => t.hexColor ?? THREAD_PALETTE[i % THREAD_PALETTE.length],
        );

        // Generate PNG thumbnail then persist to recent files.
        // Both run after parsing so they don't delay showing the viewer.
        const fileId = makeRecentFileId();
        generateThumbnail(fileId, parsed.threads, colors).then(thumbnailPath => {
          saveRecentFile(
            fileId,
            fileName,
            fileUri,
            parsed.metadata.stitchCount,
            parsed.threads.length,
            parsed.metadata.widthMm,
            parsed.metadata.heightMm,
            colors,
            thumbnailPath,
          );
        });

        setResult(parsed);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    }
    loadAndParse();
  }, [fileUri, fileName]);

  function onCanvasLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    setCanvasSize({ width, height });
  }

  // ── Loading state ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.centerFull}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingTitle}>Reading file…</Text>
          <Text style={styles.loadingFileName} numberOfLines={2}>{fileName}</Text>
        </View>
      </View>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────────

  if (error) {
    return (
      <View style={styles.centerFull}>
        <View style={styles.errorCard}>
          <Text style={styles.errorIcon}>⚠</Text>
          <Text style={styles.errorTitle}>Could not read file</Text>
          <Text style={styles.errorMsg}>{error}</Text>
          <TouchableOpacity
            style={styles.errorBackBtn}
            onPress={() => navigation.goBack()}>
            <Text style={styles.errorBackBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (!result) { return null; }

  const { metadata, threads } = result;
  const threadColors = threads.map((t, i) => t.hexColor ?? THREAD_PALETTE[i % THREAD_PALETTE.length]);

  return (
    <View style={styles.screen}>

      {/* ── Canvas ──────────────────────────────────────────────────────── */}
      <View style={styles.canvasWrapper} onLayout={onCanvasLayout}>
        {canvasSize.width > 0 && (
          <StitchCanvas
            threads={threads}
            width={canvasSize.width}
            height={canvasSize.height}
          />
        )}
        {/* Gesture hint overlay */}
        <View style={styles.gestureHint} pointerEvents="none">
          <Text style={styles.gestureHintText}>Pinch to zoom · Double-tap to reset</Text>
        </View>
      </View>

      {/* ── Estimate CTA ────────────────────────────────────────────────── */}
      <TouchableOpacity
        style={styles.estimateBtn}
        onPress={() => navigation.navigate('Estimator', { fileName, threads, metadata })}
        activeOpacity={0.88}>
        <Text style={styles.estimateBtnText}>Estimate Cost</Text>
        <Text style={styles.estimateBtnArrow}>›</Text>
      </TouchableOpacity>

      {/* ── Metadata panel ──────────────────────────────────────────────── */}
      <ScrollView
        style={styles.metaScroll}
        contentContainerStyle={styles.metaContent}
        showsVerticalScrollIndicator={false}>

        {/* File name chip */}
        <View style={styles.fileNameRow}>
          <View style={styles.fileExt}>
            <Text style={styles.fileExtText}>
              {fileName.split('.').pop()?.toUpperCase() ?? 'EMB'}
            </Text>
          </View>
          <Text style={styles.fileNameText} numberOfLines={1}>{fileName}</Text>
        </View>

        {/* Stats cards row */}
        <View style={styles.statsRow}>
          <StatChip label="Stitches" value={metadata.stitchCount.toLocaleString()} />
          <StatChip label="Colors"   value={String(threads.length)} />
          <StatChip label="Jumps"    value={String(metadata.jumpCount)} />
        </View>

        {/* Design info card */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Design Info</Text>
          {metadata.designName ? <InfoRow label="Name"   value={metadata.designName} /> : null}
          <InfoRow label="Width"   value={`${metadata.widthMm} mm`} />
          <InfoRow label="Height"  value={`${metadata.heightMm} mm`} />
          <InfoRow label="Changes" value={String(metadata.colorChangeCount)} isLast />
        </View>

        {/* Thread breakdown card */}
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Thread Breakdown</Text>
          {threads.map((thread, i) => (
            <View key={thread.colorIndex} style={[styles.threadRow, i === threads.length - 1 && styles.lastRow]}>
              {/* Large color swatch circle */}
              <View style={[styles.threadSwatch, { backgroundColor: threadColors[i] }]} />
              <View style={styles.threadInfo}>
                <Text style={styles.threadName}>Thread {thread.colorIndex + 1}</Text>
                <Text style={styles.threadStitches}>
                  {thread.stitches.length.toLocaleString()} stitches
                </Text>
              </View>
              {/* Color hex chip */}
              <View style={[styles.hexChip, { borderColor: threadColors[i] }]}>
                <Text style={[styles.hexChipText, { color: threadColors[i] }]}>
                  {threadColors[i].toUpperCase()}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={{ height: Spacing.md }} />
      </ScrollView>
    </View>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statChip}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function InfoRow({ label, value, isLast }: { label: string; value: string; isLast?: boolean }) {
  return (
    <View style={[styles.infoRow, isLast && styles.lastRow]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Loading / Error states
  centerFull: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: Spacing.lg,
  },
  loadingCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    width: '100%',
    ...Shadows.md,
  },
  loadingTitle: {
    ...Typography.h3,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  loadingFileName: {
    ...Typography.caption,
    textAlign: 'center',
    maxWidth: 220,
  },
  errorCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    width: '100%',
    ...Shadows.md,
  },
  errorIcon: { fontSize: 36, marginBottom: Spacing.sm },
  errorTitle: {
    ...Typography.h3,
    marginBottom: Spacing.sm,
    color: Colors.error,
  },
  errorMsg: {
    ...Typography.bodySmall,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  errorBackBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 12,
    borderRadius: Radius.md,
  },
  errorBackBtnText: {
    ...Typography.h4,
    color: Colors.surface,
  },

  // Canvas
  canvasWrapper: {
    flex: 1,
    margin: 12,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    ...Shadows.md,
  },
  gestureHint: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  gestureHintText: {
    fontSize: 10,
    color: Colors.textTertiary,
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },

  // Estimate button
  estimateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 12,
    marginBottom: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    borderRadius: Radius.md,
    gap: 4,
    ...Shadows.sm,
  },
  estimateBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.surface,
  },
  estimateBtnArrow: {
    fontSize: 20,
    color: Colors.surface,
    lineHeight: 22,
    fontWeight: '300',
  },

  // Metadata panel
  metaScroll: {
    maxHeight: 300,
    flexShrink: 1,
  },
  metaContent: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },

  // File name row
  fileNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  fileExt: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  fileExtText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.5,
  },
  fileNameText: {
    flex: 1,
    ...Typography.h4,
  },

  // Stats chips
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  statChip: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 10,
    alignItems: 'center',
    ...Shadows.sm,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.primary,
  },
  statLabel: {
    ...Typography.caption,
    marginTop: 2,
  },

  // Info card
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 8,
    ...Shadows.sm,
  },
  cardLabel: {
    ...Typography.label,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },

  // Thread row
  threadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
    gap: 10,
  },
  threadSwatch: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  threadInfo: { flex: 1 },
  threadName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  threadStitches: {
    fontSize: 11,
    color: Colors.textTertiary,
    marginTop: 1,
  },
  hexChip: {
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  hexChipText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

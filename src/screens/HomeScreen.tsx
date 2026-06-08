import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  Dimensions,
  StatusBar,
  Image,
} from 'react-native';
import { pick, types } from '@react-native-documents/picker';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { loadRecentFiles } from '../store/RecentFilesStore';
import type { RecentFile } from '../store/RecentFilesStore';
import AppLogo from '../components/AppLogo';
import EmptyState from '../components/EmptyState';
import { SkeletonCard } from '../components/Skeleton';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

type HomeNavProp = StackNavigationProp<RootStackParamList, 'Home'>;

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_H_PADDING = Spacing.md;
const CARD_GAP = 10;
const CARD_WIDTH = (SCREEN_WIDTH - GRID_H_PADDING * 2 - CARD_GAP) / 2;
const THUMB_HEIGHT = 110;

export default function HomeScreen() {
  const navigation = useNavigation<HomeNavProp>();
  const [picking, setPicking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recent, setRecent] = useState<RecentFile[]>([]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadRecentFiles().then(files => {
        setRecent(files);
        setLoading(false);
      });
    }, []),
  );

  async function handlePickFile() {
    setPicking(true);
    try {
      const [file] = await pick({ type: [types.allFiles] });
      if (file.uri && file.name) {
        navigation.navigate('Viewer', { fileUri: file.uri, fileName: file.name });
      }
    } catch {
      // user cancelled
    } finally {
      setPicking(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.surface} />

      {/* ── Top header bar ───────────────────────────────────── */}
      <View style={styles.header}>
        <AppLogo size={34} showText={true} />
        <View style={styles.headerRight}>
          <IconPill label="History" onPress={() => navigation.navigate('JobHistory')} />
          <IconPill label="Pricing" onPress={() => navigation.navigate('PricingSettings')} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* ── Open file hero card ──────────────────────────── */}
        <TouchableOpacity
          style={styles.openCard}
          onPress={handlePickFile}
          disabled={picking}
          activeOpacity={0.86}>
          <View style={styles.openCardIcon}>
            {picking
              ? <ActivityIndicator color={Colors.surface} size="small" />
              : <Text style={styles.openCardPlus}>+</Text>
            }
          </View>
          <View style={styles.openCardBody}>
            <Text style={styles.openCardTitle}>Open Embroidery File</Text>
            <Text style={styles.openCardSub}>DST · PES · JEF · VP3 · XXX · SEW · HUS</Text>
          </View>
          <Text style={styles.openCardChevron}>›</Text>
        </TouchableOpacity>

        {/* ── Recent designs ───────────────────────────────── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Designs</Text>
          {recent.length > 0 && (
            <Text style={styles.sectionCount}>{recent.length}</Text>
          )}
        </View>

        {loading ? (
          <View style={styles.grid}>
            {[0, 1, 2, 3].map(i => (
              <SkeletonCard key={i} cardWidth={CARD_WIDTH} />
            ))}
          </View>
        ) : recent.length === 0 ? (
          <EmptyState
            variant="files"
            title="No designs yet"
            subtitle="Open an embroidery file above. Your recent designs will appear here with thumbnail previews."
          />
        ) : (
          <View style={styles.grid}>
            {recent.map(file => (
              <DesignCard
                key={file.id}
                file={file}
                onPress={() => navigation.navigate('Viewer', { fileUri: file.fileUri, fileName: file.fileName })}
              />
            ))}
          </View>
        )}

        {/* ── Format badge strip ───────────────────────────── */}
        <View style={styles.formatStrip}>
          {['DST', 'PES', 'JEF', 'VP3', 'XXX', 'SEW', 'HUS'].map(fmt => (
            <View key={fmt} style={styles.formatBadge}>
              <Text style={styles.formatBadgeText}>{fmt}</Text>
            </View>
          ))}
        </View>

        <View style={styles.bottomPad} />
      </ScrollView>
    </View>
  );
}

// ── Design card ────────────────────────────────────────────────────────────────

function DesignCard({ file, onPress }: { file: RecentFile; onPress: () => void }) {
  const date = new Date(file.openedAt);
  const dateStr = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  return (
    <TouchableOpacity style={[styles.card, { width: CARD_WIDTH }]} onPress={onPress} activeOpacity={0.82}>
      {/* Thumbnail — real PNG rendered from stitch data */}
      <View style={styles.cardThumb}>
        {file.thumbnailPath ? (
          <Image
            source={{ uri: `file://${file.thumbnailPath}` }}
            style={styles.cardThumbImage}
            resizeMode="contain"
          />
        ) : (
          <View style={styles.cardThumbPlaceholder}>
            <Text style={styles.cardThumbPlaceholderText}>Open to generate preview</Text>
          </View>
        )}
      </View>

      {/* Thread color dots */}
      <View style={styles.colorDots}>
        {file.threadColors.slice(0, 7).map((color, i) => (
          <View key={i} style={[styles.colorDot, { backgroundColor: color }]} />
        ))}
        {file.threadColors.length > 7 && (
          <Text style={styles.colorMore}>+{file.threadColors.length - 7}</Text>
        )}
      </View>

      {/* File name */}
      <Text style={styles.cardName} numberOfLines={2}>{file.fileName}</Text>

      {/* Metadata row */}
      <Text style={styles.cardMeta} numberOfLines={1}>
        {file.stitchCount.toLocaleString()} st · {file.widthMm}×{file.heightMm}mm
      </Text>

      {/* Date */}
      <Text style={styles.cardDate}>{dateStr}</Text>
    </TouchableOpacity>
  );
}

// ── Small pill button ──────────────────────────────────────────────────────────

function IconPill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.pill} onPress={onPress} activeOpacity={0.75}>
      <Text style={styles.pillText}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    ...Shadows.sm,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.primaryLight,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.md },

  // Open file card
  openCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.md,
  },
  openCardIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  openCardPlus: {
    fontSize: 28,
    color: Colors.surface,
    lineHeight: 32,
    fontWeight: '300',
  },
  openCardBody: { flex: 1 },
  openCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.surface,
    marginBottom: 2,
  },
  openCardSub: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.75)',
    letterSpacing: 0.3,
  },
  openCardChevron: {
    fontSize: 24,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '300',
  },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: 8,
  },
  sectionTitle: {
    ...Typography.h4,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.surface,
    backgroundColor: Colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },

  // Grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
    marginBottom: Spacing.lg,
  },

  // Design card
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 12,
    ...Shadows.sm,
  },
  cardThumb: {
    borderRadius: Radius.md,
    overflow: 'hidden',
    marginBottom: 10,
    backgroundColor: Colors.background,
    height: THUMB_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardThumbImage: {
    width: '100%',
    height: THUMB_HEIGHT,
    borderRadius: Radius.md,
  },
  cardThumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardThumbPlaceholderText: {
    fontSize: 11,
    color: Colors.textTertiary,
  },
  colorDots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 8,
    alignItems: 'center',
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  colorMore: {
    fontSize: 10,
    color: Colors.textTertiary,
    fontWeight: '600',
  },
  cardName: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 3,
    lineHeight: 17,
  },
  cardMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 3,
  },
  cardDate: {
    fontSize: 10,
    color: Colors.textTertiary,
  },

  // Format badge strip
  formatStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
  },
  formatBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  formatBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    letterSpacing: 0.5,
  },

  bottomPad: { height: 32 },
});

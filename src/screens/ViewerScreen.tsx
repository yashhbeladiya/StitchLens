import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import RNFS from 'react-native-fs';
import { parseDst } from '../parsers/dstParser';
import type { DstParseResult } from '../parsers/dstParser';
import type { RootStackParamList } from '../navigation/AppNavigator';
import StitchCanvas from '../components/StitchCanvas';

type ViewerRouteProp = RouteProp<RootStackParamList, 'Viewer'>;

export default function ViewerScreen() {
  const route = useRoute<ViewerRouteProp>();
  const { fileName, fileUri } = route.params;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DstParseResult | null>(null);

  useEffect(() => {
    async function loadAndParse() {
      try {
        setLoading(true);
        setError(null);

        // Read the file as a base64 string — RNFS handles content:// URIs on Android
        const base64 = await RNFS.readFile(fileUri, 'base64');

        // Convert base64 → raw bytes (Uint8Array)
        // atob() decodes base64 to a binary string; charCodeAt gets each byte value
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        setResult(parseDst(bytes));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not read file');
      } finally {
        setLoading(false);
      }
    }

    loadAndParse();
  }, [fileUri]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Reading file…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Error: {error}</Text>
      </View>
    );
  }

  if (!result) {
    return null;
  }

  const { metadata, threads } = result;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Text style={styles.fileName}>{fileName}</Text>

      <StitchCanvas threads={result.threads} />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Design Info</Text>
        {metadata.designName ? (
          <Row label="Name" value={metadata.designName} />
        ) : null}
        <Row label="Stitches" value={metadata.stitchCount.toLocaleString()} />
        <Row label="Colour changes" value={String(metadata.colorChangeCount)} />
        <Row label="Jumps" value={String(metadata.jumpCount)} />
        <Row label="Width" value={`${metadata.widthMm} mm`} />
        <Row label="Height" value={`${metadata.heightMm} mm`} />
        <Row label="Colours (parsed)" value={String(threads.length)} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Thread Breakdown</Text>
        {threads.map(thread => (
          <Row
            key={thread.colorIndex}
            label={`Thread ${thread.colorIndex + 1}`}
            value={`${thread.stitches.length.toLocaleString()} stitches`}
          />
        ))}
      </View>
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: '#666',
    fontSize: 16,
  },
  errorText: {
    color: '#dc2626',
    fontSize: 15,
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    padding: 16,
  },
  fileName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  rowLabel: {
    fontSize: 15,
    color: '#444',
  },
  rowValue: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1a1a1a',
  },
});

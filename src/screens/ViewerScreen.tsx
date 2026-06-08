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

type ViewerRouteProp = RouteProp<RootStackParamList, 'Viewer'>;
type ViewerNavProp  = StackNavigationProp<RootStackParamList, 'Viewer'>;

// Decode a base64 string to Uint8Array without relying on atob, which can
// silently truncate in some Hermes builds when the input contains line breaks.
function decodeBase64(b64: string): Uint8Array {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) { lookup[chars.charCodeAt(i)] = i; }
  // strip whitespace and = padding so we can handle partial last groups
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

  // onLayout gives us the real pixel size of the canvas container after it renders.
  // We start at {0,0} and only render StitchCanvas once the dimensions are known.
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    async function loadAndParse() {
      try {
        setLoading(true);
        setError(null);
        const base64 = await RNFS.readFile(fileUri, 'base64');
        const bytes = decodeBase64(base64);
        console.log(`[StitchLens] ${fileName}: ${bytes.length} bytes, first4=0x${[...bytes.slice(0,4)].map(b=>b.toString(16).padStart(2,'0')).join('')}`);
        const ext = fileName.toLowerCase().split('.').pop() ?? '';
        let parsed: DstParseResult;
        if (ext === 'pes')      { parsed = parsePes(bytes); }
        else if (ext === 'jef') { parsed = parseJef(bytes); }
        else if (ext === 'vp3') { parsed = parseVp3(bytes); }
        else if (ext === 'xxx') { parsed = parseXxx(bytes); }
        else if (ext === 'sew') { parsed = parseSew(bytes); }
        else if (ext === 'hus') { parsed = parseHus(bytes); }
        else                    { parsed = parseDst(bytes); }
        console.log(`[StitchLens] parsed: ${parsed.metadata.stitchCount} stitches, ${parsed.threads.length} threads`);
        setResult(parsed);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error('[StitchLens] error:', msg);
        setError(msg);
      } finally {
        setLoading(false);
      }
    }
    loadAndParse();
  }, [fileUri]);

  function onCanvasLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    setCanvasSize({ width, height });
  }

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

  if (!result) { return null; }

  const { metadata, threads } = result;

  return (
    // flex: 1 makes this View fill the whole screen (minus the navigation header)
    <View style={styles.screen}>

      {/* Canvas section — flex: 1 so it expands to fill whatever space remains above metadata */}
      <View style={styles.canvasWrapper} onLayout={onCanvasLayout}>
        {canvasSize.width > 0 && (
          <StitchCanvas
            threads={threads}
            width={canvasSize.width}
            height={canvasSize.height}
          />
        )}
      </View>

      {/* Hint bar */}
      <View style={styles.hint}>
        <Text style={styles.hintText}>Pinch to zoom · Double-tap to reset</Text>
      </View>

      {/* Estimate Cost button */}
      <TouchableOpacity
        style={styles.estimateBtn}
        onPress={() => navigation.navigate('Estimator', { fileName, threads, metadata })}>
        <Text style={styles.estimateBtnText}>Estimate Cost</Text>
      </TouchableOpacity>

      {/* Metadata section — fixed max height, scrollable */}
      <ScrollView style={styles.metaScroll} contentContainerStyle={styles.metaContent}>
        <Text style={styles.fileName}>{fileName}</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Design Info</Text>
          {metadata.designName ? <Row label="Name" value={metadata.designName} /> : null}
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
    </View>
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
  screen: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  canvasWrapper: {
    flex: 1,          // fills all space above the metadata panel
    margin: 12,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#fff',
    elevation: 2,     // Android drop shadow
  },
  hint: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  hintText: {
    fontSize: 11,
    color: '#999',
    letterSpacing: 0.3,
  },
  metaScroll: {
    maxHeight: 260,   // metadata panel never taller than 260dp; shrinks if screen is small
    flexShrink: 1,
  },
  metaContent: {
    padding: 12,
    paddingTop: 4,
  },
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
  fileName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  rowLabel: { fontSize: 14, color: '#444' },
  rowValue: { fontSize: 14, fontWeight: '500', color: '#1a1a1a' },
  estimateBtn: {
    marginHorizontal: 12,
    marginBottom: 8,
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  estimateBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});

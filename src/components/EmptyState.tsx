import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Rect, Line, Path, Ellipse } from 'react-native-svg';
import { Colors, Typography, Spacing } from '../theme';

type Variant = 'files' | 'history';

interface Props {
  variant: Variant;
  title: string;
  subtitle: string;
}

function FilesIllustration() {
  return (
    <Svg width={160} height={130} viewBox="0 0 160 130">
      {/* Background folder (right, slightly behind) */}
      <Rect x={88} y={22} width={52} height={68} rx={7} fill="#F0F0FF" />
      <Rect x={88} y={14} width={26} height={12} rx={5} fill="#DDD6FE" />

      {/* Background folder (left) */}
      <Rect x={20} y={32} width={52} height={64} rx={7} fill="#EEF2FF" />
      <Rect x={20} y={24} width={26} height={12} rx={5} fill="#C7D2FE" />

      {/* Embroidery hoop - outer ring */}
      <Circle cx={80} cy={65} r={36} fill="none" stroke="#4F46E5" strokeWidth={3} />
      {/* Hoop connector screw */}
      <Rect x={77} y={29} width={6} height={9} rx={3} fill="#4F46E5" />

      {/* Hoop - inner decorative ring */}
      <Circle cx={80} cy={65} r={28} fill="#EEF2FF" stroke="#818CF8" strokeWidth={1} />

      {/* Cross-stitch X inside hoop */}
      <Line x1={63} y1={48} x2={97} y2={82} stroke="#A5B4FC" strokeWidth={1.8} />
      <Line x1={97} y1={48} x2={63} y2={82} stroke="#A5B4FC" strokeWidth={1.8} />

      {/* Center "open file" plus circle */}
      <Circle cx={80} cy={65} r={16} fill="#4F46E5" />
      <Line x1={80} y1={57} x2={80} y2={73} stroke="white" strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={72} y1={65} x2={88} y2={65} stroke="white" strokeWidth={2.5} strokeLinecap="round" />

      {/* Decorative thread dots */}
      <Circle cx={38} cy={20} r={3} fill="#F59E0B" />
      <Circle cx={122} cy={28} r={3} fill="#F59E0B" />
      <Circle cx={130} cy={85} r={2} fill="#C7D2FE" />
      <Circle cx={25} cy={90} r={2} fill="#A5B4FC" />
    </Svg>
  );
}

function HistoryIllustration() {
  return (
    <Svg width={160} height={130} viewBox="0 0 160 130">
      {/* Outer glow circle */}
      <Circle cx={80} cy={65} r={48} fill="#EEF2FF" />

      {/* Clock face */}
      <Circle cx={80} cy={65} r={36} fill="white" stroke="#C7D2FE" strokeWidth={2} />

      {/* Tick marks */}
      <Line x1={80} y1={31} x2={80} y2={38} stroke="#A5B4FC" strokeWidth={2} strokeLinecap="round" />
      <Line x1={80} y1={92} x2={80} y2={99} stroke="#A5B4FC" strokeWidth={2} strokeLinecap="round" />
      <Line x1={46} y1={65} x2={39} y2={65} stroke="#A5B4FC" strokeWidth={2} strokeLinecap="round" />
      <Line x1={114} y1={65} x2={121} y2={65} stroke="#A5B4FC" strokeWidth={2} strokeLinecap="round" />

      {/* Hour hand */}
      <Line x1={80} y1={65} x2={80} y2={44} stroke="#4F46E5" strokeWidth={2.8} strokeLinecap="round" />
      {/* Minute hand */}
      <Line x1={80} y1={65} x2={97} y2={74} stroke="#6366F1" strokeWidth={2.2} strokeLinecap="round" />

      {/* Center dot */}
      <Circle cx={80} cy={65} r={4} fill="#4F46E5" />

      {/* Decorative receipt-like card behind clock */}
      <Rect x={20} y={95} width={50} height={28} rx={5} fill="#EEF2FF" stroke="#DDD6FE" strokeWidth={1} />
      <Line x1={27} y1={104} x2={63} y2={104} stroke="#A5B4FC" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={27} y1={111} x2={55} y2={111} stroke="#C7D2FE" strokeWidth={1.5} strokeLinecap="round" />

      {/* Golden accent dots */}
      <Circle cx={128} cy={30} r={5} fill="#FEF3C7" stroke="#F59E0B" strokeWidth={1.5} />
      <Circle cx={138} cy={55} r={3} fill="#EEF2FF" stroke="#818CF8" strokeWidth={1} />
      <Circle cx={30} cy={36} r={3} fill="#FEF3C7" stroke="#F59E0B" strokeWidth={1} />
    </Svg>
  );
}

export default function EmptyState({ variant, title, subtitle }: Props) {
  return (
    <View style={styles.container}>
      {variant === 'files' ? <FilesIllustration /> : <HistoryIllustration />}
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  title: {
    ...Typography.h3,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.bodySmall,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 260,
    color: Colors.textTertiary,
  },
});

import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View, type TextStyle } from 'react-native';

export type StatCardTone = 'primary' | 'danger' | 'neutral' | 'warning' | 'success' | 'default';

interface Props {
  title: string;
  value: number | string;
  subtitle?: string;
  icon?: React.ReactNode;
  onPress?: () => void;
  tone?: StatCardTone;
}

const VALUE_COLORS: Record<StatCardTone, string> = {
  primary: '#2F4AA6',
  danger: '#DC2626',
  warning: '#B45309',
  success: '#16A34A',
  neutral: '#111827',
  default: '#111827',
};

const iosValueStyle: TextStyle | undefined =
  Platform.OS === 'ios' ? { fontVariant: ['tabular-nums'] } : undefined;

export default function StatCard({
  title,
  value,
  subtitle,
  icon,
  onPress,
  tone = 'neutral',
}: Props) {
  const valueColor = VALUE_COLORS[tone] ?? VALUE_COLORS.neutral;

  const content = (
    <>
      <View style={styles.headerRow}>
        <Text
          style={styles.title}
          numberOfLines={1}
          adjustsFontSizeToFit={Platform.OS === 'ios'}
          minimumFontScale={Platform.OS === 'ios' ? 0.85 : undefined}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {title}
        </Text>
        {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
      </View>
      <Text
        style={[styles.value, { color: valueColor }, iosValueStyle]}
        numberOfLines={1}
        adjustsFontSizeToFit={Platform.OS === 'ios'}
        minimumFontScale={Platform.OS === 'ios' ? 0.7 : undefined}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
      >
        {value}
      </Text>
      {subtitle ? (
        <Text
          style={[styles.subtitle, tone === 'danger' && styles.dangerSubtitle]}
          numberOfLines={1}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {subtitle}
        </Text>
      ) : null}
    </>
  );

  return onPress ? (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value}`}
    >
      {content}
    </TouchableOpacity>
  ) : (
    <View style={styles.card}>{content}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48%',
    flexGrow: 1,
    minHeight: 88,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    marginTop: 6,
  },
  subtitle: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  dangerSubtitle: {
    color: '#DC2626',
  },
});

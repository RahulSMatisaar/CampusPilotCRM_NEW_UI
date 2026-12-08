import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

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
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
      </View>
      <Text style={[styles.value, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
      {subtitle ? (
        <Text
          style={[styles.subtitle, tone === 'danger' && styles.dangerSubtitle]}
          numberOfLines={1}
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

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface Props {
  title: string;
  value: number | string;
  subtitle: string;
  onPress?: () => void;
  tone?: 'default' | 'danger';
}

export default function StatCard({ title, value, subtitle, onPress, tone = 'default' }: Props) {
  const content = (
    <>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.value}>{value}</Text>
      <Text style={[styles.subtitle, tone === 'danger' && styles.dangerSubtitle]} numberOfLines={1}>{subtitle}</Text>
    </>
  );
  return onPress ? (
    <TouchableOpacity activeOpacity={0.75} onPress={onPress} style={styles.card}>{content}</TouchableOpacity>
  ) : <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: { width: '48%', flexGrow: 1, minHeight: 70, backgroundColor: '#FFFFFF', borderColor: '#DDE3EE', borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 9, justifyContent: 'center' },
  title: { color: '#5D6A83', fontSize: 10, marginBottom: 3 },
  value: { color: '#17233B', fontSize: 20, lineHeight: 23, fontWeight: '800' },
  subtitle: { color: '#536580', fontSize: 9, marginTop: 2 },
  dangerSubtitle: { color: '#D92D20' },
});

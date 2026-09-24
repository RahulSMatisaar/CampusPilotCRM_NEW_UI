import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface Props {
  title: string;
  value: string;
  change?: string;
}

export default function AnalyticsCard({ title, value, change }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.value}>{value}</Text>
      {change ? <Text style={styles.change}>{change}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minHeight: 108,
    backgroundColor: '#EEF0FF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  title: {
    fontSize: 10,
    color: '#747A89',
    marginBottom: 5,
  },
  value: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    color: '#252A36',
  },
  change: {
    marginTop: 4,
    fontSize: 9,
    fontWeight: '700',
    color: '#55A67A',
  },
});

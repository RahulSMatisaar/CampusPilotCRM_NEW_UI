import React, { useState } from 'react';
import { ScrollView, Pressable, Text, StyleSheet, View } from 'react-native';

const periods = ['Today', 'Week', 'Month', 'Quarter'];
const counselors = ['All', 'Rohan Kapoor', 'Zoya Ali', 'Karan'];

export default function AnalyticsFilters() {
  const [period, setPeriod] = useState('Month');
  const [counselor, setCounselor] = useState('All');

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {periods.map(item => (
          <Pressable
            key={item}
            onPress={() => setPeriod(item)}
            style={[styles.period, period === item && styles.periodActive]}
          >
            <Text style={[styles.periodText, period === item && styles.periodTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.counselorRow}>
        {counselors.map(item => (
          <Pressable
            key={item}
            onPress={() => setCounselor(item)}
            style={[styles.chip, counselor === item && styles.chipActive]}
          >
            <Text style={[styles.chipText, counselor === item && styles.chipTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 7,
    paddingBottom: 6,
  },
  row: {
    paddingHorizontal: 12,
    gap: 7,
  },
  period: {
    height: 34,
    paddingHorizontal: 15,
    borderRadius: 17,
    justifyContent: 'center',
  },
  periodActive: {
    backgroundColor: '#596AF0',
  },
  periodText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#5E6471',
  },
  periodTextActive: {
    color: '#FFFFFF',
  },
  counselorRow: {
    paddingHorizontal: 12,
    paddingTop: 7,
    paddingBottom: 6,
    gap: 7,
  },
  chip: {
    height: 30,
    paddingHorizontal: 13,
    borderRadius: 15,
    backgroundColor: '#F1F2F6',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: '#596AF0',
  },
  chipText: {
    fontSize: 10,
    color: '#5E6471',
    fontWeight: '500',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});

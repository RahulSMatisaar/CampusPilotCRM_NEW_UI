import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function CounselorFilter() {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Performance</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#303542',
  },
});

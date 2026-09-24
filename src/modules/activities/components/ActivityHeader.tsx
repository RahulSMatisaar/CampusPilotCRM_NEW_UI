import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function ActivityHeader() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>My Follow-ups</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 56,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#20232B',
  },
});

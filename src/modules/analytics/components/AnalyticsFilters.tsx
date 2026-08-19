import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

export default function AnalyticsFilters() {
  return (
    <View style={styles.container}>
      <Text>
        Filters
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    margin: 12,
    padding: 16,
    borderRadius: 12,
  },
});
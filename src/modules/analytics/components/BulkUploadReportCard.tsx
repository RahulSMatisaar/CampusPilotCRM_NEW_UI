import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

export default function BulkUploadReportCard() {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>
        Bulk Upload Report
      </Text>

      <Text>
        Uploaded: 120
      </Text>

      <Text>
        Success: 112
      </Text>

      <Text>
        Failed: 8
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    margin: 12,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
  },

  title: {
    fontWeight: '700',
    marginBottom: 12,
  },
});
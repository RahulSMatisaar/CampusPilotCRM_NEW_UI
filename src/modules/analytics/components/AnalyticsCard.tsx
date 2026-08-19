import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

interface Props {
  title: string;
  value: string;
}

export default function AnalyticsCard({
  title,
  value,
}: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.value}>
        {value}
      </Text>

      <Text style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    margin: 6,
    elevation: 2,
  },

  value: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FF8A3D',
  },

  title: {
    marginTop: 8,
    color: '#6B7280',
  },
});
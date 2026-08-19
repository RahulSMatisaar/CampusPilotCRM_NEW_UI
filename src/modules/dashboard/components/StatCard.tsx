import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

interface Props {
  title: string;
  value: string;
  change: string;
}

export default function StatCard({
  title,
  value,
  change,
}: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.value}>
          {value}
        </Text>

        <Text style={styles.change}>
          {change}
        </Text>
      </View>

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
    margin: 6,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    elevation: 3,
  },

  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  value: {
  fontSize: 26,
  fontWeight: '700',
  color: '#111827',
},

  change: {
    color: '#10B981',
    fontWeight: '600',
    fontSize: 13,
  },

  title: {
    marginTop: 8,
    fontSize: 14,
    color: '#6B7280',
  },
});
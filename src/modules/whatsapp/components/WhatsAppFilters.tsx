import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

export default function WhatsAppFilters() {
  return (
    <View style={styles.container}>
      <View style={styles.filterCard}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>✓</Text>
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.title}>
            All Conversations
          </Text>

          <Text style={styles.subtitle}>
            View all WhatsApp conversations
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F7F8FA',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },

  filterCard: {
    backgroundColor: '#FFFFFF',
    minHeight: 58,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEF0F3',
  },

  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#16865A',
  },

  textContainer: {
    marginLeft: 11,
    flex: 1,
  },

  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },

  subtitle: {
    marginTop: 2,
    fontSize: 11,
    color: '#8A93A1',
  },
});
// src/modules/whatsapp/components/WhatsAppFilters.tsx

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function WhatsAppFilters() {
  return (
    <View style={styles.container}>
      <Text>All Conversations</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    padding: 12,
  },
});
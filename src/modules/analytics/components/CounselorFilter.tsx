import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

export default function CounselorFilter() {
  return (
    <View style={styles.container}>
      <Text>
        Counselor Filter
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
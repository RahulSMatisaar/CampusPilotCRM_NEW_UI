import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

interface Props {
  name?: string;
}

export default function CallerAvatar({
  name,
}: Props) {
  const initial =
    name?.trim()?.charAt(0)?.toUpperCase() || '?';

  return (
    <View style={styles.container}>
      <Text style={styles.initial}>
        {initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FF8A3D',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },

  initial: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
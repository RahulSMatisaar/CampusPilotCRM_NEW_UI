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
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#596AF0',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },

  initial: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
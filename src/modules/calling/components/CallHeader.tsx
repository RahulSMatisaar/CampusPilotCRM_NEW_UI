import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import CallerAvatar from './CallerAvatar';

interface Props {
  phone: string;
  name?: string;
  onClose: () => void;
}

export default function CallHeader({
  phone,
  name,
  onClose,
}: Props) {
  return (
    <View style={styles.container}>

      <TouchableOpacity
        style={styles.closeButton}
        onPress={onClose}
        activeOpacity={0.7}
        hitSlop={8}
      >
        <MaterialIcons
          name="close"
          size={20}
          color="#858A98"
        />
      </TouchableOpacity>

      <CallerAvatar name={name} />

      <Text style={styles.title}>
        New Caller
      </Text>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingTop: 4,
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
  },

  closeButton: {
    position: 'absolute',
    top: 4,
    right: 12,
    zIndex: 1,
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F3F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  title: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '700',
    color: '#252A3A',
  },
});
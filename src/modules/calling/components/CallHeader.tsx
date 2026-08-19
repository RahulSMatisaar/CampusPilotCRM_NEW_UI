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
      >
        <MaterialIcons
          name="close"
          size={22}
          color="#64748B"
        />
      </TouchableOpacity>

      <CallerAvatar
        name={name}
      />

      <Text style={styles.title}>
       New Caller
      </Text>

      

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
  },

  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 1,
  },

  title: {
    marginTop: 14,
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },

 
});
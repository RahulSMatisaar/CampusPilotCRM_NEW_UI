import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  label: string;
  value?: string;
  required?: boolean;
  onPress?: () => void;
}

export default function LeadDropdown({
  label,
  value,
  required = false,
  onPress,
}: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>

      <TouchableOpacity
        style={styles.dropdown}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <Text
          style={[
            styles.placeholder,
            value && styles.value,
          ]}
        >
          {value || 'Select'}
        </Text>

        <MaterialIcons
          name="keyboard-arrow-down"
          size={22}
          color="#64748B"
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },

  required: {
    color: '#EF4444',
  },

  dropdown: {
    height: 50,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  placeholder: {
    color: '#94A3B8',
    fontSize: 14,
  },

  value: {
    color: '#111827',
  },
});
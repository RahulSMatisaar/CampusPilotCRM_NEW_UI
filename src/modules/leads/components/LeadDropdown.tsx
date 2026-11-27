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
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  error?: string | null;
  /** Locked field: shows the value, cannot be changed. */
  disabled?: boolean;
}

export default function LeadDropdown({
  label,
  value,
  placeholder = 'Select',
  required = false,
  disabled = false,
  onPress,
  error,
  disabled = false,
}: Props) {
  return (
    <View style={styles.container}>

      <Text style={styles.label}>
        {label}

        {required && (
          <Text style={styles.required}>
            {' '}*
          </Text>
        )}
      </Text>

      <TouchableOpacity
        style={[
          styles.dropdown,
          value &&
            styles.dropdownWithValue,
          disabled && styles.dropdownDisabled,
          error && styles.dropdownError,
          disabled && styles.dropdownDisabled,
        ]}
        onPress={onPress}
        activeOpacity={0.75}
        disabled={disabled}
      >

        <Text
          style={[
            styles.placeholder,
            value &&
              styles.value,
          ]}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>

        <View style={styles.arrowContainer}>
          <MaterialIcons
            name={disabled ? 'lock' : 'keyboard-arrow-down'}
            size={disabled ? 16 : 20}
            color={
              disabled
                ? '#8A949A'
                : value
                  ? '#128C7E'
                  : '#7A858B'
            }
          />
        </View>

      </TouchableOpacity>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },

  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F5A60',
    marginBottom: 6,
  },

  required: {
    color: '#E05252',
  },

  dropdown: {
    minHeight: 46,

    backgroundColor: '#F8FAFB',

    borderWidth: 1,
    borderColor: '#E3E8EA',

    borderRadius: 12,

    paddingLeft: 12,
    paddingRight: 7,

    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  dropdownWithValue: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE5E3',
  },

  dropdownDisabled: {
    backgroundColor: '#F1F4F5',
    opacity: 0.72,
  },

  dropdownError: {
    borderColor: '#E05252',
    backgroundColor: '#FFF7F7',
  },

  dropdownDisabled: {
    backgroundColor: '#EEF1F3',
    borderColor: '#E3E8EA',
  },

  errorText: {
    marginTop: 5,
    fontSize: 10.5,
    color: '#E05252',
    fontWeight: '600',
  },

  placeholder: {
    flex: 1,
    color: '#A0A9AE',
    fontSize: 13,
  },

  value: {
    color: '#172126',
    fontWeight: '600',
  },

  arrowContainer: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F0F4F3',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});
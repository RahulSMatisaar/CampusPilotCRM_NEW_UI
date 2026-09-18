import React, {
  useState,
} from 'react';

import {
  View,
  Text,
  TextInput,
  StyleSheet,
} from 'react-native';

interface Props {
  label: string;
  placeholder?: string;
  multiline?: boolean;
  value?: string;
  onChangeText?: (
    text: string,
  ) => void;
  editable?: boolean;
}

export default function LeadTextField({
  label,
  placeholder,
  multiline = false,
  value,
  onChangeText,
  editable = true,
}: Props) {
  const [focused, setFocused] =
    useState(false);

  return (
    <View style={styles.container}>

      <Text style={styles.label}>
        {label}
      </Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        multiline={multiline}
        editable={editable}
        onFocus={() =>
          setFocused(true)
        }
        onBlur={() =>
          setFocused(false)
        }
        style={[
          styles.input,

          focused &&
            styles.focusedInput,

          !editable &&
            styles.disabledInput,

          multiline &&
            styles.multilineInput,
        ]}
        placeholderTextColor="#A0A9AE"
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 13,
  },

  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F5A60',
    marginBottom: 6,
  },

  input: {
    minHeight: 46,

    backgroundColor: '#F8FAFB',

    borderWidth: 1,
    borderColor: '#E3E8EA',

    borderRadius: 12,

    paddingHorizontal: 12,

    color: '#172126',
    fontSize: 13,
  },

  focusedInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#65BFA2',

    shadowColor: '#128C7E',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.06,
    shadowRadius: 3,
  },

  multilineInput: {
    minHeight: 100,

    textAlignVertical: 'top',

    paddingTop: 12,
    paddingBottom: 12,
  },

  disabledInput: {
    backgroundColor: '#F1F3F4',

    color: '#7B858A',

    borderColor: '#E5E8E9',
  },
});
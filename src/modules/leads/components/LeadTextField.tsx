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
        placeholderTextColor="#A0A4B1"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 11,
  },

  label: {
    fontSize: 10,
    fontWeight: '600',

    color: '#555B6B',

    marginBottom: 6,
  },

  input: {
    minHeight: 43,

    backgroundColor: '#F9FAFC',

    borderWidth: 1,
    borderColor: '#E3E5EC',

    borderRadius: 9,

    paddingHorizontal: 11,

    color: '#292E3E',
    fontSize: 11,
  },

  focusedInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#AAB3FF',
  },

  multilineInput: {
    minHeight: 95,

    textAlignVertical: 'top',

    paddingTop: 11,
    paddingBottom: 11,
  },

  disabledInput: {
    backgroundColor: '#F2F3F6',

    color: '#777D8C',

    borderColor: '#E7E8ED',
  },
});
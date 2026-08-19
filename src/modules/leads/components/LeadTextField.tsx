import React from 'react';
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
  onChangeText?: (text: string) => void;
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
  style={[
    styles.input,
    !editable && styles.disabledInput,
    multiline && styles.multilineInput,
  ]}
  placeholderTextColor="#94A3B8"
/>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 1,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },

  input: {
    height: 50,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  multilineInput: {
  height: 120,
  textAlignVertical: 'top',
  paddingTop: 12,
},
disabledInput: {
  backgroundColor: '#F8FAFC',
  color: '#64748B',
},
});
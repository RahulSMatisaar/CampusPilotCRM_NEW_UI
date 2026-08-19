import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onSearch: () => void;
}

export default function LeadSearchBar({
  value,
  onChangeText,
  onSearch,
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.container,
        focused && styles.containerFocused,
      ]}
    >
      {!focused && (
        <MaterialIcons
          name="search"
          size={20}
          color="#94A3B8"
          style={styles.leftIcon}
        />
      )}

      <TextInput
        placeholder="Search Name, Email or Phone"
        placeholderTextColor="#94A3B8"
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        onSubmitEditing={onSearch}
      />

      {focused && (
        <TouchableOpacity
          onPress={onSearch}
        >
          <MaterialIcons
            name="search"
            size={22}
            color="#FF8A3D"
          />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
    paddingHorizontal: 14,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  containerFocused: {
    borderColor: '#FF8A3D',
  },

  leftIcon: {
    marginRight: 10,
  },

  input: {
    flex: 1,
    fontSize: 14,
  },
});
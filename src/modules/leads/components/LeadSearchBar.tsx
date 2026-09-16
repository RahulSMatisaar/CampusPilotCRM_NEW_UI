import React, {
  useState,
} from 'react';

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
  const [focused, setFocused] =
    useState(false);

  return (
    <View
      style={[
        styles.container,
        focused &&
          styles.containerFocused,
      ]}
    >
      <MaterialIcons
        name="search"
        size={18}
        color={
          focused
            ? '#596AF0'
            : '#9095A3'
        }
        style={styles.leftIcon}
      />

      <TextInput
        placeholder="Search name, email or phone"
        placeholderTextColor="#9A9EAB"
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
        onFocus={() =>
          setFocused(true)
        }
        onBlur={() =>
          setFocused(false)
        }
        returnKeyType="search"
        onSubmitEditing={onSearch}
      />

      {value.length > 0 && (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onSearch}
          style={styles.searchButton}
        >
          <MaterialIcons
            name="arrow-forward"
            size={16}
            color="#FFFFFF"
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
    marginTop: 3,
    marginBottom: 8,

    paddingLeft: 12,
    paddingRight: 6,

    height: 43,

    borderRadius: 10,

    borderWidth: 1,
    borderColor: '#E5E7ED',
  },

  containerFocused: {
    borderColor: '#AEB7FF',
  },

  leftIcon: {
    marginRight: 7,
  },

  input: {
    flex: 1,

    height: '100%',

    fontSize: 11,
    color: '#282D3D',

    paddingVertical: 0,
  },

  searchButton: {
    width: 31,
    height: 31,

    borderRadius: 8,

    backgroundColor: '#596AF0',

    alignItems: 'center',
    justifyContent: 'center',
  },
});
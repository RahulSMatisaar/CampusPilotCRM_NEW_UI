import React, {
  useState,
  useRef,
  useEffect,
} from 'react';

import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
  Platform,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onSearch: (searchTerm?: string) => void;
  onClear?: () => void;
  placeholder?: string;
  autoSearchDelay?: number;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function LeadSearchBar({
  value,
  onChangeText,
  onSearch,
  onClear,
  placeholder = 'Search name, email or phone',
  autoSearchDelay = 300,
  loading = false,
  style,
}: Props) {
  const [focused, setFocused] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleChangeText = (text: string) => {
    onChangeText(text);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    // If input is cleared to empty, reset search immediately
    if (text.trim().length === 0) {
      if (onClear) {
        onClear();
      } else {
        onSearch('');
      }
      return;
    }

    // Auto-search after delay as user types (starts at 2 chars to avoid slow 1-char full-table scans)
    if (autoSearchDelay > 0 && text.trim().length >= 2) {
      debounceTimerRef.current = setTimeout(() => {
        onSearch(text.trim());
      }, autoSearchDelay);
    }
  };

  const handleManualSearch = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onSearch(value.trim());
  };

  const handleClear = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    onChangeText('');
    if (onClear) {
      onClear();
    } else {
      onSearch('');
    }
  };

  return (
    <View
      style={[
        styles.container,
        focused && styles.containerFocused,
        style,
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleManualSearch}
        hitSlop={
          Platform.OS === 'ios'
            ? { top: 12, bottom: 12, left: 12, right: 8 }
            : { top: 8, bottom: 8, left: 8, right: 8 }
        }
        accessibilityRole="button"
        accessibilityLabel="Search leads"
      >
        <MaterialIcons
          name="search"
          size={18}
          color={focused ? '#596AF0' : '#9095A3'}
          style={styles.leftIcon}
        />
      </TouchableOpacity>

      <TextInput
        placeholder={placeholder}
        placeholderTextColor="#9A9EAB"
        value={value}
        onChangeText={handleChangeText}
        style={styles.input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        returnKeyType="search"
        onSubmitEditing={handleManualSearch}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={Platform.OS === 'ios' ? false : undefined}
        clearButtonMode={Platform.OS === 'ios' ? 'never' : undefined}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        accessibilityLabel={placeholder}
      />

      {value.length > 0 && (
        <View style={styles.actionsContainer}>
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={handleClear}
            style={styles.clearButton}
            hitSlop={
              Platform.OS === 'ios'
                ? { top: 10, bottom: 10, left: 10, right: 6 }
                : { top: 8, bottom: 8, left: 8, right: 8 }
            }
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <MaterialIcons
              name="close"
              size={18}
              color="#9A9EAB"
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleManualSearch}
            style={styles.searchButton}
            hitSlop={
              Platform.OS === 'ios'
                ? { top: 8, bottom: 8, left: 6, right: 8 }
                : { top: 6, bottom: 6, left: 6, right: 6 }
            }
            accessibilityRole="button"
            accessibilityLabel="Submit search"
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <MaterialIcons
                name="arrow-forward"
                size={16}
                color="#FFFFFF"
              />
            )}
          </TouchableOpacity>
        </View>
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

    height: Platform.OS === 'ios' ? 44 : 43,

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

    fontSize: 12,
    color: '#282D3D',

    paddingVertical: 0,
  },

  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  clearButton: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchButton: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
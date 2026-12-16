import React from 'react';

import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  page: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

export default function LeadPagination({
  page,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPrevious,
  onNext,
}: Props) {
  return (
    <View style={styles.container}>
      <TouchableOpacity
        disabled={!hasPreviousPage}
        onPress={onPrevious}
        activeOpacity={0.7}
        hitSlop={
          Platform.OS === 'ios'
            ? { top: 8, bottom: 8, left: 10, right: 10 }
            : undefined
        }
        accessibilityRole="button"
        accessibilityLabel="Previous page"
        style={[
          styles.iconButton,
          !hasPreviousPage &&
            styles.disabledButton,
        ]}
      >
        <MaterialIcons
          name="chevron-left"
          size={20}
          color={
            hasPreviousPage
              ? '#596AF0'
              : '#B6BAC5'
          }
        />
      </TouchableOpacity>

      <View style={styles.pageInfo}>
        <Text
          style={styles.pageText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Page {page}
        </Text>

        <Text
          style={styles.totalText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          of {totalPages || 1}
        </Text>
      </View>

      <TouchableOpacity
        disabled={!hasNextPage}
        onPress={onNext}
        activeOpacity={0.7}
        hitSlop={
          Platform.OS === 'ios'
            ? { top: 8, bottom: 8, left: 10, right: 10 }
            : undefined
        }
        accessibilityRole="button"
        accessibilityLabel="Next page"
        style={[
          styles.iconButton,
          !hasNextPage &&
            styles.disabledButton,
        ]}
      >
        <MaterialIcons
          name="chevron-right"
          size={20}
          color={
            hasNextPage
              ? '#596AF0'
              : '#B6BAC5'
          }
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 2,
    marginBottom: 14,

    minHeight: 45,

    paddingHorizontal: 7,
    paddingVertical: 6,

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    backgroundColor: '#FFFFFF',

    borderRadius: 11,

    borderWidth: 1,
    borderColor: '#E7E9EF',
  },

  iconButton: {
    width: 32,
    height: 32,

    borderRadius: 8,

    backgroundColor: '#EEF0FF',

    justifyContent: 'center',
    alignItems: 'center',
  },

  disabledButton: {
    backgroundColor: '#F3F4F7',
  },

  pageInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  pageText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#333848',
  },

  totalText: {
    fontSize: 9.5,
    color: '#858A98',
    marginLeft: 4,
  },
});
import React, { memo } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';

import { QUICK_DATE_RANGES } from '../constants/quickRanges';
import { QuickDateRangesProps } from '../types/calendar.types';

const QuickDateRanges = ({
  selectedRangeId,
  onSelectRange,
}: QuickDateRangesProps) => {
  const isIos = Platform.OS === 'ios';
  const iosPillHitSlop = isIos
    ? { top: 4, bottom: 4, left: 2, right: 2 }
    : undefined;

  return (
    <FlatList
      horizontal
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
      keyboardShouldPersistTaps={isIos ? 'handled' : undefined}
      data={QUICK_DATE_RANGES}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => {
        const selected =
          item.id === selectedRangeId;

        return (
          <Pressable
            hitSlop={iosPillHitSlop}
            accessibilityRole={isIos ? 'button' : undefined}
            accessibilityState={isIos ? { selected } : undefined}
            style={[
              styles.button,
              selected &&
                styles.selectedButton,
            ]}
            onPress={() =>
              onSelectRange(
                item.id,
                item.getRange(),
              )
            }
          >
            <Text
              style={[
                styles.label,
                selected &&
                  styles.selectedLabel,
              ]}
              maxFontSizeMultiplier={isIos ? 1.2 : undefined}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      }}
    />
  );
};

export default memo(QuickDateRanges);

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },

  button: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },

  selectedButton: {
    backgroundColor: '#2563EB',
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },

  selectedLabel: {
    color: '#FFFFFF',
  },
});
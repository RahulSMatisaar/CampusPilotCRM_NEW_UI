import React, { memo } from 'react';
import {
  FlatList,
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
  return (
    <FlatList
      horizontal
      showsHorizontalScrollIndicator={false}
      data={QUICK_DATE_RANGES}
      keyExtractor={item => item.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => {
        const selected =
          item.id === selectedRangeId;

        return (
          <Pressable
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
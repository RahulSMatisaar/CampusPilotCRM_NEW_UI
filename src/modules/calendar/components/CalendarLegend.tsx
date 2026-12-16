import React, { memo } from 'react';

import {
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CalendarLegendProps } from '../types/calendar.types';

const DEFAULT_ITEMS = [
  {
    id: 'today',
    label: 'Today',
    color: '#2563EB',
  },
  {
    id: 'followup',
    label: 'Follow-up',
    color: '#10B981',
  },
  {
    id: 'meeting',
    label: 'Meeting',
    color: '#8B5CF6',
  },
  {
    id: 'admission',
    label: 'Admission',
    color: '#F59E0B',
  },
  {
    id: 'task',
    label: 'Task',
    color: '#EF4444',
  },
  {
    id: 'reminder',
    label: 'Reminder',
    color: '#06B6D4',
  },
];

const CalendarLegend = ({
  items = DEFAULT_ITEMS,
}: CalendarLegendProps) => {
  return (
    <View style={styles.container}>
      {items.map(item => (
        <View
          key={item.id}
          style={styles.item}
        >
          <View
            style={[
              styles.dot,
              {
                backgroundColor: item.color,
              },
            ]}
          />

          <Text
            style={[
              styles.label,
              Platform.OS === 'ios' && styles.iosLabel,
            ]}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
};

export default memo(CalendarLegend);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    rowGap: 12,
  },

  item: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
  },

  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },

  label: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  iosLabel: {
    flexShrink: 1,
    paddingRight: 6,
  },
});
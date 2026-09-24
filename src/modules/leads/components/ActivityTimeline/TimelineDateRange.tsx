import React from 'react';

import {
  StyleSheet,
  View,
} from 'react-native';

import DateRangePicker from '../../../calendar/components/DateRangePicker';

import {
  DateRange,
} from '../../../calendar/types/calendar.types';

interface TimelineDateRangeProps {
  value: DateRange;

  onChange: (
    range: DateRange,
  ) => void;
}

const TimelineDateRange = ({
  value,
  onChange,
}: TimelineDateRangeProps) => {
  return (
    <View
      style={styles.container}
    >
      <View
        style={
          styles.pickerContainer
        }
      >
        <DateRangePicker
          value={value}
          placeholder="Select date range"
          onChange={onChange}
          compact
        />
      </View>
    </View>
  );
};

export default TimelineDateRange;

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 12,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  icon: {
    marginRight: 8,
  },

  pickerContainer: {
    flex: 1,
  },
});
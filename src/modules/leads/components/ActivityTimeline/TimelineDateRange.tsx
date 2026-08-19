import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';

import DateRangePicker from '../../../calendar/components/DateRangePicker';

import { DateRange } from '../../../calendar/types/calendar.types';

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
    <View style={styles.container}>
      <View style={styles.pickerContainer}>
        <DateRangePicker
          value={value}
          placeholder="Select date range"
          onChange={onChange}
        />
      </View>
    </View>
  );
};

export default TimelineDateRange;

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },

  icon: {
    marginRight: 10,
  },

  pickerContainer: {
    flex: 1,
  },
});
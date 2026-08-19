import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';

import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

type SortType =
  | 'Newest'
  | 'Oldest';

interface TimelineSortProps {
  value: SortType;

  onChange: (
    sort: SortType,
  ) => void;
}

const TimelineSort = ({
  value,
  onChange,
}: TimelineSortProps) => {
 return (
  <TouchableOpacity
    style={styles.container}
    onPress={() =>
      onChange(
        value === 'Newest'
          ? 'Oldest'
          : 'Newest',
      )
    }
  >
    <MaterialCommunityIcons
      name="sort"
      size={18}
      color="#4B5563"
    />

    <Text style={styles.label}>
      {value}
    </Text>

    <MaterialCommunityIcons
      name={
        value === 'Newest'
          ? 'arrow-down'
          : 'arrow-up'
      }
      size={20}
      color="#4B5563"
    />
  </TouchableOpacity>
);
};

export default TimelineSort;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginLeft: 8,
    minWidth: 140,
  },

  label: {
    flex: 1,
    marginHorizontal: 8,
    fontSize: 15,
    fontWeight: '500',
    color: '#374151',
  },
});
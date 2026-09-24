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
      activeOpacity={0.8}
    >
      <MaterialCommunityIcons
        name="sort"
        size={15}
        color="#4B5563"
      />

      <Text
        style={styles.label}
        numberOfLines={1}
      >
        {value}
      </Text>

      <MaterialCommunityIcons
        name={
          value === 'Newest'
            ? 'arrow-down'
            : 'arrow-up'
        }
        size={15}
        color="#4B5563"
      />
    </TouchableOpacity>
  );
};

export default TimelineSort;

const styles = StyleSheet.create({
  /*
   * The wrapper in ActivityTimeline
   * controls the width.
   *
   * This button simply fills it.
   */
  container: {
    width: '100%',
    height: 38,

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent:
      'space-between',

    backgroundColor: '#FFFFFF',

    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 9,

    paddingHorizontal: 10,

    marginLeft: 5,
  },

  label: {
    flex: 1,

    marginHorizontal: 5,

    fontSize: 10,

    fontWeight: '500',

    color: '#374151',

    textAlign: 'center',
  },
});
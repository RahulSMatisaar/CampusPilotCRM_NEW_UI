import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

export type TimelineCategory =
  | 'All'
  | 'Communication'
  | 'Status'
  | 'System';

export type TimelineSortOrder =
  | 'Newest'
  | 'Oldest';

export interface TimelineFilterValue {
  category: TimelineCategory;
  sort: TimelineSortOrder;
}

interface TimelineFilterProps {
  value: TimelineFilterValue;
  onChange: (value: TimelineFilterValue) => void;
}

const CATEGORY_OPTIONS: TimelineCategory[] = [
  'All',
  'Communication',
  'Status',
  'System',
];

const SORT_OPTIONS: TimelineSortOrder[] = [
  'Newest',
  'Oldest',
];

const TimelineFilter = ({
  value,
  onChange,
}: TimelineFilterProps) => {
  const [open, setOpen] = useState(false);

  const wrapperRef =
    useRef<View | null>(null);

  /*
   * Close the panel on unmount / value swap
   */
  useEffect(() => {
    setOpen(false);
  }, []);

  const sortLabel =
    value.sort === 'Newest'
      ? 'Newest First'
      : 'Oldest First';

  const categoryLabel =
    value.category === 'All'
      ? 'All'
      : value.category;

  const handleCategory = (
    category: TimelineCategory,
  ) => {
    onChange({ ...value, category });
  };

  const handleSort = (
    sort: TimelineSortOrder,
  ) => {
    onChange({ ...value, sort });
  };

  return (
    <View
      ref={wrapperRef}
      style={styles.wrapper}
    >
      {/* BUTTON */}
      <TouchableOpacity
        style={styles.button}
        onPress={() =>
          setOpen(prev => !prev)
        }
        activeOpacity={0.85}
      >
        <MaterialCommunityIcons
          name="filter-variant"
          size={15}
          color="#596AF0"
        />

        <Text
          style={styles.buttonText}
          numberOfLines={1}
        >
          {`Filter: ${categoryLabel}  ·  ${sortLabel}`}
        </Text>

        <MaterialCommunityIcons
          name={
            open
              ? 'chevron-up'
              : 'chevron-down'
          }
          size={17}
          color="#4B5563"
        />
      </TouchableOpacity>

      {/* DROPDOWN PANEL */}
      {open && (
        <View style={styles.panel}>
          {/* CATEGORY */}
          <Text style={styles.sectionLabel}>
            CATEGORY
          </Text>

          <View style={styles.chipRow}>
            {CATEGORY_OPTIONS.map(
              option => {
                const selected =
                  value.category ===
                  option;

                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.chip,
                      selected &&
                        styles.chipSelected,
                    ]}
                    onPress={() =>
                      handleCategory(
                        option,
                      )
                    }
                    activeOpacity={0.85}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected &&
                          styles.chipTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              },
            )}
          </View>

          {/* DIVIDER */}
          <View style={styles.divider} />

          {/* SORT */}
          <Text style={styles.sectionLabel}>
            SORT BY
          </Text>

          <View style={styles.chipRow}>
            {SORT_OPTIONS.map(
              option => {
                const selected =
                  value.sort === option;

                const label =
                  option === 'Newest'
                    ? 'Latest to Oldest'
                    : 'Oldest to Latest';

                return (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.chip,
                      selected &&
                        styles.chipSelected,
                    ]}
                    onPress={() =>
                      handleSort(option)
                    }
                    activeOpacity={0.85}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected &&
                          styles.chipTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              },
            )}
          </View>
        </View>
      )}
    </View>
  );
};

export default TimelineFilter;

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },

  button: {
    width: '100%',
    height: 38,

    flexDirection: 'row',
    alignItems: 'center',

    backgroundColor: '#FFFFFF',

    borderWidth: 1,
    borderColor: '#E8EAF1',
    borderRadius: 9,

    paddingHorizontal: 10,
  },

  buttonText: {
    flex: 1,

    marginHorizontal: 6,

    fontSize: 10.5,
    fontWeight: '600',

    color: '#374151',
  },

  panel: {
    marginTop: 6,

    backgroundColor: '#FFFFFF',

    borderRadius: 12,

    borderWidth: 1,
    borderColor: '#E8EAF1',

    padding: 10,

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },

  sectionLabel: {
    fontSize: 9,

    fontWeight: '700',

    color: '#9298A7',

    letterSpacing: 0.5,

    marginBottom: 6,
  },

  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',

    gap: 6,
  },

  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,

    borderRadius: 8,

    backgroundColor: '#FFFFFF',

    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  chipSelected: {
    backgroundColor: '#596AF0',
    borderColor: '#596AF0',
  },

  chipText: {
    fontSize: 10,

    fontWeight: '600',

    color: '#374151',
  },

  chipTextSelected: {
    color: '#FFFFFF',
  },

  divider: {
    height: 1,

    backgroundColor: '#ECEEF2',

    marginVertical: 10,
  },
});
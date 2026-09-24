import React, {
  useState,
} from 'react';

import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

type FilterType =
  | 'email'
  | 'lead';

const ALL_FILTERS: FilterType[] = [
  'email',
  'lead',
];

const TimelineFilter = () => {
  const [visible, setVisible] =
    useState(false);

  const [
    selectedFilters,
    setSelectedFilters,
  ] =
    useState<FilterType[]>(
      ALL_FILTERS,
    );

  const isAllSelected =
    selectedFilters.length ===
    ALL_FILTERS.length;

  const toggleAll = () => {
    setSelectedFilters(
      ALL_FILTERS,
    );
  };

  const toggleFilter = (
    filter: FilterType,
  ) => {
    let updated: FilterType[];

    if (
      selectedFilters.includes(
        filter,
      )
    ) {
      updated =
        selectedFilters.filter(
          item =>
            item !== filter,
        );
    } else {
      updated = [
        ...selectedFilters,
        filter,
      ];
    }

    if (
      updated.length === 0
    ) {
      setSelectedFilters(
        ALL_FILTERS,
      );
      return;
    }

    setSelectedFilters(
      updated,
    );
  };

  const CheckRow = ({
    title,
    checked,
    onPress,
  }: {
    title: string;
    checked: boolean;
    onPress: () => void;
  }) => (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <MaterialCommunityIcons
        name={
          checked
            ? 'checkbox-marked'
            : 'checkbox-blank-outline'
        }
        size={22}
        color="#596AF0"
      />

      <Text
        style={styles.rowText}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );

  return (
    <>
      <TouchableOpacity
        style={styles.container}
        onPress={() =>
          setVisible(true)
        }
        activeOpacity={0.8}
      >
        <Text
          numberOfLines={1}
          style={styles.label}
        >
          Activity Filter
        </Text>

        <MaterialCommunityIcons
          name="chevron-down"
          size={17}
          color="#4B5563"
        />
      </TouchableOpacity>

      <Modal
        visible={visible}
        animationType="slide"
        transparent
      >
        <View
          style={styles.overlay}
        >
          <View
            style={styles.sheet}
          >

            <View
              style={styles.header}
            >
              <Text
                style={styles.title}
              >
                Select Activity Filter
              </Text>

              <TouchableOpacity
                onPress={() =>
                  setVisible(false)
                }
              >
                <MaterialCommunityIcons
                  name="close"
                  size={24}
                  color="#111827"
                />
              </TouchableOpacity>
            </View>

            <CheckRow
              title="All"
              checked={
                isAllSelected
              }
              onPress={
                toggleAll
              }
            />

            <CheckRow
              title="Email"
              checked={selectedFilters.includes(
                'email',
              )}
              onPress={() =>
                toggleFilter(
                  'email',
                )
              }
            />

            <CheckRow
              title="Lead"
              checked={selectedFilters.includes(
                'lead',
              )}
              onPress={() =>
                toggleFilter(
                  'lead',
                )
              }
            />

            <View
              style={styles.footer}
            >
              <TouchableOpacity
                onPress={() =>
                  setVisible(false)
                }
              >
                <Text
                  style={
                    styles.cancel
                  }
                >
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={
                  styles.applyBtn
                }
                onPress={() => {
                  console.log(
                    selectedFilters,
                  );

                  setVisible(false);
                }}
              >
                <Text
                  style={
                    styles.applyText
                  }
                >
                  Apply
                </Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>
    </>
  );
};

export default TimelineFilter;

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

    marginRight: 5,
  },

  label: {
    flex: 1,

    fontSize: 10,
    fontWeight: '500',

    color: '#374151',

    marginRight: 4,
  },

  overlay: {
    flex: 1,

    justifyContent: 'flex-end',

    backgroundColor:
      'rgba(0,0,0,0.35)',
  },

  sheet: {
    backgroundColor: '#FFF',

    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,

    padding: 16,
  },

  header: {
    flexDirection: 'row',

    justifyContent:
      'space-between',

    alignItems: 'center',

    marginBottom: 14,
  },

  title: {
    fontSize: 14,

    fontWeight: '700',

    color: '#111827',
  },

  row: {
    flexDirection: 'row',

    alignItems: 'center',

    paddingVertical: 9,
  },

  rowText: {
    marginLeft: 9,

    fontSize: 11,

    fontWeight: '600',

    color: '#111827',
  },

  footer: {
    flexDirection: 'row',

    justifyContent:
      'space-between',

    alignItems: 'center',

    marginTop: 18,
  },

  cancel: {
    fontSize: 11,

    fontWeight: '600',

    color: '#596AF0',
  },

  applyBtn: {
    backgroundColor: '#596AF0',

    borderRadius: 20,

    paddingVertical: 8,
    paddingHorizontal: 20,
  },

  applyText: {
    color: '#FFF',

    fontSize: 11,

    fontWeight: '700',
  },
});
import React, {
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  Platform,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import Modal from '../../../../components/TrackedModal';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface TimelineActivitySelectorProps {
  value: string[];

  onChange: (
    activities: string[],
  ) => void;
}

const ACTIVITY_OPTIONS = [
  'Lead Activity',
  'Counsellor Activity',
  'Lead History',
  'Lead Journey',
];

const TimelineActivitySelector = ({
  value,
  onChange,
}: TimelineActivitySelectorProps) => {
  const insets = useSafeAreaInsets();
  const selectedActivities = value;

  const [tempSelection, setTempSelection] =
    useState<string[]>(
      ACTIVITY_OPTIONS,
    );

  useEffect(() => {
    setTempSelection(value);
  }, [value]);

  const [visible, setVisible] =
    useState(false);

  const visibleItems = useMemo(
    () =>
      selectedActivities.slice(
        0,
        2,
      ),
    [selectedActivities],
  );

  const remaining =
    Math.max(
      selectedActivities.length - 2,
      0,
    );

  const removeActivity = (
    activity: string,
  ) => {
    onChange(
      selectedActivities.filter(
        item => item !== activity,
      ),
    );
  };

  const toggleActivity = (
    activity: string,
  ) => {
    if (
      tempSelection.includes(
        activity,
      )
    ) {
      setTempSelection(prev =>
        prev.filter(
          item =>
            item !== activity,
        ),
      );
    } else {
      setTempSelection(prev => [
        ...prev,
        activity,
      ]);
    }
  };

  const openBottomSheet = () => {
    setTempSelection(value);
    setVisible(true);
  };

  const applySelection = () => {
    onChange(tempSelection);

    setVisible(false);
  };

  return (
    <>
      <View
        style={styles.container}
      >
        <View
          style={styles.chipsContainer}
        >
          {visibleItems.map(
            item => (
              <View
                key={item}
                style={styles.chip}
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={
                    styles.chipText
                  }
                >
                  {item}
                </Text>

                <TouchableOpacity
                  onPress={() =>
                    removeActivity(
                      item,
                    )
                  }
                  hitSlop={{
                    top: 5,
                    bottom: 5,
                    left: 5,
                    right: 5,
                  }}
                >
                  <MaterialIcons
                    name="close"
                    size={14}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>
            ),
          )}

          {remaining > 0 && (
            <Text
              numberOfLines={1}
              style={
                styles.moreText
              }
            >
              +{remaining}
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={
            styles.dropdownButton
          }
          onPress={
            openBottomSheet
          }
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 10, bottom: 10, left: 10, right: 10 }
              : { top: 5, bottom: 5, left: 5, right: 5 }
          }
          accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
          accessibilityLabel={Platform.OS === 'ios' ? 'Select activity filters' : undefined}
        >
          <MaterialIcons
            name="keyboard-arrow-down"
            size={18}
            color="#666"
          />
        </TouchableOpacity>
      </View>

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
        onRequestClose={() => {
          setTempSelection(selectedActivities);
          setVisible(false);
        }}
      >
        <Pressable
          style={styles.overlay}
          onPress={() =>
            setVisible(false)
          }
        />

        <View
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
        >
          <View
            style={styles.header}
          >
            <Text
              style={styles.headerTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Select Choose Option
            </Text>

            <TouchableOpacity
              hitSlop={
                Platform.OS === 'ios'
                  ? { top: 8, bottom: 8, left: 8, right: 8 }
                  : undefined
              }
              accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
              accessibilityLabel={Platform.OS === 'ios' ? 'Close' : undefined}
              onPress={() => {
                setTempSelection(
                  selectedActivities,
                );

                setVisible(false);
              }}
            >
              <MaterialIcons
                name="close"
                size={24}
                color="#252A3A"
              />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            showsVerticalScrollIndicator={false}
          >
            {ACTIVITY_OPTIONS.map(
              activity => (
                <TouchableOpacity
                  key={activity}
                  style={
                    styles.option
                  }
                  onPress={() =>
                    toggleActivity(
                      activity,
                    )
                  }
                >
                  <MaterialIcons
                    name={
                      tempSelection.includes(
                        activity,
                      )
                        ? 'check-box'
                        : 'check-box-outline-blank'
                    }
                    size={22}
                    color="#596AF0"
                  />

                  <Text
                    style={
                      styles.optionText
                    }
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    {activity}
                  </Text>
                </TouchableOpacity>
              ),
            )}
          </ScrollView>

          <View
            style={styles.footer}
          >
            <TouchableOpacity
              hitSlop={
                Platform.OS === 'ios'
                  ? { top: 10, bottom: 10, left: 12, right: 12 }
                  : undefined
              }
              style={Platform.OS === 'ios' ? styles.iosCancelBtn : undefined}
              accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
              onPress={() => {
                setTempSelection(
                  selectedActivities,
                );

                setVisible(false);
              }}
            >
              <Text
                style={
                  styles.cancel
                }
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Cancel
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={
                styles.applyButton
              }
              accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
              onPress={
                applySelection
              }
            >
              <Text
                style={
                  styles.applyText
                }
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Apply
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default TimelineActivitySelector;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    minHeight: 38,
  },

  chipsContainer: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },

  chip: {
    maxWidth: '43%',
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E1E3E8',
    borderRadius: 14,
    paddingHorizontal: 7,
    paddingVertical: 4,
    marginRight: 5,
    backgroundColor: '#FFFFFF',
  },

  chipText: {
    flexShrink: 1,
    fontSize: 8.5,
    color: '#374151',
    marginRight: 2,
  },

  moreText: {
    flexShrink: 0,
    color: '#596AF0',
    fontWeight: '700',
    fontSize: 9,
    marginLeft: 1,
  },

  dropdownButton: {
    width: 22,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 3,
    flexShrink: 0,
  },

  overlay: {
    flex: 1,
    backgroundColor:
      'rgba(0,0,0,.45)',
  },

  sheet: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: '70%',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.14,
          shadowRadius: 12,
        }
      : null),
  },

  header: {
    flexDirection: 'row',
    justifyContent:
      'space-between',
    marginBottom: 14,
    alignItems: 'center',
  },

  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#252A3A',
  },

  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    ...(Platform.OS === 'ios' ? { minHeight: 44 } : null),
  },

  optionText: {
    fontSize: 11,
    marginLeft: 9,
    color: '#252A3A',
  },

  footer: {
    flexDirection: 'row',
    justifyContent:
      'space-between',
    marginTop: 18,
    alignItems: 'center',
  },

  iosCancelBtn: {
    minHeight: 44,
    justifyContent: 'center',
  },

  cancel: {
    fontSize: 11,
    color: '#596AF0',
    fontWeight: '600',
  },

  applyButton: {
    backgroundColor: '#596AF0',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    ...(Platform.OS === 'ios'
      ? { minHeight: 40, justifyContent: 'center', alignItems: 'center' }
      : null),
  },

  applyText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
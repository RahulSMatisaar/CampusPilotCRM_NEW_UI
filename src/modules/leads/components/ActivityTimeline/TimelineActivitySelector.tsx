import React, {
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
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
 const selectedActivities = value;

  const [tempSelection, setTempSelection] =
    useState<string[]>(ACTIVITY_OPTIONS);
useEffect(() => {
  setTempSelection(value);
}, [value]);

  const [visible, setVisible] =
    useState(false);

  const visibleItems = useMemo(
    () => selectedActivities.slice(0, 2),
    [selectedActivities],
  );

  const remaining =
    selectedActivities.length - 2;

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
      tempSelection.includes(activity)
    ) {
      setTempSelection(prev =>
        prev.filter(
          item => item !== activity,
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
      <View style={styles.container}>
        <View
          style={styles.chipsContainer}
        >
          {visibleItems.map(item => (
            <View
              key={item}
              style={styles.chip}
            >
              <Text
                numberOfLines={1}
                style={styles.chipText}
              >
                {item}
              </Text>

              <TouchableOpacity
                onPress={() =>
                  removeActivity(item)
                }
              >
                <MaterialIcons
                  name="close"
                  size={18}
                  color="#9CA3AF"
                />
              </TouchableOpacity>
            </View>
          ))}

          {remaining > 0 && (
            <Text
              style={styles.moreText}
            >
              +{remaining}
            </Text>
          )}
        </View>

        <TouchableOpacity
          onPress={openBottomSheet}
        >
          <MaterialIcons
            name="keyboard-arrow-down"
            size={26}
            color="#666"
          />
        </TouchableOpacity>
      </View>

      <Modal
        visible={visible}
        transparent
        animationType="slide"
      >
        <Pressable
          style={styles.overlay}
          onPress={() =>
            setVisible(false)
          }
        />

        <View
          style={styles.sheet}
        >
          <View
            style={styles.header}
          >
            <Text
              style={
                styles.headerTitle
              }
            >
              Select Choose Option
            </Text>

          <TouchableOpacity
  onPress={() => {
    setTempSelection(
      selectedActivities,
    );

    setVisible(false);
  }}
>
              <MaterialIcons
                name="close"
                size={28}
              />
            </TouchableOpacity>
          </View>

          <ScrollView>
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
                    size={26}
                    color="#F57C20"
                  />

                  <Text
                    style={
                      styles.optionText
                    }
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
              >
                Cancel
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={
                styles.applyButton
              }
              onPress={
                applySelection
              }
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
      </Modal>
    </>
  );
};

export default TimelineActivitySelector;
const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 12,
    padding: 10,
    backgroundColor: '#FFF',
  },

  chipsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginRight: 8,
    backgroundColor: '#FFF',
  },

  chipText: {
    fontSize: 10,
    marginRight: 4,
  },

  moreText: {
    color: '#F57C20',
    fontWeight: '700',
    fontSize: 17,
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,.45)',
  },

  sheet: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '70%',
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    alignItems: 'center',
  },

  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
  },

  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
  },

  optionText: {
    fontSize: 18,
    marginLeft: 14,
  },

  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 25,
    alignItems: 'center',
  },

  cancel: {
    fontSize: 20,
    color: '#F57C20',
    fontWeight: '600',
  },

  applyButton: {
    backgroundColor: '#F57C20',
    paddingHorizontal: 36,
    paddingVertical: 12,
    borderRadius: 25,
  },

  applyText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },
});
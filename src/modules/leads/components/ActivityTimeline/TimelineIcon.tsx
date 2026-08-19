import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

interface TimelineIconProps {
  icon?: string;
  color?: string;
}

const TimelineIcon = ({
  icon = 'history',
  color = '#F97316',
}: TimelineIconProps) => {
  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: color },
        ]}
      >
        <MaterialCommunityIcons
          name={icon}
          size={18}
          color="#FFFFFF"
        />
      </View>
    </View>
  );
};

export default TimelineIcon;

const styles = StyleSheet.create({
  container: {
    width: 44,
    alignItems: 'center',
  },

  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
});
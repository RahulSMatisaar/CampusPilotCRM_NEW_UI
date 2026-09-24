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
  color = '#596AF0',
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
          size={14}
          color="#FFFFFF"
        />
      </View>
    </View>
  );
};

export default TimelineIcon;

const styles = StyleSheet.create({
  container: {
    width: 38,
    alignItems: 'center',
  },

  iconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
});
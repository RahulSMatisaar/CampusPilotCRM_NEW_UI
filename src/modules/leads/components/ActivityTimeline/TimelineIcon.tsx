import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';

interface TimelineIconProps {
  icon?: string;
  color?: string;
}

const TimelineIcon = ({
  color = '#596AF0',
}: TimelineIconProps) => {
  return (
    <View style={styles.container}>
      <View
        style={[
          styles.ringNode,
          { borderColor: color },
        ]}
      />
    </View>
  );
};

export default TimelineIcon;

const styles = StyleSheet.create({
  container: {
    width: 38,
    alignItems: 'center',
    paddingTop: 12,
    zIndex: 2,
  },

  ringNode: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: '#596AF0',
    backgroundColor: '#FFFFFF',
  },
});

import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';

interface TimelineConnectorProps {
  showUpperLine?: boolean;
  showLowerLine?: boolean;
}

const TimelineConnector = ({
  showUpperLine = true,
  showLowerLine = true,
}: TimelineConnectorProps) => {
  return (
    <View style={styles.container} pointerEvents="none">
      {showUpperLine && <View style={styles.upperLine} />}
      {showLowerLine && <View style={styles.lowerLine} />}
    </View>
  );
};

export default TimelineConnector;

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 1,
  },

  upperLine: {
    position: 'absolute',
    top: 0,
    height: 20,
    width: 1.5,
    backgroundColor: '#E2E8F0',
  },

  lowerLine: {
    position: 'absolute',
    top: 20,
    bottom: 0,
    width: 1.5,
    backgroundColor: '#E2E8F0',
  },
});

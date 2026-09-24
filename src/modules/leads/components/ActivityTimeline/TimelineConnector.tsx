import React from 'react';
import {
  StyleSheet,
  View,
} from 'react-native';

interface TimelineConnectorProps {
  showLine?: boolean;
}

const TimelineConnector = ({
  showLine = true,
}: TimelineConnectorProps) => {
  if (!showLine) {
    return <View style={styles.spacer} />;
  }

  return (
    <View style={styles.container}>
      {Array.from({ length: 12 }).map((_, index) => (
        <View
          key={index}
          style={styles.dot}
        />
      ))}
    </View>
  );
};

export default TimelineConnector;

const styles = StyleSheet.create({
  container: {
    width: 38,
    alignItems: 'center',
    paddingVertical: 4,
  },

  dot: {
    width: 2,
    height: 5,
    borderRadius: 1,
    backgroundColor: '#D8DDF4',
    marginVertical: 1.5,
  },

  spacer: {
    width: 38,
  },
});
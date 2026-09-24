import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import { Activity } from '../types/activity.types';

interface Props {
  activity: Activity;
}

export default function ActivityCard({
  activity,
}: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.name}>
        {activity.leadName}
      </Text>

      <Text>
        {activity.activityType}
      </Text>

      <Text>
        Due: {activity.dueDate}
      </Text>

      <Text>
        Counselor: {activity.counselor}
      </Text>

      <Text style={styles.status}>
        {activity.status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },

  name: {
    fontWeight: '700',
    marginBottom: 8,
  },

  status: {
    marginTop: 8,
    color: '#FF8A3D',
    fontWeight: '600',
  },
});
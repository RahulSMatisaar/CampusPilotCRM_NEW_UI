import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { TimelineItem } from '../../types/timeline.types';
import { formatTimelineTime } from '../../utils/formatTimeline';

interface TimelineCardProps {
  item: TimelineItem;
}

const TimelineCard = ({
  item,
}: TimelineCardProps) => {
 return (
  <View style={styles.container}>
    <View style={styles.header}>
      <Text style={styles.title}>
        {item.title}
      </Text>

      <Text style={styles.time}>
        {formatTimelineTime(
          item.activityDate,
        )}
      </Text>
    </View>

    <View style={styles.infoRow}>
      <MaterialCommunityIcons
        name="file-document-outline"
        size={16}
        color="#9CA3AF"
      />

      <Text style={styles.description}>
        {item.description}
      </Text>
    </View>

    <View style={styles.infoRow}>
      <MaterialCommunityIcons
        name="account"
        size={16}
        color="#9CA3AF"
      />

      <Text style={styles.user}>
        {item.userName}
      </Text>
    </View>
  </View>
);
};

export default TimelineCard;

const styles = StyleSheet.create({
  container: {
    marginBottom: 28,
  },  
header: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
},

infoRow: {
  flexDirection: 'row',
  alignItems: 'center',
  marginTop: 10,
},

title: {
  flex: 1,
  fontSize: 16,
  fontWeight: '700',
  color: '#374151',
},

time: {
  marginLeft: 12,
  fontSize: 14,
  color: '#6B7280',
},

description: {
  marginLeft: 8,
  flex: 1,
  fontSize: 15,
  color: '#6B7280',
},

user: {
  marginLeft: 8,
  fontSize: 15,
  color: '#6B7280',
},
});
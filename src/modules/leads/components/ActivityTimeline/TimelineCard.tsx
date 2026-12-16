import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  Platform,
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
      <Text
        style={styles.title}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {item.title}
      </Text>

      <Text
        style={[styles.time, Platform.OS === 'ios' && styles.tabularNums]}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
      >
        {formatTimelineTime(
          item.activityDate,
        )}
      </Text>
    </View>

    <View style={styles.infoRow}>
      <MaterialCommunityIcons
        name="file-document-outline"
        size={13}
        color="#9CA3AF"
      />

      <Text
        style={styles.description}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {item.description}
      </Text>
    </View>

    {(item.activityType !== 'Communication' && (item.remark || item.comment)) ? (
      <View style={styles.remarkRow}>
        <Text
          style={styles.remarkLabel}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
        >
          {/lead created remark/i.test(item.title) ? 'Lead created remark' : /lead update remark/i.test(item.title) ? 'Lead update remark' : /communication|note/i.test(`${item.activityType} ${item.title}`) ? 'Communication note' : /follow-up marked done/i.test(item.title) ? 'Completion remark' : /follow-up rescheduled/i.test(item.title) ? 'Reschedule remark' : 'Remark'}
        </Text>
        <Text
          style={styles.remark}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {item.remark || item.comment}
        </Text>
      </View>
    ) : null}

    <View style={styles.infoRow}>
      <MaterialCommunityIcons
        name="account"
        size={13}
        color="#9CA3AF"
      />

      <Text
        style={[styles.user, Platform.OS === 'ios' && { flex: 1 }]}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {item.userName}
      </Text>
    </View>
  </View>
);
};

export default TimelineCard;

const styles = StyleSheet.create({
  container: {
    marginBottom: 9,
  },  
header: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
},

infoRow: {
  flexDirection: 'row',
  alignItems: 'center',
  marginTop: 6,
},

remarkRow: {
  marginTop: 7,
  padding: 8,
  borderRadius: 7,
  backgroundColor: '#F5F6FA',
},

remarkLabel: {
  fontSize: 10,
  fontWeight: '700',
  color: '#596AF0',
  marginBottom: 3,
},

remark: {
  fontSize: 11,
  lineHeight: 16,
  color: '#454C5C',
},

title: {
  flex: 1,
  fontSize: 12.5,
  fontWeight: '700',
  color: '#374151',
},

time: {
  marginLeft: 12,
  fontSize: 10,
  color: '#8A91A2',
},

description: {
  marginLeft: 6,
  flex: 1,
  fontSize: 10.5,
  color: '#737B8C',
},

user: {
  marginLeft: 6,
  fontSize: 10.5,
  color: '#737B8C',
},

tabularNums: {
  fontVariant: ['tabular-nums'],
},
});

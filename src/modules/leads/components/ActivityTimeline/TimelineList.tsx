import React from 'react';
import {
  
  StyleSheet,
  View,Text
} from 'react-native';

import TimelineCard from './TimelineCard';
import TimelineConnector from './TimelineConnector';
import TimelineIcon from './TimelineIcon';
import { TimelineItem } from '../../types/timeline.types';
import { formatTimelineTime } from '../../utils/formatTimeline';
interface TimelineListProps {
  data: TimelineItem[];
}

const TimelineList = ({
  data,
}: TimelineListProps) => {
  return (
    <View style={styles.contentContainer}>
 {data.map((item, index) => {
  const currentDate = new Date(
    item.activityDate,
  ).toDateString();

  const previousDate =
    index > 0
      ? new Date(
          data[index - 1].activityDate,
        ).toDateString()
      : null;

  const showDateHeader =
    currentDate !== previousDate;

 const nextDate =
  index < data.length - 1
    ? new Date(
        data[index + 1].activityDate,
      ).toDateString()
    : null;

const isLast =
  index === data.length - 1 ||
  currentDate !== nextDate;

  return (
    <React.Fragment
      key={`${item.id}-${index}`}
    >
      {showDateHeader && (
        <View style={styles.dateHeader}>
          <View
            style={styles.dateBar}
          >
            <Text
              style={
                styles.dateText
              }
            >
           {new Date(
  item.activityDate,
).toLocaleDateString(
  'en-US',
  {
    month: 'long',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  },
)}

            </Text>
            
          </View>
        </View>
      )}

      <View style={styles.row}>
        <View
          style={styles.leftSection}
        >
          <TimelineIcon />

          <TimelineConnector
            showLine={!isLast}
          />
        </View>

        <View
          style={styles.rightSection}
        >
          <TimelineCard
            item={item}
          />
        </View>
      </View>
    </React.Fragment>
  );
})}
</View>
  );
};

export default TimelineList;

const styles = StyleSheet.create({
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  dateHeader: {
  marginBottom: 14,
},

dateBar: {
  backgroundColor: '#EEF2F7',
  borderRadius: 8,
  paddingVertical: 8,
  paddingHorizontal: 14,
},

dateText: {
  fontSize: 16,
  fontWeight: '700',
  color: '#374151',
},

  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  leftSection: {
    width: 50,
    alignItems: 'center',
  },

  rightSection: {
    flex: 1,
  },
});
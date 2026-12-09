import React from 'react';
import {
  StyleSheet,
  View,
  Text,
} from 'react-native';

import TimelineCard from './TimelineCard';
import TimelineCallCard from './TimelineCallCard';
import TimelineConnector from './TimelineConnector';
import TimelineIcon from './TimelineIcon';

import { TimelineItem } from '../../types/timeline.types';

interface TimelineListProps {
  data: TimelineItem[];
  onPlay?: (recording: any) => void;
  playingCallId?: number | null;
}

const TimelineList = ({
  data,
  onPlay,
  playingCallId,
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

        const isCall = Boolean(
          item.isCall ||
          item.rawRecording ||
          (item.title && item.title.toLowerCase().includes('call')) ||
          (item.activityType && item.activityType.toLowerCase().includes('call'))
        );

        const itemCallId =
          item.rawRecording?.callId ??
          item.rawRecording?.CallId ??
          item.rawRecording?.id ??
          item.rawRecording?.Id ??
          item.referenceId;

        const isPlayingThis = Boolean(
          playingCallId != null &&
          itemCallId != null &&
          String(itemCallId) === String(playingCallId)
        );

        return (
          <React.Fragment
            key={`${item.id}-${index}`}
          >
            {showDateHeader && (
              <View style={styles.dateHeader}>
                <View style={styles.dateBar}>
                  <Text style={styles.dateText}>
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
              <View style={styles.leftSection}>
                <TimelineConnector
                  showUpperLine={!showDateHeader}
                  showLowerLine={!isLast}
                />

                <TimelineIcon
                  color="#596AF0"
                />
              </View>

              <View style={styles.rightSection}>
                {isCall ? (
                  <TimelineCallCard
                    item={item}
                    onPlay={onPlay || (() => {})}
                    isPlayingThis={isPlayingThis}
                  />
                ) : (
                  <TimelineCard item={item} />
                )}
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
    paddingHorizontal: 4,
    paddingTop: 8,
    paddingBottom: 12,
  },

  dateHeader: {
    marginBottom: 8,
  },

  dateBar: {
    backgroundColor: '#EEF2F7',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },

  dateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#374151',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },

  leftSection: {
    width: 38,
    alignItems: 'center',
    position: 'relative',
  },

  rightSection: {
    flex: 1,
  },
});

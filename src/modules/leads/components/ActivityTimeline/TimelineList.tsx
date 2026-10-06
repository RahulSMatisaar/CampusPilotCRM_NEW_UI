import React from 'react';
import {
  StyleSheet,
  View,
  Text,
} from 'react-native';

import TimelineCard from './TimelineCard';
import TimelineConnector from './TimelineConnector';
import TimelineIcon from './TimelineIcon';

import {
  TimelineItem,
} from '../../types/timeline.types';

interface TimelineListProps {
  data: TimelineItem[];
}

/*
 * Decide icon + color for a timeline item.
 * Sticking to the app palette.
 */
const resolveIcon = (
  item: TimelineItem,
): { icon: string; color: string } => {
  const title = (
    item.title || ''
  ).toLowerCase();

  // WhatsApp
  if (title.includes('whatsapp')) {
    return {
      icon: 'whatsapp',
      color: '#25D366',
    };
  }

  // Email
  if (title.includes('email')) {
    const failed =
      title.includes('failed');

    return {
      icon: 'email-outline',
      color: failed
        ? '#E05252'
        : '#596AF0',
    };
  }

  // Call
  if (title.includes('call')) {
    return {
      icon: 'phone-outline',
      color: '#596AF0',
    };
  }

  // Status change
  if (
    title.includes('status') ||
    item.activityType === 'Status'
  ) {
    return {
      icon: 'refresh',
      color: '#596AF0',
    };
  }

  // Lead reassigned
  if (title.includes('reassigned')) {
    return {
      icon: 'account-switch-outline',
      color: '#596AF0',
    };
  }

  // Lead assigned
  if (title.includes('assigned')) {
    return {
      icon: 'account-check-outline',
      color: '#596AF0',
    };
  }

  // Lead created
  if (title.includes('created')) {
    return {
      icon: 'account-plus-outline',
      color: '#596AF0',
    };
  }

  // Fallback
  return {
    icon: 'history',
    color: '#8A93A5',
  };
};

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
                data[index - 1]
                  .activityDate,
              ).toDateString()
            : null;

        const showDateHeader =
          currentDate !== previousDate;

        const nextDate =
          index < data.length - 1
            ? new Date(
                data[index + 1]
                  .activityDate,
              ).toDateString()
            : null;

        const isLast =
          index === data.length - 1 ||
          currentDate !== nextDate;

        const { icon, color } =
          resolveIcon(item);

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
                <TimelineIcon
                  icon={icon}
                  color={color}
                />

                <TimelineConnector
                  showLine={!isLast}
                />
              </View>

              <View style={styles.rightSection}>
                <TimelineCard item={item} />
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
    alignItems: 'flex-start',
  },

  leftSection: {
    width: 38,
    alignItems: 'center',
  },

  rightSection: {
    flex: 1,
  },
});
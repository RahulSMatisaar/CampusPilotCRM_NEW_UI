import React, { memo } from 'react';

import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import {
  CalendarEvent,
  CalendarEventType,
  EventCardProps,
} from '../types/calendar.types';

import {
  formatTime,
} from '../utils/formatDate';

const getEventIcon = (
  type?: CalendarEventType,
): string => {
  switch (type) {
    case 'followup':
      return 'event';

    case 'call':
      return 'call';

    case 'meeting':
      return 'groups';

    case 'admission':
      return 'school';

    case 'task':
      return 'check-circle';

    case 'reminder':
      return 'notifications';

    default:
      return 'event';
  }
};

const getEventColor = (
  event: CalendarEvent,
): string => {
  if (event.color) {
    return event.color;
  }

switch (event.eventType) {
    case 'followup':
      return '#2563EB';

    case 'call':
      return '#10B981';

    case 'meeting':
      return '#8B5CF6';

    case 'admission':
      return '#F59E0B';

    case 'task':
      return '#EF4444';

    case 'reminder':
      return '#06B6D4';

    default:
      return '#6B7280';
  }
};

const EventCard = ({
  event,
  onPress,
}: EventCardProps) => {
  const color = getEventColor(event);
  const isIos = Platform.OS === 'ios';
  const iosMaxFont = isIos ? 1.25 : undefined;

  return (
    <Pressable
      onPress={() => onPress?.(event)}
      accessibilityRole={isIos ? 'button' : undefined}
      style={[styles.container, isIos && styles.iosContainer]}
    >
      <View
        style={[
          styles.leftIndicator,
          {
            backgroundColor: color,
          },
        ]}
      />

      <View style={styles.iconContainer}>
        <MaterialIcons
         name={getEventIcon(event.eventType)}
          size={22}
          color={color}
        />
      </View>

      <View style={styles.content}>
        <Text
          style={styles.title}
          numberOfLines={1}
          maxFontSizeMultiplier={iosMaxFont}
        >
          {event.title}
        </Text>

        {!!event.description && (
          <Text
            style={styles.description}
            numberOfLines={2}
            maxFontSizeMultiplier={iosMaxFont}
          >
            {event.description}
          </Text>
        )}

        <View style={styles.footer}>
          <Text
            style={[styles.time, isIos && styles.iosTime]}
            maxFontSizeMultiplier={iosMaxFont}
          >
            {formatTime(event.startDate)}
          </Text>

          {!!event.location && (
            <Text
              style={styles.location}
              numberOfLines={1}
              maxFontSizeMultiplier={iosMaxFont}
            >
              {event.location}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
};

export default memo(EventCard);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    elevation: 2,
  },
  iosContainer: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
  },

  leftIndicator: {
    width: 5,
  },

  iconContainer: {
    width: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },

  content: {
    flex: 1,
    paddingVertical: 12,
    paddingRight: 16,
  },

  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },

  description: {
    marginTop: 4,
    fontSize: 14,
    color: '#6B7280',
  },

  footer: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  time: {
    fontSize: 13,
    color: '#2563EB',
    fontWeight: '600',
  },
  iosTime: {
    fontVariant: ['tabular-nums'],
  },

  location: {
    flex: 1,
    marginLeft: 12,
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'right',
  },
});
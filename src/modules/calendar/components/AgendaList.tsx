import React, { memo, useMemo } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import EventCard from './EventCard';

import {
  AgendaListProps,
  CalendarEvent,
} from '../types/calendar.types';

import {
  formatDate,
  isSameDate,
} from '../utils/formatDate';

interface AgendaSection {
  title: string;
  data: CalendarEvent[];
}

const AgendaList = ({
  events,
  onEventPress,
  emptyMessage = 'No events found.',
  scrollEnabled,
}: AgendaListProps) => {
  const groupedEvents = useMemo(() => {
    const today = new Date();

    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);

    const map = new Map<
      string,
      AgendaSection
    >();

    events
      .slice()
      .sort(
        (a, b) =>
          a.startDate.getTime() -
          b.startDate.getTime(),
      )
      .forEach(event => {
        let title: string;

        if (
          isSameDate(
            event.startDate,
            today,
          )
        ) {
          title = 'Today';
        } else if (
          isSameDate(
            event.startDate,
            tomorrow,
          )
        ) {
          title = 'Tomorrow';
        } else {
          title = formatDate(
            event.startDate,
          );
        }

        if (!map.has(title)) {
          map.set(title, {
            title,
            data: [],
          });
        }

        map.get(title)?.data.push(event);
      });

    return Array.from(map.values());
  }, [events]);

  const isIos = Platform.OS === 'ios';

  if (!groupedEvents.length) {
    return (
      <View style={styles.emptyContainer}>
        <Text
          style={styles.emptyText}
          maxFontSizeMultiplier={isIos ? 1.25 : undefined}
        >
          {emptyMessage}
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={groupedEvents}
      keyExtractor={item => item.title}
      scrollEnabled={scrollEnabled}
      contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
      keyboardShouldPersistTaps={isIos ? 'handled' : undefined}
      contentContainerStyle={
        styles.listContent
      }
      renderItem={({ item }) => (
        <View style={styles.section}>
          <Text
            style={styles.sectionTitle}
            maxFontSizeMultiplier={isIos ? 1.25 : undefined}
          >
            {item.title}
          </Text>

          {item.data.map(event => (
            <EventCard
              key={event.id}
              event={event}
              onPress={onEventPress}
            />
          ))}
        </View>
      )}
    />
  );
};

export default memo(AgendaList);

const styles = StyleSheet.create({
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },

  section: {
    marginBottom: 20,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },

  emptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyText: {
    fontSize: 15,
    color: '#6B7280',
  },
});
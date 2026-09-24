import React, {
  useEffect,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import {
  getLeadTimeline,
} from '../../../api/leadApi';

import {
  TimelineItem,
} from '../types/timeline.types';

import TimelineActivitySelector
  from './ActivityTimeline/TimelineActivitySelector';

import TimelineDateRange
  from './ActivityTimeline/TimelineDateRange';

import TimelineFilter
  from './ActivityTimeline/TimelineFilter';

import TimelineSort
  from './ActivityTimeline/TimelineSort';

import TimelineList
  from './ActivityTimeline/TimelineList';

import {
  DateRange,
} from '../../calendar/types/calendar.types';

export default function ActivityTimeline({
  leadId,
}: {
  leadId: string;
}) {
  const [
    selectedActivities,
    setSelectedActivities,
  ] = useState<string[]>([
    'Lead Activity',
    'Counsellor Activity',
    'Lead History',
    'Lead Journey',
  ]);

  const [
    selectedDateRange,
    setSelectedDateRange,
  ] = useState<DateRange>({});

  const [sortOrder, setSortOrder] =
    useState<'Newest' | 'Oldest'>(
      'Newest',
    );

  const [timeline, setTimeline] =
    useState<TimelineItem[]>([]);

  useEffect(() => {
    if (leadId) {
      loadTimeline();
    }
  }, [
    leadId,
    selectedActivities,
  ]);

  const loadTimeline = async () => {
    try {
      const response =
        await getLeadTimeline({
          leadId,
        });

      console.log(
        'TIMELINE',
        JSON.stringify(
          response.data,
          null,
          2,
        ),
      );

      setTimeline(
        response.data,
      );
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <View style={styles.container}>

      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <MaterialIcons
            name="timeline"
            size={16}
            color="#596AF0"
          />
        </View>

        <View style={styles.headerText}>
          <Text style={styles.title}>
            Activity Timeline
          </Text>

          <Text style={styles.subtitle}>
            Track lead activity and history
          </Text>
        </View>
      </View>

      {/* ACTIVITY SELECTOR */}
      <View style={styles.filterCard}>

        <TimelineActivitySelector
          value={selectedActivities}
          onChange={setSelectedActivities}
        />

        <View style={styles.separator} />

        <TimelineDateRange
          value={selectedDateRange}
          onChange={setSelectedDateRange}
        />

        <View style={styles.filterRow}>

          {/* EQUAL WIDTH WRAPPER */}
          <View
            style={
              styles.filterButtonWrapper
            }
          >
            <TimelineFilter />
          </View>

          {/* EQUAL WIDTH WRAPPER */}
          <View
            style={
              styles.filterButtonWrapper
            }
          >
            <TimelineSort
              value={sortOrder}
              onChange={setSortOrder}
            />
          </View>

        </View>
      </View>

      {/* TIMELINE */}
      <View style={styles.timelineArea}>

        {timeline.length === 0 ? (
          <View style={styles.emptyState}>

            <View style={styles.emptyIcon}>
              <MaterialIcons
                name="timeline"
                size={25}
                color="#596AF0"
              />
            </View>

            <Text style={styles.emptyTitle}>
              No activities found
            </Text>

            <Text style={styles.emptyDescription}>
              There are no activities available
              for this lead yet.
            </Text>

          </View>
        ) : (
          <TimelineList
            data={timeline}
          />
        )}

      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,

    backgroundColor: '#FFFFFF',

    borderRadius: 15,

    padding: 12,

    borderWidth: 1,
    borderColor: '#E8EAF1',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 7,

    elevation: 1,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  headerIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginRight: 8,
  },

  headerText: {
    flex: 1,
  },

  title: {
    fontSize: 12,
    fontWeight: '700',
    color: '#292E3E',
  },

  subtitle: {
    marginTop: 2,
    fontSize: 9.5,
    color: '#9298A7',
  },

  filterCard: {
    marginTop: 14,

    backgroundColor: '#F7F8FA',

    borderRadius: 13,

    padding: 10,

    borderWidth: 1,
    borderColor: '#ECEEF2',
  },

  separator: {
    height: 1,
    backgroundColor: '#E8EAF0',
    marginVertical: 9,
  },

  /*
   * Both buttons now receive
   * exactly the same amount of space.
   */
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },

  filterButtonWrapper: {
    flex: 1,
    minWidth: 0,
  },

  timelineArea: {
    marginTop: 12,
  },

  emptyState: {
    alignItems: 'center',

    backgroundColor: '#F8F9FB',

    borderRadius: 13,

    paddingVertical: 28,
    paddingHorizontal: 20,

    borderWidth: 1,
    borderColor: '#ECEEF2',
  },

  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginBottom: 10,
  },

  emptyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#454B5B',
  },

  emptyDescription: {
    marginTop: 5,

    fontSize: 10,
    lineHeight: 15,

    color: '#9298A7',

    textAlign: 'center',
  },
});
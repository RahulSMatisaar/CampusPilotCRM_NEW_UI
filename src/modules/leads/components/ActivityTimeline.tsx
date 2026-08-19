import React, {
  useEffect,
  useState,
} from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getLeadTimeline } from '../../../api/leadApi';
import { TimelineItem } from '../types/timeline.types';
import TimelineActivitySelector from './ActivityTimeline/TimelineActivitySelector';
import TimelineDateRange from './ActivityTimeline/TimelineDateRange';
import TimelineFilter from './ActivityTimeline/TimelineFilter';
import TimelineSort from './ActivityTimeline/TimelineSort';
import TimelineList from './ActivityTimeline/TimelineList';
import { DateRange } from '../../calendar/types/calendar.types';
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
}, [leadId,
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
<TimelineActivitySelector
  value={selectedActivities}
  onChange={setSelectedActivities}
/>  
  <TimelineDateRange
  value={selectedDateRange}
  onChange={setSelectedDateRange}
/>

    <View style={styles.filterRow}>
      <TimelineFilter />

     <TimelineSort
  value={sortOrder}
  onChange={setSortOrder}
/>
    </View>

    {timeline.length === 0 ? (
      <Text style={styles.emptyText}>
        No activities found.
      </Text>
    ) : (
      <TimelineList
        data={timeline}
      />
    )}
  </View>
);
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAFC',
    margin: 12,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },
emptyText: {
  textAlign: 'center',
  color: '#9CA3AF',
  paddingVertical: 20,
},

timelineCard: {
  paddingVertical: 16,
  borderBottomWidth: 1,
  borderBottomColor: '#E5E7EB',
},

date: {
  fontSize: 12,
  color: '#9CA3AF',
},

title: {
  marginTop: 6,
  fontSize: 16,
  fontWeight: '700',
  color: '#111827',
},

description: {
  marginTop: 4,
  color: '#4B5563',
},

user: {
  marginTop: 8,
  fontSize: 13,
  color: '#6B7280',
},
filterRow: {
  flexDirection: 'row',
  marginTop: 16,
  marginHorizontal: 16,
  alignItems: 'center',
},
});
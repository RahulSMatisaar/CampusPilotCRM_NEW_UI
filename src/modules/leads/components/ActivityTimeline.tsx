import React, {
  useEffect,
  useMemo,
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
  getLeadCommunicationNotes,
} from '../../../api/leadApi';
import { getRecordingsByLeadId } from '../../../api/callDetailsApi';

import {
  TimelineItem,
} from '../types/timeline.types';

import TimelineActivitySelector
  from './ActivityTimeline/TimelineActivitySelector';

import TimelineDateRange
  from './ActivityTimeline/TimelineDateRange';

import TimelineFilter, {
  TimelineFilterValue,
} from './ActivityTimeline/TimelineFilter';

import TimelineList
  from './ActivityTimeline/TimelineList';

import {
  DateRange,
} from '../../calendar/types/calendar.types';
import { ActivityTimelineSkeleton } from '../../../components/skeleton';

const extractRows = (value: any): any[] => {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value.data)) return value.data;
  if (Array.isArray(value.items)) return value.items;
  if (Array.isArray(value.data?.data)) return value.data.data;
  if (Array.isArray(value.data?.items)) return value.data.items;
  return [];
};

const toCallTimelineItem = (record: any): TimelineItem | null => {
  const metadataRaw = record?.metadata ?? record?.Metadata;
  let metadata: any = {};
  if (typeof metadataRaw === 'string') {
    try {
      metadata = JSON.parse(metadataRaw);
    } catch {
      metadata = {};
    }
  } else if (metadataRaw && typeof metadataRaw === 'object') {
    metadata = metadataRaw;
  }

  const callId = record?.callId ?? record?.CallId ?? record?.id ?? record?.Id;
  const leadId = record?.leadId ?? record?.LeadId;
  const callType = String(metadata?.callType ?? record?.callType ?? record?.CallType ?? '').toLowerCase();
  const isIncoming = callType === 'incoming';
  const callStatus = String(
    metadata?.callStatus ?? record?.callStatus ?? record?.CallStatus ?? '',
  ).trim().toLowerCase();
  const callOutcome = ['missed', 'unanswered', 'rejected'].includes(callStatus)
    ? callStatus.charAt(0).toUpperCase() + callStatus.slice(1)
    : null;
  const phoneNumber = metadata?.number ?? metadata?.phoneNumber ?? record?.phoneNumber ?? record?.number;
  const duration = Number(metadata?.duration ?? record?.duration ?? record?.Duration ?? 0);
  const activityDate = metadata?.callDateTime
    ?? metadata?.callStartedAt
    ?? record?.callDateTime
    ?? record?.CallDateTime
    ?? record?.createdAt
    ?? record?.CreatedAt;

  if (!activityDate) return null;

  const durationText = duration > 0 ? `Duration: ${duration}s` : null;
  const hasRecording = Boolean(
    metadata?.hasRecording ??
    record?.hasRecording ??
    record?.downloadUrl ??
    record?.DownloadUrl ??
    record?.fileName ??
    record?.FileName,
  );
  const details = [
    phoneNumber ? `Contact: ${phoneNumber}` : null,
    durationText,
    !hasRecording ? 'Recording unavailable' : null,
  ].filter(Boolean).join(' • ');
  const counsellorId = record?.counsellorLoginId ?? record?.CounsellorLoginId;

  return {
    id: `call-${callId ?? `${leadId ?? 'lead'}-${activityDate}`}`,
    activityType: 'Communication',
    title: `${callOutcome ? `${callOutcome} ` : ''}${isIncoming ? 'Incoming' : 'Outgoing'} Call`,
    description: details || 'Call activity',
    activityDate: String(activityDate),
    referenceId: callId != null ? String(callId) : null,
    userName: record?.userName ?? record?.counsellorName ?? (counsellorId != null ? `User ${counsellorId}` : null),
    userId: counsellorId ?? null,
    durationFromPrevious: null,
    comment: null,
    remark: null,
  };
};

const normalizeTimelineItem = (row: any): TimelineItem => {
  const text = (row?.comment ?? row?.Comment ?? row?.remark ?? row?.Remark ?? row?.communicationNote ?? row?.CommunicationNote ?? row?.note ?? row?.Note ?? row?.notes ?? row?.Notes ?? null);
  return {
    ...row,
    id: String(row?.id ?? row?.Id ?? `${row?.activityType ?? row?.ActivityType ?? 'activity'}-${row?.activityDate ?? row?.ActivityDate ?? Math.random()}`),
    activityType: String(row?.activityType ?? row?.ActivityType ?? ''),
    title: String(row?.title ?? row?.Title ?? ''),
    description: String(row?.description ?? row?.Description ?? ''),
    activityDate: String(row?.activityDate ?? row?.ActivityDate ?? row?.createdAt ?? row?.CreatedAt ?? ''),
    referenceId: row?.referenceId ?? row?.ReferenceId ?? null,
    userName: row?.userName ?? row?.UserName ?? null,
    userId: row?.userId ?? row?.UserId ?? null,
    durationFromPrevious: row?.durationFromPrevious ?? row?.DurationFromPrevious ?? null,
    comment: row?.comment ?? row?.Comment ?? text,
    remark: row?.remark ?? row?.Remark ?? text,
  } as TimelineItem;
};
const mergeCallTimelineItems = (timelineRows: any[], callRows: any[]): TimelineItem[] => {
  const timelineItems = timelineRows.map(normalizeTimelineItem);
  const existingCallIds = new Set(
    timelineItems
      .filter(item => /call/i.test(`${item.title ?? ''} ${item.activityType ?? ''}`))
      .flatMap(item => [String(item.id), item.referenceId == null ? '' : String(item.referenceId)]),
  );

  const callItems = callRows
    .map(toCallTimelineItem)
    .filter((item): item is TimelineItem => item !== null)
    .filter(item => !existingCallIds.has(String(item.referenceId ?? item.id)));

  return [...timelineItems, ...callItems];
};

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

  const [
    filterValue,
    setFilterValue,
  ] = useState<TimelineFilterValue>({
    category: 'All',
    sort: 'Newest',
  });

  const [timeline, setTimeline] =
    useState<TimelineItem[]>([]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (leadId) {
      loadTimeline();
    }
  }, [
    leadId,
    selectedActivities,
  ]);

  const loadTimeline = async () => {
    setLoading(true);
    try {
      const [timelineResult, callsResult, notesResult] = await Promise.allSettled([
        getLeadTimeline({ leadId }),
        getRecordingsByLeadId(leadId),
        getLeadCommunicationNotes(leadId),
      ]);

      const timelineRows = timelineResult.status === 'fulfilled'
        ? extractRows(timelineResult.value?.data)
        : [];
      const callRows = callsResult.status === 'fulfilled'
        ? extractRows(callsResult.value?.data)
        : [];
      const communicationRows = notesResult.status === 'fulfilled'
        ? extractRows(notesResult.value?.data)
        : [];

      if (timelineResult.status === 'rejected') {
        console.warn('[ActivityTimeline] Timeline API failed:', timelineResult.reason);
      }
      if (callsResult.status === 'rejected') {
        console.warn('[ActivityTimeline] Call log API failed:', callsResult.reason);
      }

      const communicationItems: TimelineItem[] = communicationRows.map((note: any) => ({
        id: `communication-note-${note.id ?? note.Id ?? note.createdAt ?? note.CreatedAt}`,
        activityType: 'Communication',
        title: 'Lead Communication Note',
        description: note.note ?? note.Note ?? 'Communication note',
        activityDate: String(note.createdAt ?? note.CreatedAt ?? ''),
        referenceId: String(note.id ?? note.Id ?? ''),
        userName: note.createdByName ?? note.CreatedByName ?? null,
        userId: note.createdBy ?? note.CreatedBy ?? null,
        durationFromPrevious: null,
        comment: note.note ?? note.Note ?? null,
        remark: null,
      }));
      setTimeline(mergeCallTimelineItems(timelineRows, callRows).concat(communicationItems));
    } catch (error) {
      console.log('[ActivityTimeline] Failed to load activity:', error);
      setTimeline([]);
    } finally {
      setLoading(false);
    }
  };

  /*
   * Apply category filter + sort
   * entirely on the client.
   */
  const visibleTimeline =
    useMemo(() => {
      let list = [...timeline];

      // CATEGORY FILTER
      if (
        filterValue.category ===
        'Communication'
      ) {
        list = list.filter(
          item =>
            item.activityType ===
            'Communication',
        );
      } else if (
        filterValue.category ===
        'Status'
      ) {
        list = list.filter(
          item =>
            item.activityType ===
            'Status',
        );
      } else if (
        filterValue.category ===
        'System'
      ) {
        list = list.filter(
          item =>
            item.activityType ===
            'System',
        );
      }

      // SORT
      list.sort((a, b) => {
        const aTime = new Date(
          a.activityDate,
        ).getTime();

        const bTime = new Date(
          b.activityDate,
        ).getTime();

        return filterValue.sort ===
          'Newest'
          ? bTime - aTime
          : aTime - bTime;
      });

      return list;
    }, [timeline, filterValue]);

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

            {/* ACTIVITY SELECTOR + DATE RANGE — temporarily hidden */}
      {/*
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
      </View>
      {/* FILTER + SORT DROPDOWN */}
      <View style={styles.filterDropdown}>
        <TimelineFilter
          value={filterValue}
          onChange={setFilterValue}
        />
      </View>

      {/* TIMELINE LIST */}
      <View style={styles.timelineArea}>
        {loading ? (
          <ActivityTimelineSkeleton count={3} />
        ) : visibleTimeline.length === 0 ? (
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

            <Text
              style={
                styles.emptyDescription
              }
            >
              There are no activities
              matching this filter for this
              lead yet.
            </Text>
          </View>
        ) : (
          <TimelineList
            data={visibleTimeline}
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

  filterDropdown: {
    marginTop: 10,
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

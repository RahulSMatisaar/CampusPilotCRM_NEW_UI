import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  Platform,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import {
  getLeadTimeline,
  getLeadCommunicationNotes,
} from '../../../api/leadApi';
import {
  getRecordingsByLeadId,
  downloadRecordingToCacheWithMeta,
} from '../../../api/callDetailsApi';

import {
  TimelineItem,
} from '../types/timeline.types';

import TimelineFilter, {
  TimelineFilterValue,
} from './ActivityTimeline/TimelineFilter';

import TimelineList
  from './ActivityTimeline/TimelineList';

import CallPlayerModal
  from './ActivityTimeline/CallPlayerModal';

import { ActivityTimelineSkeleton } from '../../../components/skeleton';
import { callSyncService } from '../../calling/services/callSyncService';
import { getFollowUps, isFollowUpDone } from '../../followup/services/followUpApi';
import {
  getIosUnsupportedAudioMessage,
  hasRecordingFile,
  isIosSupportedAudioFormat,
  parseCallDetails,
  resolveAudioExtension,
  resolveRecordingContentType,
  resolveRecordingFileName,
  safeDecodeUriComponent,
} from '../utils/callRecordingUtils';
import { File } from 'expo-file-system';
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';

const extractRows = (value: any): any[] => {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value.data)) return value.data;
  if (Array.isArray(value.items)) return value.items;
  if (Array.isArray(value.data?.data)) return value.data.data;
  if (Array.isArray(value.data?.items)) return value.data.items;
  return [];
};

const mergeCallTimelineItems = (
  timelineRows: any[],
  callRows: any[],
): TimelineItem[] => {
  const matchedCallIds = new Set<string>();

  const baseTimelineItems: TimelineItem[] = (timelineRows || []).map(
    (item: any, idx: number) => {
      const titleLooksLikeCall = (item.title || '').toLowerCase().includes('call') &&
        !/follow[ -]?up/i.test(item.title || '');
      const isCall = Boolean(
        item.activityType?.toLowerCase() === 'call' ||
        (item.activityType?.toLowerCase() === 'communication' && titleLooksLikeCall)
      );

      if (!isCall) {
        const text =
          item?.comment ??
          item?.Comment ??
          item?.remark ??
          item?.Remark ??
          item?.communicationNote ??
          item?.CommunicationNote ??
          item?.note ??
          item?.Note ??
          item?.notes ??
          item?.Notes ??
          item?.remarks ??
          item?.Remarks ??
          null;

        const eventText = `${item.activityType ?? item.eventType ?? item.EventType ?? ''} ${item.title ?? item.activityName ?? item.ActivityName ?? ''}`.toLowerCase();
        const lifecycleTitle = /lead.*(created|added)|create.*lead|new lead/.test(eventText) && text
          ? 'Lead created remark'
          : /lead.*(updated|edited|modified)|update.*lead|edit.*lead/.test(eventText) && text
            ? 'Lead update remark'
            : (item.title || 'Activity');
        return {
          id: String(item.id ?? `timeline-${idx}`),
          activityType: item.activityType || 'General',
          title: lifecycleTitle,
          description: item.description || '',
          activityDate: String(item.activityDate || new Date().toISOString()),
          referenceId: item.referenceId != null ? String(item.referenceId) : null,
          userName: item.userName ?? null,
          userId: item.userId ?? null,
          durationFromPrevious: item.durationFromPrevious ?? null,
          comment: item.comment ?? item.Comment ?? text,
          remark: item.remark ?? item.Remark ?? text,
          statusName: item.statusName ?? null,
          previousStatusName: item.previousStatusName ?? null,
          subStatusName: item.subStatusName ?? null,
          previousSubStatusName: item.previousSubStatusName ?? null,
        };
      }

      // Check for matching call in callRows
      const refId = item.referenceId ? String(item.referenceId) : null;
      const itemId = String(item.id || '').replace(/^call-/, '');

      const matchingCall = (callRows || []).find((call: any) => {
        const callId = String(
          call?.callId ?? call?.CallId ?? call?.id ?? call?.Id ?? '',
        );
        return (refId && callId === refId) || (itemId && callId === itemId);
      });

      if (matchingCall) {
        const callId = String(
          matchingCall?.callId ??
          matchingCall?.CallId ??
          matchingCall?.id ??
          matchingCall?.Id ??
          '',
        );
        if (callId) matchedCallIds.add(callId);

        const parsed = parseCallDetails(matchingCall);
        return {
          id: `call-${callId || item.id}`,
          activityType: 'Communication',
          title: parsed.displayTitle || item.title,
          description: item.description || parsed.description,
          activityDate: String(parsed.activityDate || item.activityDate),
          referenceId: callId || refId,
          userName: item.userName || parsed.userName,
          userId: item.userId || parsed.userId,
          durationFromPrevious: item.durationFromPrevious ?? null,
          isCall: true,
          rawRecording: matchingCall,
          callType: parsed.callType,
          callStatus: parsed.callStatus,
          duration: parsed.duration,
          hasRecording: parsed.hasRecording,
          phoneNumber: parsed.phoneNumber,
          callStartedAt: parsed.callStartedAt,
          callEndedAt: parsed.callEndedAt,
          rawFileName: parsed.rawFileName,
        };
      }

      // Timeline call without matching callRow
      const titleLower = (item.title || '').toLowerCase();
      const isIncoming = titleLower.includes('incoming');
      const isOutgoing = titleLower.includes('outgoing');
      const isMissed = titleLower.includes('missed');
      const isUnanswered = titleLower.includes('unanswered');
      const isRejected = titleLower.includes('rejected');
      const status = isMissed
        ? 'missed'
        : isUnanswered
        ? 'unanswered'
        : isRejected
        ? 'rejected'
        : 'completed';

      return {
        id: String(item.id || `call-${idx}`),
        activityType: 'Communication',
        title: item.title,
        description: item.description || 'Call activity',
        activityDate: String(item.activityDate || new Date().toISOString()),
        referenceId: refId,
        userName: item.userName ?? null,
        userId: item.userId ?? null,
        durationFromPrevious: item.durationFromPrevious ?? null,
        isCall: true,
        rawRecording: null,
        callType: isIncoming ? 'incoming' : isOutgoing ? 'outgoing' : 'unknown',
        callStatus: status,
        hasRecording: false,
      };
    },
  );

  // Append any callRows that were not matched to an existing timeline item
  for (const callRecord of callRows || []) {
    const callId = String(
      callRecord?.callId ??
      callRecord?.CallId ??
      callRecord?.id ??
      callRecord?.Id ??
      '',
    );
    if (callId && matchedCallIds.has(callId)) {
      continue;
    }

    const parsed = parseCallDetails(callRecord);
    if (!parsed.activityDate) continue;

    baseTimelineItems.push({
      id: `call-${callId || `${callRecord?.leadId ?? 'lead'}-${parsed.activityDate}`}`,
      activityType: 'Communication',
      title: parsed.displayTitle,
      description: parsed.description,
      activityDate: String(parsed.activityDate),
      referenceId: callId || null,
      userName: parsed.userName,
      userId: parsed.userId,
      durationFromPrevious: null,
      isCall: true,
      rawRecording: callRecord,
      callType: parsed.callType,
      callStatus: parsed.callStatus,
      duration: parsed.duration,
      hasRecording: parsed.hasRecording,
      phoneNumber: parsed.phoneNumber,
      callStartedAt: parsed.callStartedAt,
      callEndedAt: parsed.callEndedAt,
      rawFileName: parsed.rawFileName,
    });
  }

  return baseTimelineItems;
};

const buildFollowUpTimelineItems = (rows: any[], leadId: string): TimelineItem[] => {
  const events: TimelineItem[] = [];
  const firstValue = (...values: any[]) => values.find(value => value !== undefined && value !== null && String(value).trim() !== '');
  const read = (record: any, ...names: string[]) => {
    if (!record || typeof record !== 'object') return undefined;
    const wanted = new Set(names.map(name => name.toLowerCase().replace(/[^a-z0-9]/g, '')));
    const entry = Object.entries(record).find(([key]) => wanted.has(key.toLowerCase().replace(/[^a-z0-9]/g, '')));
    return entry?.[1];
  };
  const add = (row: any, eventKey: string, title: string, date: any, remark: any, description: string) => {
    const rowId = firstValue(row.id, row.Id, row.followUpId, row.FollowUpId, 'unknown');
    events.push({
      id: `follow-up-${rowId}-${eventKey}`,
      activityType: 'System',
      title,
      description,
      activityDate: date ? String(date) : '',
      referenceId: String(rowId),
      userName: firstValue(row.updatedByName, row.createdByName, row.userName, null),
      userId: firstValue(row.updatedBy, row.createdBy, row.userId, null),
      durationFromPrevious: null,
      followUpType: firstValue(read(row, 'communicationTypeName'), read(row, 'communicationType'), null),
      followUpStatus: firstValue(read(row, 'status'), read(row, 'statusName'), null),
      comment: remark ? String(remark) : null,
      remark: remark ? String(remark) : null,
    });
  };

  rows.filter(row => {
    const rowLeadId = firstValue(read(row, 'leadId'), read(read(row, 'lead'), 'id', 'leadId'));
    // getFollowUps is already queried with this leadId. Some backend versions
    // omit leadId from each returned row; only reject an explicit mismatch.
    return rowLeadId == null || String(rowLeadId) === String(leadId);
  }).forEach(row => {
    const rowId = firstValue(read(row, 'id'), read(row, 'followUpId'), 'unknown');
    const history = firstValue(read(row, 'history'), read(row, 'events'), read(row, 'activityHistory'), read(row, 'rescheduleHistory'), []);
    const historyRows = Array.isArray(history) ? history : [];
    const hasLifecycleHistory = historyRows.length > 0;

    if (hasLifecycleHistory) {
      let sawCreated = false;
      let sawRescheduled = false;
      let sawDone = false;
      historyRows.forEach((entry: any, index: number) => {
        const action = String(firstValue(read(entry, 'eventType'), read(entry, 'action'), read(entry, 'type'), read(entry, 'changeType'), read(entry, 'status'), read(entry, 'title'), '')).toLowerCase();
        const date = firstValue(read(entry, 'activityDate'), read(entry, 'changedAt'), read(entry, 'performedAt'), read(entry, 'createdAt'), read(entry, 'date'), read(entry, 'timestamp'));
        const remark = firstValue(read(entry, 'remark'), read(entry, 'reason'), read(entry, 'comment'), read(entry, 'notes'), read(entry, 'description'), '');
        if (/resched/.test(action)) { sawRescheduled = true; add(row, `rescheduled-${index}`, 'Follow-up rescheduled', date, remark, String(firstValue(read(entry, 'description'), 'Schedule changed'))); }
        else if (/done|complet/.test(action)) { sawDone = true; add(row, `done-${index}`, 'Follow-up marked done', date, remark, 'Follow-up completed'); }
        else if (/creat|schedul|plan/.test(action)) { sawCreated = true; add(row, `created-${index}`, 'Follow-up created / scheduled', date, remark, 'Follow-up scheduled'); }
      });
      const scheduledDate = firstValue(read(row, 'scheduledDate'), read(row, 'nextActionDate'), read(row, 'nextActionAt'), read(row, 'followUpDate'));
      const createdAt = firstValue(read(row, 'createdAt'), read(row, 'createdOn'), read(row, 'createdDate'), read(row, 'insertedAt'), scheduledDate);
      if (!sawCreated) add(row, 'created', 'Follow-up created / scheduled', createdAt, read(row, 'remark'), 'Follow-up scheduled');
      if (!sawRescheduled && (read(row, 'isRescheduled') || firstValue(read(row, 'rescheduledAt'), read(row, 'rescheduleReason')))) {
        add(row, 'rescheduled', 'Follow-up rescheduled', firstValue(read(row, 'rescheduledAt'), read(row, 'updatedAt')), firstValue(read(row, 'rescheduleReason'), read(row, 'reason'), ''), `New schedule: ${String(scheduledDate ?? '').slice(0, 16)} ${String(read(row, 'scheduledTime') ?? '').slice(0, 5)}`.trim());
      }
      if (!sawDone && isFollowUpDone(row as any)) {
        add(row, 'done', 'Follow-up marked done', firstValue(read(row, 'completedAt'), read(row, 'doneAt'), read(row, 'markedDoneAt'), read(row, 'updatedAt')), firstValue(read(row, 'completionRemark'), read(row, 'doneRemark'), read(row, 'completedRemark'), read(row, 'completedComment'), ''), 'Follow-up completed');
      }
      return;
    }

    const scheduledDate = firstValue(read(row, 'scheduledDate'), read(row, 'nextActionDate'), read(row, 'nextActionAt'), read(row, 'followUpDate'));
    const createdAt = firstValue(read(row, 'createdAt'), read(row, 'createdOn'), read(row, 'createdDate'), read(row, 'insertedAt'), scheduledDate);
    add(row, 'created', 'Follow-up created / scheduled', createdAt, read(row, 'remark'), `Scheduled for ${String(scheduledDate ?? '').slice(0, 16)} ${String(read(row, 'scheduledTime') ?? '').slice(0, 5)}`.trim());

    if (read(row, 'isRescheduled') || firstValue(read(row, 'rescheduledAt'), read(row, 'rescheduleReason'))) {
      const changedAt = firstValue(read(row, 'rescheduledAt'), read(row, 'updatedAt'));
      add(row, 'rescheduled', 'Follow-up rescheduled', changedAt, firstValue(read(row, 'rescheduleReason'), read(row, 'reason'), ''), `New schedule: ${String(scheduledDate ?? '').slice(0, 16)} ${String(read(row, 'scheduledTime') ?? '').slice(0, 5)}`.trim());
    }

    if (isFollowUpDone(row as any)) {
      const doneAt = firstValue(read(row, 'completedAt'), read(row, 'doneAt'), read(row, 'markedDoneAt'), read(row, 'updatedAt'));
      const completionRemark = firstValue(read(row, 'completionRemark'), read(row, 'doneRemark'), read(row, 'completedRemark'), read(row, 'completedComment'), '');
      add(row, 'done', 'Follow-up marked done', doneAt, completionRemark, 'Follow-up completed');
    }
  });
  return events;
};

export default function ActivityTimeline({
  leadId,
}: {
  leadId: string;
}) {
  const [filterValue, setFilterValue] = useState<TimelineFilterValue>({
    category: 'All',
    sort: 'Newest',
  });

  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [callRows, setCallRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Audio player integration
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);

  const [playingCallId, setPlayingCallId] = useState<number | null>(null);
  const [playerVisible, setPlayerVisible] = useState(false);
  const [currentRecording, setCurrentRecording] = useState<any | null>(null);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const playbackRequestIdRef = useRef(0);
  const downloadAbortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', status => {
      console.log('[ActivityTimeline AudioPlayer] STATUS =>', status);
    });

    return () => {
      subscription.remove();
    };
  }, [player]);

  useEffect(() => {
    if (playerVisible && !playerLoading && playerStatus?.error) {
      setPlayerError(prev => prev || String(playerStatus.error));
    }
  }, [playerVisible, playerLoading, playerStatus?.error]);

  useEffect(() => {
    return () => {
      playbackRequestIdRef.current += 1;
      downloadAbortControllerRef.current?.abort();
      downloadAbortControllerRef.current = null;
      try {
        player.pause();
      } catch {
        // ignore
      }
    };
  }, [player]);

  const loadTimeline = async () => {
    setLoading(true);
    try {
      const [timelineResult, callsResult, notesResult, followUpsResult] = await Promise.allSettled([
        getLeadTimeline({ leadId }),
        getRecordingsByLeadId(leadId),
        getLeadCommunicationNotes(leadId),
        getFollowUps(1, 100, leadId),
      ]);

      const timelineRows =
        timelineResult.status === 'fulfilled'
          ? extractRows(timelineResult.value?.data)
          : [];
      const calls =
        callsResult.status === 'fulfilled'
          ? extractRows(callsResult.value?.data)
          : [];
      const communicationRows =
        notesResult.status === 'fulfilled'
          ? extractRows(notesResult.value?.data)
          : [];
      const followUpRows = followUpsResult.status === 'fulfilled'
        ? followUpsResult.value.data
        : [];
      if (followUpsResult.status === 'rejected') {
        console.warn('[ActivityTimeline] Follow-up history load failed:', followUpsResult.reason);
      }

      if (timelineResult.status === 'rejected') {
        console.warn(
          '[ActivityTimeline] Timeline API failed:',
          timelineResult.reason,
        );
      }
      if (callsResult.status === 'rejected') {
        console.warn(
          '[ActivityTimeline] Call log API failed:',
          callsResult.reason,
        );
      }
      if (notesResult.status === 'rejected') {
        console.warn(
          '[ActivityTimeline] Communication notes API failed:',
          notesResult.reason,
        );
      }

      setCallRows(calls);

      const communicationItems: TimelineItem[] = communicationRows.map(
        (note: any) => ({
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
        }),
      );

      const serverTimeline = mergeCallTimelineItems(timelineRows, calls);
      const followUpItems = buildFollowUpTimelineItems(followUpRows, leadId).filter(event =>
        !serverTimeline.some(item => item.referenceId === event.referenceId && /follow.?up/i.test(`${item.activityType} ${item.title}`) && /created|schedul|reschedul|done/i.test(item.title)),
      );
      setTimeline(serverTimeline.concat(communicationItems, followUpItems));
    } catch (error) {
      console.log('[ActivityTimeline] Failed to load activity:', error);
      setTimeline([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (leadId) {
      void loadTimeline();
    }

    const unsubscribe = callSyncService.subscribeLead(leadId, record => {
      if (record?.status === 'synced') {
        void loadTimeline();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [leadId]);

  // Total recording count based on available recordings
  const totalRecordingsCount = useMemo(() => {
    const withFiles = callRows.filter(hasRecordingFile).length;
    return withFiles > 0 ? withFiles : callRows.length;
  }, [callRows]);

  const handleClosePlayer = () => {
    playbackRequestIdRef.current += 1;
    downloadAbortControllerRef.current?.abort();
    downloadAbortControllerRef.current = null;
    try {
      player.pause();
    } catch {
      // ignore
    }
    setPlayerLoading(false);
    setPlayerError(null);
    setPlayingCallId(null);
    setPlayerVisible(false);
  };

  // Handle Play Recording
  const handlePlay = async (recording: any) => {
    downloadAbortControllerRef.current?.abort();
    const requestId = ++playbackRequestIdRef.current;
    const abortController = new AbortController();
    downloadAbortControllerRef.current = abortController;

    const rawCallId =
      recording?.callId ??
      recording?.CallId ??
      recording?.referenceId ??
      recording?.ReferenceId ??
      recording?.id ??
      recording?.Id ??
      0;

    const parsedCallId = Number(
      typeof rawCallId === 'string'
        ? rawCallId.replace(/^call-/, '').trim()
        : rawCallId,
    );
    const callId = Number.isFinite(parsedCallId) && parsedCallId > 0 ? parsedCallId : 0;

    try {
      try {
        player.pause();
      } catch {
        // ignore
      }

      setCurrentRecording(recording);
      setPlayerError(null);
      setPlayerLoading(true);
      setPlayerVisible(true);
      setPlayingCallId(callId || null);

      if (!callId) {
        throw new Error('Recording identifier is missing for this call.');
      }

      const rawFileName = resolveRecordingFileName(recording);
      const fileName = safeDecodeUriComponent(rawFileName);
      const metaContentType = resolveRecordingContentType(recording);

      if (
        Platform.OS === 'ios' &&
        !isIosSupportedAudioFormat({
          fileName,
          contentType: metaContentType,
        })
      ) {
        const extHint = resolveAudioExtension({
          fileName,
          contentType: metaContentType,
        });
        setPlayerError(getIosUnsupportedAudioMessage(extHint));
        setPlayerLoading(false);
        return;
      }

      const downloaded = await downloadRecordingToCacheWithMeta(callId, fileName, {
        signal: abortController.signal,
        contentTypeHint: metaContentType,
      });

      if (abortController.signal.aborted || playbackRequestIdRef.current !== requestId) {
        return;
      }

      if (
        Platform.OS === 'ios' &&
        !isIosSupportedAudioFormat({
          fileName: downloaded.fileName,
          contentType: downloaded.contentType ?? metaContentType,
          detectedExt: downloaded.detectedExt,
        })
      ) {
        try {
          const unsupportedFile = new File(downloaded.uri);
          if (unsupportedFile.exists) {
            unsupportedFile.delete();
          }
        } catch {
          // ignore cleanup failure
        }
        const extHint = downloaded.detectedExt ?? downloaded.extension;
        setPlayerError(getIosUnsupportedAudioMessage(extHint));
        setPlayerLoading(false);
        return;
      }

      if (Platform.OS === 'ios') {
        try {
          await setAudioModeAsync({
            playsInSilentMode: true,
            interruptionMode: 'doNotMix',
            allowsRecording: false,
            shouldPlayInBackground: false,
          });
        } catch (audioModeError) {
          console.warn('[ActivityTimeline] setAudioModeAsync failed:', audioModeError);
        }

        if (abortController.signal.aborted || playbackRequestIdRef.current !== requestId) {
          return;
        }
      }

      console.log('[AudioPlayer] File URI =>', downloaded.uri);
      player.replace({ uri: downloaded.uri });
      player.play();
      setPlayerLoading(false);
    } catch (error: any) {
      if (
        abortController.signal.aborted ||
        playbackRequestIdRef.current !== requestId ||
        error?.name === 'AbortError'
      ) {
        return;
      }
      console.log('PLAY RECORDING ERROR =>', error);
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Unable to load call recording. Please try again.';
      setPlayerError(message);
      setPlayerLoading(false);
    } finally {
      if (playbackRequestIdRef.current === requestId) {
        setPlayingCallId(null);
      }
    }
  };

  /*
   * Apply category filter + sort
   * entirely on the client.
   */
  const visibleTimeline = useMemo(() => {
    let list = [...timeline];

    // CATEGORY FILTER
    if (filterValue.category === 'Communication') {
      list = list.filter(item => String(item.activityType || '').trim().toLowerCase() === 'communication');
    } else if (filterValue.category === 'Status') {
      list = list.filter(item => String(item.activityType || '').trim().toLowerCase() === 'status');
    } else if (filterValue.category === 'System') {
      list = list.filter(item => String(item.activityType || '').trim().toLowerCase() === 'system');
    }

    // SORT
    list.sort((a, b) => {
      const aParsed = Date.parse(a.activityDate);
      const bParsed = Date.parse(b.activityDate);
      const aTime = Number.isFinite(aParsed) ? aParsed : 0;
      const bTime = Number.isFinite(bParsed) ? bParsed : 0;

      return filterValue.sort === 'Newest'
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
          <Text
            style={styles.title}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Activity Timeline
          </Text>

          <Text
            style={styles.subtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Track lead activity and call recordings
          </Text>
        </View>
      </View>

      {/* CALL RECORDINGS SECTION HEADER */}
      <View style={styles.recordingsSummaryCard}>
        <View style={styles.recordingsHeaderIcon}>
          <MaterialIcons
            name="mic"
            size={18}
            color="#596AF0"
          />
        </View>

        <View style={styles.recordingsHeaderText}>
          <Text
            style={styles.recordingsTitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Call Recordings
          </Text>

          <Text
            style={styles.recordingsSubtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Recorded conversations with this lead
          </Text>
        </View>

        {!loading && (
          <View style={styles.countBadge}>
            <Text
              style={[styles.countText, Platform.OS === 'ios' && styles.tabularNums]}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {totalRecordingsCount}
            </Text>
          </View>
        )}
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

            <Text
              style={styles.emptyTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              No activities found
            </Text>

            <Text
              style={styles.emptyDescription}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              There are no activities matching this filter for this lead yet.
            </Text>
          </View>
        ) : (
          <TimelineList
            data={visibleTimeline}
            onPlay={handlePlay}
            playingCallId={playingCallId}
          />
        )}
      </View>

      {/* AUDIO PLAYER MODAL */}
      <CallPlayerModal
        visible={playerVisible}
        onClose={handleClosePlayer}
        player={player}
        playerStatus={playerStatus}
        recording={currentRecording}
        loading={playerLoading}
        error={playerError}
        onRetry={() => {
          if (currentRecording) {
            void handlePlay(currentRecording);
          }
        }}
      />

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
    minWidth: Platform.OS === 'ios' ? 0 : undefined,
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

  recordingsSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FD',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E9EBF0',
  },

  recordingsHeaderIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  recordingsHeaderText: {
    flex: 1,
    minWidth: Platform.OS === 'ios' ? 0 : undefined,
  },

  recordingsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#292E3E',
  },

  recordingsSubtitle: {
    marginTop: 1.5,
    fontSize: 9,
    color: '#9298A7',
  },

  countBadge: {
    minWidth: 26,
    height: 26,
    paddingHorizontal: 7,
    borderRadius: 9,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E0E3FF',
  },

  countText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#596AF0',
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

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});

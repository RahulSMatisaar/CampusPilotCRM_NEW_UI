import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { TimelineItem } from '../../types/timeline.types';
import {
  CallType,
  formatCallDateTime,
  formatRecordingDuration,
  getCallStatusInfo,
  getDirectionInfo,
  hasRecordingFile,
  resolveCallType,
  resolveRecordingFileName,
} from '../../utils/callRecordingUtils';

export interface TimelineCallCardProps {
  item: TimelineItem;
  onPlay: (recording: any) => void;
  isPlayingThis: boolean;
}

export default function TimelineCallCard({
  item,
  onPlay,
  isPlayingThis,
}: TimelineCallCardProps) {
  const recording = item.rawRecording;

  // Metadata object extraction
  const metadataObj = (() => {
    const raw = recording?.metadata ?? recording?.Metadata;
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  })();

  // 1. Resolve Call Type (incoming / outgoing / unknown)
  const callType: CallType = (() => {
    if (item.callType && item.callType !== 'unknown') {
      return item.callType;
    }
    const metaType = metadataObj?.callType;
    if (metaType === 'incoming' || metaType === 'outgoing') {
      return metaType;
    }
    if (recording) {
      return resolveCallType(recording);
    }
    const titleLower = (item.title || '').toLowerCase();
    if (titleLower.includes('incoming')) return 'incoming';
    if (titleLower.includes('outgoing')) return 'outgoing';
    return 'unknown';
  })();

  const isIncoming = callType === 'incoming';
  const isOutgoing = callType === 'outgoing';

  // 2. Resolve Call Status
  const rawCallStatus =
    item.callStatus ??
    metadataObj?.callStatus ??
    metadataObj?.CallStatus ??
    metadataObj?.call_status ??
    recording?.callStatus ??
    recording?.CallStatus;

  const normalizedCallStatus = (() => {
    if (typeof rawCallStatus === 'string' && rawCallStatus.trim().length > 0) {
      return rawCallStatus.trim().toLowerCase();
    }
    const titleLower = (item.title || '').toLowerCase();
    if (titleLower.includes('missed')) return 'missed';
    if (titleLower.includes('unanswered')) return 'unanswered';
    if (titleLower.includes('rejected')) return 'rejected';
    if (titleLower.includes('cancelled') || titleLower.includes('canceled')) return 'cancelled';
    return 'completed';
  })();

  const isMissed =
    normalizedCallStatus === 'missed' ||
    normalizedCallStatus.includes('miss');
  const isUnanswered =
    normalizedCallStatus === 'unanswered' ||
    normalizedCallStatus.includes('unanswered');
  const isRejected =
    normalizedCallStatus === 'rejected' ||
    normalizedCallStatus.includes('reject');
  const isCancelled =
    normalizedCallStatus === 'cancelled' ||
    normalizedCallStatus === 'canceled' ||
    normalizedCallStatus.includes('cancel');
  const isMissedUnansweredOrRejected = isMissed || isUnanswered || isRejected || isCancelled;

  // Completed call = any call that is not missed, unanswered, rejected, or cancelled
  const isCompletedCall = !isMissedUnansweredOrRejected;

  const callProvider = String(
    recording?.provider ??
    recording?.Provider ??
    metadataObj?.provider ??
    metadataObj?.Provider ??
    '',
  )
    .trim()
    .toLowerCase();

  const isIosCallLog =
    callProvider === 'ios-tel' ||
    callProvider === 'ios-manual' ||
    Platform.OS === 'ios';

  // 3. Resolve status badge info (only for non-completed: missed, unanswered, rejected, cancelled - NEVER COMPLETED)
  const statusInfo = isMissedUnansweredOrRejected
    ? getCallStatusInfo(normalizedCallStatus)
    : null;

  // 4. Direction info (label, badge, color, icon)
  const directionInfo = getDirectionInfo(callType);

  // 5. Card icon & styling
  const iconName = isMissedUnansweredOrRejected
    ? isIncoming
      ? 'call-missed'
      : isOutgoing
      ? 'call-missed-outgoing'
      : 'call-missed'
    : isIncoming
    ? 'call-received'
    : isOutgoing
    ? 'call-made'
    : 'call';

  const iconColor = isMissedUnansweredOrRejected
    ? isUnanswered
      ? '#D97706'
      : isCancelled
      ? '#6B7280'
      : '#DC2626'
    : isIncoming
    ? '#18A66A'
    : isOutgoing
    ? '#596AF0'
    : '#9298A7';

  const iconBg = isMissedUnansweredOrRejected
    ? isUnanswered
      ? '#FEF3C7'
      : isCancelled
      ? '#F3F4F6'
      : '#FEE2E2'
    : isIncoming
    ? '#E9F8F1'
    : isOutgoing
    ? '#EEF0FF'
    : '#F2F3F7';

  // 6. Check recording availability & downloadUrl
  const rawDownloadUrl =
    recording?.downloadUrl ??
    recording?.DownloadUrl ??
    (item as any)?.downloadUrl ??
    (item as any)?.DownloadUrl;

  const isDownloadUrlNull =
    rawDownloadUrl === null ||
    rawDownloadUrl === undefined ||
    (typeof rawDownloadUrl === 'string' &&
      (rawDownloadUrl.trim().length === 0 || rawDownloadUrl.trim().toLowerCase() === 'null'));

  const hasFile = recording
    ? hasRecordingFile(recording) &&
      (!('downloadUrl' in recording || 'DownloadUrl' in recording) || !isDownloadUrlNull)
    : Boolean(item.hasRecording);

  // 7. Duration
  const durationSeconds = Number(
    item.duration ??
    metadataObj?.duration ??
    recording?.duration ??
    recording?.Duration ??
    recording?.durationSeconds ??
    0
  );

  // 8. Display Title
  const rawFileName = recording ? resolveRecordingFileName(recording) : item.rawFileName;
  const phoneNumber =
    item.phoneNumber ??
    metadataObj?.number ??
    metadataObj?.phoneNumber ??
    recording?.phoneNumber ??
    recording?.number;

  const displayTitle = isMissedUnansweredOrRejected
    ? isIncoming
      ? 'Incoming Call'
      : isOutgoing
      ? 'Outgoing Call'
      : 'Call'
    : !hasFile
    ? phoneNumber || (item.referenceId ? `Call #${item.referenceId}` : (isIncoming ? 'Incoming Call' : isOutgoing ? 'Outgoing Call' : 'Call Log'))
    : rawFileName || (isIncoming ? 'Incoming Call' : isOutgoing ? 'Outgoing Call' : 'Call Recording');

  // 9. Date and timestamps
  const dateString =
    item.activityDate ??
    metadataObj?.callDateTime ??
    metadataObj?.callStartedAt ??
    recording?.callDateTime ??
    recording?.CallDateTime ??
    recording?.createdAt;

  const formattedDate = formatCallDateTime(dateString);

  // 10. Handle Play action
  const handlePlayPress = () => {
    if (recording) {
      onPlay(recording);
    } else {
      onPlay(item);
    }
  };

  return (
    <View style={styles.recordingCard}>

      {/* CARD HEADER */}
      <View style={styles.recordingHeader}>

        {/* CALL ICON */}
        <View style={[styles.callIcon, { backgroundColor: iconBg }]}>
          <MaterialIcons
            name={iconName}
            size={18}
            color={iconColor}
          />
        </View>

        {/* TITLE & BADGES AREA */}
        <View style={styles.recordingTitleArea}>
          <View style={styles.titleRow}>
            <Text
              style={styles.recordingFileName}
              numberOfLines={2}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {displayTitle}
            </Text>

            {/* DIRECTION BADGE (Incoming / Outgoing) */}
            <View
              style={[
                styles.directionBadge,
                { backgroundColor: directionInfo.bg },
              ]}
            >
              <Text
                style={[
                  styles.directionBadgeText,
                  { color: directionInfo.color },
                ]}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
              >
                {directionInfo.badgeText}
              </Text>
            </View>

            {/* STATUS BADGE (MISSED / UNANSWERED / REJECTED / CANCELLED - NEVER COMPLETED) */}
            {statusInfo && statusInfo.badgeText !== 'COMPLETED' && (
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusInfo.bg },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: statusInfo.color },
                  ]}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
                >
                  {statusInfo.badgeText}
                </Text>
              </View>
            )}
          </View>

          {/* DATE & TIME */}
          <Text
            style={[styles.recordingDate, Platform.OS === 'ios' && styles.tabularNums]}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            {formattedDate}
          </Text>
        </View>

        {/* DURATION BADGE */}
        {!isMissedUnansweredOrRejected && durationSeconds > 0 && (
          <View style={[styles.durationBadge, Platform.OS === 'ios' && { flexShrink: 0 }]}>
            <MaterialIcons
              name="schedule"
              size={12}
              color="#697080"
            />
            <Text
              style={[styles.recordingDuration, Platform.OS === 'ios' && styles.tabularNums]}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {formatRecordingDuration(durationSeconds)}
            </Text>
          </View>
        )}

      </View>

      {/* FOOTER: PLAY BUTTON FOR RECORDINGS, NOTICE ONLY FOR COMPLETED CALLS WITHOUT RECORDING */}
      {hasFile ? (
        <View style={styles.recordingFooter}>
          <TouchableOpacity
            style={[styles.playButton, Platform.OS === 'ios' && styles.iosPlayButton]}
            activeOpacity={0.8}
            onPress={handlePlayPress}
            disabled={isPlayingThis}
            accessibilityRole="button"
            accessibilityLabel={isPlayingThis ? 'Loading recording' : 'Play recording'}
          >
            <MaterialIcons
              name={isPlayingThis ? 'hourglass-empty' : 'play-arrow'}
              size={18}
              color="#FFFFFF"
            />
            <Text
              style={styles.playText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {isPlayingThis ? 'Loading...' : 'Play Recording'}
            </Text>
          </TouchableOpacity>

          <View style={styles.audioHint}>
            <MaterialIcons
              name="headset"
              size={13}
              color="#9298A7"
            />
            <Text
              style={styles.audioHintText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              Recording available
            </Text>
          </View>
        </View>
      ) : isCompletedCall && !isIosCallLog ? (
        <View style={styles.callLogFooter}>
          <View style={styles.callLogNotice}>
            <MaterialIcons
              name="info-outline"
              size={14}
              color="#D97706"
              style={styles.callLogNoticeIcon}
            />
            <Text
              style={styles.callLogNoticeText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              Maybe you used Google Dialer or the recording option was not enabled
            </Text>
          </View>
        </View>
      ) : isCompletedCall && isIosCallLog ? (
        <View style={styles.callLogFooter}>
          <View style={[styles.callLogNotice, styles.iosCallLogNotice]}>
            <MaterialIcons
              name="info-outline"
              size={14}
              color="#596AF0"
              style={styles.callLogNoticeIcon}
            />
            <Text
              style={[styles.callLogNoticeText, styles.iosCallLogNoticeText]}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {callProvider === 'ios-manual'
                ? 'Manually logged call'
                : 'Call logged from iOS'}
            </Text>
          </View>
        </View>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  recordingCard: {
    backgroundColor: '#F8F9FB',
    borderRadius: 14,
    padding: 12,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#E9EBF0',
    shadowColor: '#252A3A',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },

  recordingHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  callIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  recordingTitleArea: {
    flex: 1,
    minWidth: 0,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },

  recordingFileName: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    color: '#3B4251',
    flexShrink: 1,
  },

  directionBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },

  directionBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },

  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },

  statusBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },

  recordingDate: {
    marginTop: 4,
    fontSize: 9.5,
    color: '#9298A7',
  },

  durationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EC',
  },

  recordingDuration: {
    marginLeft: 3,
    fontSize: 8.5,
    fontWeight: '600',
    color: '#697080',
  },

  recordingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#E7E9EE',
  },

  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#596AF0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },

  playText: {
    marginLeft: 4,
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 10,
  },

  audioHint: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  audioHintText: {
    marginLeft: 4,
    fontSize: 9,
    color: '#9298A7',
    fontWeight: '600',
  },

  callLogFooter: {
    marginTop: 9,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E7E9EE',
  },

  callLogNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },

  callLogNoticeIcon: {
    marginRight: 6,
  },

  callLogNoticeText: {
    flex: 1,
    fontSize: 9.5,
    lineHeight: 14,
    color: '#92400E',
    fontWeight: '500',
  },

  iosCallLogNotice: {
    backgroundColor: '#F4F6FB',
    borderColor: '#E2E6F2',
  },

  iosCallLogNoticeText: {
    color: '#5B6478',
  },

  iosPlayButton: {
    minHeight: 44,
  },

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});

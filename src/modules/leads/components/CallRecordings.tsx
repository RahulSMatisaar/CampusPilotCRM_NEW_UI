import React, {
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Modal from '../../../components/TrackedModal';

import {
  getRecordingsByLeadId,
  downloadRecordingToCache,
} from '../../../api/callDetailsApi';

import {
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import { CallRecordingsSkeleton } from '../../../components/skeleton';
import { callSyncService } from '../../calling/services/callSyncService';

import MaterialIcons
  from 'react-native-vector-icons/MaterialIcons';

import Slider
  from '@react-native-community/slider';

/* =========================================================
   CALL TYPE HELPER (reads callType from metadata JSON)
========================================================= */
type CallType = 'incoming' | 'outgoing' | 'unknown';

const getCallTypeFromMetadata = (
  metadata?: string | null,
): CallType => {
  if (!metadata) return 'unknown';

  try {
    const parsed = JSON.parse(metadata);
    const type = parsed?.callType;

    if (type === 'incoming' || type === 'outgoing') {
      return type;
    }
    return 'unknown';
  } catch {
    console.log(
      '[CallType] Failed to parse metadata =>',
      metadata,
    );
    return 'unknown';
  }
};

const resolveCallType = (recording: any): CallType => {
  const direct = recording?.callType ?? recording?.CallType;
  if (typeof direct === 'string') {
    const lower = direct.toLowerCase();
    if (lower === 'incoming' || lower === 'outgoing') {
      return lower;
    }
  }
  const metadata = recording?.metadata ?? recording?.Metadata;
  return getCallTypeFromMetadata(metadata);
};

const resolveRecordingFileName = (
  recording: any,
  index?: number,
): string => {
  if (!recording) {
    return index !== undefined ? `Call Recording ${index + 1}` : 'Call Recording';
  }

  const clean = (val?: string | null): string => {
    if (!val || typeof val !== 'string') return '';
    let res = val.trim();
    // Strip URL or directory path prefix if present
    res = res.split('/').pop()?.split('\\').pop()?.split('?')[0] ?? res;
    try {
      res = decodeURIComponent(res);
    } catch {
      // ignore
    }
    return res.trim();
  };

  // 1. Direct name properties
  const direct =
    recording.fileName ??
    recording.FileName ??
    recording.recordingName ??
    recording.RecordingName ??
    recording.originalFileName ??
    recording.OriginalFileName ??
    recording.storedFileName ??
    recording.StoredFileName ??
    recording.name ??
    recording.Name;

  const directClean = clean(direct);
  if (directClean) {
    return directClean;
  }

  // 2. Metadata JSON property
  const metadata = recording.metadata ?? recording.Metadata;
  if (metadata) {
    try {
      const parsed =
        typeof metadata === 'string'
          ? JSON.parse(metadata)
          : metadata;
      const metaName =
        parsed?.fileName ??
        parsed?.recordingName ??
        parsed?.originalFileName ??
        parsed?.name;
      const metaClean = clean(metaName);
      if (metaClean) {
        return metaClean;
      }
    } catch {
      // ignore JSON parse error
    }
  }

  // 3. Path or URL properties (filePath, recordingPath, recordingUrl, fileUrl, url)
  const pathOrUrl =
    recording.filePath ??
    recording.FilePath ??
    recording.recordingPath ??
    recording.RecordingPath ??
    recording.recordingUrl ??
    recording.RecordingUrl ??
    recording.fileUrl ??
    recording.FileUrl ??
    recording.url ??
    recording.Url;

  const pathClean = clean(pathOrUrl);
  if (pathClean) {
    return pathClean;
  }

  // 4. Fallback: Call ID or index
  const callId =
    recording.callId ??
    recording.CallId ??
    recording.id ??
    recording.Id;
  if (callId) {
    return `Call-${callId}`;
  }

  return index !== undefined
    ? `Call Recording ${index + 1}`
    : 'Call Recording';
};

export default function CallRecordings({
  leadId,
}: {
  leadId: string;
}) {
  const insets = useSafeAreaInsets();
  const player = useAudioPlayer(null);

  const playerStatus =
    useAudioPlayerStatus(player);

  useEffect(() => {
    const subscription =
      player.addListener(
        'playbackStatusUpdate',
        status => {
          console.log(
            '[AudioPlayer] STATUS =>',
            status,
          );
        },
      );

    return () =>
      subscription.remove();
  }, [player]);

  const [
    recordings,
    setRecordings,
  ] = useState<any[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);

  const [
    playingCallId,
    setPlayingCallId,
  ] = useState<number | null>(null);

  const [
    playerVisible,
    setPlayerVisible,
  ] = useState(false);

  const [
    currentRecording,
    setCurrentRecording,
  ] = useState<any | null>(null);

  useEffect(() => {
    loadRecordings();

    const unsubscribe = callSyncService.subscribeLead(leadId, (record) => {
      if (record?.status === 'synced') {
        loadRecordings();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [leadId]);

  const loadRecordings =
    async () => {
      try {
        setLoading(true);
        setError(null);

        const response =
          await getRecordingsByLeadId(
            leadId,
          );

        console.log(
          'CALL RECORDINGS =>',
          JSON.stringify(
            response.data,
            null,
            2,
          ),
        );

        setRecordings(
          response.data?.data ?? [],
        );
      } catch (error) {
        console.log(
          'LOAD RECORDINGS ERROR =>',
          error,
        );

        setError(
          'Unable to load call recordings.',
        );
      } finally {
        setLoading(false);
      }
    };

  const formatTime =
    (seconds: number = 0) => {
      const minutes =
        Math.floor(seconds / 60);

      const remainingSeconds =
        Math.floor(seconds % 60);

      return `${minutes}:${String(
        remainingSeconds,
      ).padStart(2, '0')}`;
    };

  const formatRecordingDuration =
    (seconds: number = 0) => {
      if (seconds < 60) {
        return `${seconds} sec`;
      }

      const minutes =
        Math.floor(seconds / 60);

      const remainingSeconds =
        seconds % 60;

      if (minutes < 60) {
        return `${minutes} min ${remainingSeconds} sec`;
      }

      const hours =
        Math.floor(minutes / 60);

      const remainingMinutes =
        minutes % 60;

      return `${hours} hr ${remainingMinutes} min`;
    };

  const formatTimeOnly = (isoString?: string): string => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return String(isoString);
      return d.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    } catch {
      return String(isoString);
    }
  };

  const handlePlay =
    async (recording: any) => {
      try {
        const callId =
          recording?.callId ??
          recording?.CallId ??
          recording?.id ??
          recording?.Id ??
          0;

        setCurrentRecording(
          recording,
        );

        setPlayerVisible(true);

        setPlayingCallId(
          callId,
        );

        const rawFileName =
          resolveRecordingFileName(
            recording,
          );

        const fileName =
          decodeURIComponent(
            rawFileName,
          );

        const fileUri =
          await downloadRecordingToCache(
            callId,
            fileName,
          );

        console.log(
          '[AudioPlayer] File URI =>',
          fileUri,
        );

        player.replace({
          uri: fileUri,
        });

        console.log(
          '[AudioPlayer] Starting playback',
        );

        player.play();
      } catch (error) {
        console.log(
          'PLAY RECORDING ERROR =>',
          error,
        );
      } finally {
        setPlayingCallId(null);
      }
    };

  return (
    <View style={styles.recordingsContainer}>

      {/* HEADER */}
      <View style={styles.header}>

        <View style={styles.headerIcon}>
          <MaterialIcons
            name="mic"
            size={19}
            color="#596AF0"
          />
        </View>

        <View style={styles.headerText}>
          <Text style={styles.recordingsTitle}>
            Call Recordings
          </Text>

          <Text style={styles.recordingsSubtitle}>
            Recorded conversations with this lead
          </Text>
        </View>

        {!loading &&
          !error &&
          recordings.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>
                {recordings.length}
              </Text>
            </View>
          )}

      </View>

      {/* CONTENT */}
      <View style={styles.content}>

        {loading ? (
          <CallRecordingsSkeleton count={3} />
        ) : error ? (
          <View style={styles.stateContainer}>

            <View style={styles.stateIcon}>
              <MaterialIcons
                name="error-outline"
                size={24}
                color="#596AF0"
              />
            </View>

            <Text style={styles.stateTitle}>
              Unable to load recordings
            </Text>

            <Text style={styles.stateText}>
              {error}
            </Text>

          </View>
        ) : recordings.length === 0 ? (
          <View style={styles.stateContainer}>

            <View style={styles.stateIcon}>
              <MaterialIcons
                name="mic-none"
                size={24}
                color="#596AF0"
              />
            </View>

            <Text style={styles.stateTitle}>
              No call recordings
            </Text>

            <Text style={styles.stateText}>
              No recorded calls were found for this lead.
            </Text>

          </View>
        ) : (
          recordings.map(
            (recording, index) => {
              const callId =
                recording?.callId ??
                recording?.CallId ??
                recording?.id ??
                recording?.Id;

              const uniqueKey =
                callId !== undefined && callId !== null
                  ? `recording-${callId}-${index}`
                  : `recording-${resolveRecordingFileName(recording, index)}-${index}`;

              const isPlayingThis =
                callId !== undefined &&
                callId !== null &&
                playingCallId === callId;

              const rawRecordingFile =
                recording?.fileName ??
                recording?.FileName ??
                recording?.recording ??
                recording?.Recording ??
                recording?.recordingName ??
                recording?.RecordingName ??
                recording?.downloadUrl ??
                recording?.DownloadUrl;

              const hasRecordingFile = Boolean(
                rawRecordingFile &&
                (typeof rawRecordingFile === 'object' ||
                  (typeof rawRecordingFile === 'string' &&
                    rawRecordingFile.trim().length > 0 &&
                    rawRecordingFile.trim().toLowerCase() !== 'null'))
              );

              const rawContentType =
                recording?.contentType ??
                recording?.ContentType ??
                recording?.recordingContentType ??
                recording?.RecordingContentType;

              const isContentTypeNull =
                rawContentType === null ||
                (typeof rawContentType === 'string' && rawContentType.trim().toLowerCase() === 'null');

              // Only when recording is null/missing does it show call log only
              const isCallLogOnly = !hasRecordingFile || isContentTypeNull;

              const metadata =
                recording?.metadata ??
                recording?.Metadata;

              const metadataObj = (() => {
                if (!metadata) return null;
                if (typeof metadata === 'object') return metadata;
                try {
                  return JSON.parse(metadata);
                } catch {
                  return null;
                }
              })();

              const rawCallStatus =
                metadataObj?.callStatus ??
                metadataObj?.CallStatus ??
                metadataObj?.call_status ??
                recording?.callStatus ??
                recording?.CallStatus;

              const normalizedCallStatus =
                typeof rawCallStatus === 'string'
                  ? rawCallStatus.trim().toLowerCase()
                  : '';

              const isMissedUnansweredOrRejected =
                normalizedCallStatus === 'unanswered' ||
                normalizedCallStatus === 'missed' ||
                normalizedCallStatus === 'rejected' ||
                normalizedCallStatus === 'cancelled';

              const statusInfo = (() => {
                if (!isMissedUnansweredOrRejected) return null;
                switch (normalizedCallStatus) {
                  case 'missed':
                    return {
                      label: 'Missed',
                      badgeText: 'MISSED',
                      color: '#DC2626',
                      bg: '#FEE2E2',
                    };
                  case 'rejected':
                    return {
                      label: 'Rejected',
                      badgeText: 'REJECTED',
                      color: '#DC2626',
                      bg: '#FEE2E2',
                    };
                  case 'unanswered':
                    return {
                      label: 'Unanswered',
                      badgeText: 'UNANSWERED',
                      color: '#D97706',
                      bg: '#FEF3C7',
                    };
                  case 'cancelled':
                    return {
                      label: 'Cancelled',
                      badgeText: 'CANCELLED',
                      color: '#6B7280',
                      bg: '#F3F4F6',
                    };
                  default:
                    return null;
                }
              })();

              const callType = (() => {
                const metaType = metadataObj?.callType;
                if (metaType === 'incoming' || metaType === 'outgoing') {
                  return metaType;
                }
                return resolveCallType(recording);
              })();

              const isIncoming =
                callType === 'incoming';

              const isOutgoing =
                callType === 'outgoing';

              const iconName = isMissedUnansweredOrRejected
                ? (isIncoming
                  ? 'call-missed'
                  : isOutgoing
                  ? 'call-missed-outgoing'
                  : 'call-missed')
                : (isIncoming
                ? 'call-received'
                : isOutgoing
                ? 'call-made'
                : 'call');

              const iconColor = isMissedUnansweredOrRejected
                ? (normalizedCallStatus === 'unanswered' ? '#D97706' : normalizedCallStatus === 'cancelled' ? '#6B7280' : '#DC2626')
                : (isIncoming
                ? '#18A66A'
                : isOutgoing
                ? '#596AF0'
                : '#9298A7');

              const iconBg = isMissedUnansweredOrRejected
                ? (normalizedCallStatus === 'unanswered' ? '#FEF3C7' : normalizedCallStatus === 'cancelled' ? '#F3F4F6' : '#FEE2E2')
                : (isIncoming
                ? '#E9F8F1'
                : isOutgoing
                ? '#EEF0FF'
                : '#F2F3F7');

              const labelText = isIncoming
                ? 'Incoming'
                : isOutgoing
                ? 'Outgoing'
                : 'Call';

              const labelColor = isIncoming
                ? '#18A66A'
                : isOutgoing
                ? '#596AF0'
                : '#697080';

              const labelBg = isIncoming
                ? '#E9F8F1'
                : isOutgoing
                ? '#EEF0FF'
                : '#F2F3F7';

              const rawFileName =
                resolveRecordingFileName(
                  recording,
                  index,
                );

              const phoneNumber =
                metadataObj?.number ??
                metadataObj?.phoneNumber ??
                recording?.phoneNumber ??
                recording?.number;

              const displayTitle = isMissedUnansweredOrRejected
                ? (isIncoming
                  ? 'Incoming Call'
                  : isOutgoing
                  ? 'Outgoing Call'
                  : 'Call')
                : (isCallLogOnly
                ? phoneNumber || (callId ? `Call #${callId}` : 'Call Log')
                : rawFileName);

              const dateString =
                metadataObj?.callDateTime ??
                metadataObj?.callStartedAt ??
                recording?.callDateTime ??
                recording?.CallDateTime ??
                recording?.callStartedAt ??
                recording?.CallStartedAt ??
                recording?.createdAt ??
                recording?.CreatedAt;

              const formattedDate = (() => {
                if (!dateString) return '-';
                try {
                  const d = new Date(dateString);
                  if (isNaN(d.getTime())) return String(dateString);
                  return d.toLocaleString(
                    undefined,
                    {
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    },
                  );
                } catch {
                  return String(dateString);
                }
              })();

              const durationSeconds =
                metadataObj?.duration ??
                recording?.duration ??
                recording?.Duration ??
                recording?.durationSeconds ??
                0;

              const callStartedAt = metadataObj?.callStartedAt;
              const callEndedAt = metadataObj?.callEndedAt;

              return (
                <View
                  key={uniqueKey}
                  style={styles.recordingCard}
                >

                  {/* RECORDING HEADER */}
                  <View style={styles.recordingHeader}>

                    <View
                      style={[
                        styles.callIcon,
                        { backgroundColor: iconBg },
                      ]}
                    >
                      <MaterialIcons
                        name={iconName}
                        size={19}
                        color={iconColor}
                      />
                    </View>

                    <View style={styles.recordingTitleArea}>
                      <View style={styles.titleRow}>
                        <Text
                          style={styles.recordingFileName}
                          numberOfLines={3}
                        >
                          {displayTitle}
                        </Text>

                        {/* DIRECTION BADGE */}
                        {!isMissedUnansweredOrRejected && (
                          <View
                            style={[
                              styles.directionBadge,
                              { backgroundColor: labelBg },
                            ]}
                          >
                            <Text
                              style={[
                                styles.directionBadgeText,
                                { color: labelColor },
                              ]}
                            >
                              {labelText}
                            </Text>
                          </View>
                        )}

                        {/* CALL STATUS BADGE */}
                        {isMissedUnansweredOrRejected && statusInfo && (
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
                            >
                              {statusInfo.badgeText}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text style={styles.recordingDate}>
                        {formattedDate}
                      </Text>

                      {!isMissedUnansweredOrRejected &&
                        isCallLogOnly &&
                        (callStartedAt || callEndedAt) && (
                          <View style={styles.callTimesRow}>
                            {callStartedAt && (
                              <Text style={styles.callTimeText}>
                                Start: {formatTimeOnly(callStartedAt)}
                              </Text>
                            )}
                            {callStartedAt && callEndedAt && (
                              <Text style={styles.callTimeSeparator}>•</Text>
                            )}
                            {callEndedAt && (
                              <Text style={styles.callTimeText}>
                                End: {formatTimeOnly(callEndedAt)}
                              </Text>
                            )}
                          </View>
                        )}
                    </View>

                    {!isMissedUnansweredOrRejected && (
                      <View style={styles.durationBadge}>
                        <MaterialIcons
                          name="schedule"
                          size={12}
                          color="#697080"
                        />

                        <Text style={styles.recordingDuration}>
                          {formatRecordingDuration(
                            durationSeconds,
                          )}
                        </Text>
                      </View>
                    )}

                  </View>

                  {/* FOOTER: PLAY BUTTON OR CALL LOG NOTICE (hidden for missed/unanswered/rejected) */}
                  {!isMissedUnansweredOrRejected && (
                    isCallLogOnly ? (
                      <View style={styles.callLogFooter}>
                        <View style={styles.callLogNotice}>
                          <MaterialIcons
                            name="info-outline"
                            size={15}
                            color="#D97706"
                            style={styles.callLogNoticeIcon}
                          />
                          <Text style={styles.callLogNoticeText}>
                            May be you have used  google Dialer or recording option was not enabled .
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <View style={styles.recordingFooter}>

                        <TouchableOpacity
                          style={styles.playButton}
                          activeOpacity={0.8}
                          onPress={() =>
                            handlePlay(
                              recording,
                            )
                          }
                          disabled={isPlayingThis}
                        >
                          <MaterialIcons
                            name="play-arrow"
                            size={19}
                            color="#FFFFFF"
                          />

                          <Text style={styles.playText}>
                            {isPlayingThis
                              ? 'Loading...'
                              : 'Play Recording'}
                          </Text>
                        </TouchableOpacity>

                        <View style={styles.audioHint}>
                          <MaterialIcons
                            name="headset"
                            size={14}
                            color="#9298A7"
                          />

                          <Text style={styles.audioHintText}>
                            Audio
                          </Text>
                        </View>

                      </View>
                    )
                  )}

                </View>
              );
            },
          )
        )}

      </View>

      {/* PLAYER MODAL */}
      <Modal
        visible={playerVisible}
        transparent
        animationType="fade"
        presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
        onRequestClose={() => {
          player.pause();
          setPlayerVisible(false);
        }}
      >
        <View
          style={[
            styles.modalOverlay,
            Platform.OS === 'ios' && {
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >

          <View style={styles.playerModal}>

            {/* CLOSE */}
            <TouchableOpacity
              style={styles.closeButton}
              activeOpacity={0.75}
              hitSlop={
                Platform.OS === 'ios'
                  ? { top: 8, bottom: 8, left: 8, right: 8 }
                  : undefined
              }
              accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
              accessibilityLabel={Platform.OS === 'ios' ? 'Close player' : undefined}
              onPress={() => {
                player.pause();
                setPlayerVisible(false);
              }}
            >
              <MaterialIcons
                name="close"
                size={22}
                color="#596274"
              />
            </TouchableOpacity>

            {/* PLAYER ICON */}
            <View style={styles.playerIcon}>
              <MaterialIcons
                name="graphic-eq"
                size={28}
                color="#596AF0"
              />
            </View>

            <Text
              style={styles.playerTitle}
              numberOfLines={2}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {currentRecording
                ? decodeURIComponent(
                    resolveRecordingFileName(
                      currentRecording,
                    ),
                  )
                : 'Call Recording'}
            </Text>

            <Text
              style={[
                styles.playerTime,
                Platform.OS === 'ios' && styles.tabularNums,
              ]}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {formatTime(
                playerStatus.currentTime,
              )}
              {'  —  '}
              {formatTime(
                playerStatus.duration,
              )}
            </Text>

            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={
                playerStatus.duration || 1
              }
              value={
                playerStatus.currentTime || 0
              }
              onSlidingComplete={value => {
                player.seekTo(value);
              }}
              minimumTrackTintColor="#596AF0"
              maximumTrackTintColor="#D8DBE4"
              thumbTintColor="#596AF0"
            />

            {/* CONTROLS */}
            <View style={styles.playerControls}>

              <TouchableOpacity
                style={styles.controlButton}
                activeOpacity={0.7}
                onPress={() => {
                  player.seekTo(0);
                  player.play();
                }}
              >
                <MaterialIcons
                  name="replay"
                  size={24}
                  color="#596274"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.controlButton}
                activeOpacity={0.7}
                onPress={() => {
                  const newTime =
                    Math.max(
                      0,
                      playerStatus.currentTime -
                        10,
                    );

                  player.seekTo(
                    newTime,
                  );
                }}
              >
                <MaterialIcons
                  name="replay-10"
                  size={27}
                  color="#596274"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.mainPlayButton}
                activeOpacity={0.8}
                onPress={() => {
                  if (
                    playerStatus.playing
                  ) {
                    player.pause();
                  } else {
                    player.play();
                  }
                }}
              >
                <MaterialIcons
                  name={
                    playerStatus.playing
                      ? 'pause'
                      : 'play-arrow'
                  }
                  size={32}
                  color="#FFFFFF"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.controlButton}
                activeOpacity={0.7}
                onPress={() => {
                  const newTime =
                    Math.min(
                      playerStatus.duration,
                      playerStatus.currentTime +
                        10,
                    );

                  player.seekTo(
                    newTime,
                  );
                }}
              >
                <MaterialIcons
                  name="forward-10"
                  size={27}
                  color="#596274"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.controlButton}
                activeOpacity={0.7}
                onPress={() => {
                  console.log(
                    '[CallRecordings] More options',
                  );
                }}
              >
                <MaterialIcons
                  name="more-vert"
                  size={25}
                  color="#596274"
                />
              </TouchableOpacity>

            </View>

          </View>

        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  recordingsContainer: {
    backgroundColor: '#FFFFFF',

    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 8,

    borderRadius: 17,

    padding: 14,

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
    width: 36,
    height: 36,
    borderRadius: 11,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginRight: 10,
  },

  headerText: {
    flex: 1,
  },

  recordingsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#292E3E',
  },

  recordingsSubtitle: {
    marginTop: 2,
    fontSize: 9.5,
    color: '#9298A7',
  },

  countBadge: {
    minWidth: 28,
    height: 28,

    paddingHorizontal: 8,

    borderRadius: 10,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',
  },

  countText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#596AF0',
  },

  content: {
    marginTop: 14,
  },

  recordingCard: {
    backgroundColor: '#F8F9FB',

    borderRadius: 14,

    padding: 12,

    marginBottom: 10,

    borderWidth: 1,
    borderColor: '#E9EBF0',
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
    alignItems: 'flex-start',
    flexWrap: 'wrap',
  },

  recordingFileName: {
    fontSize: 11.5,
    lineHeight: 16,

    fontWeight: '700',
    color: '#3B4251',

    flexShrink: 1,
  },

  directionBadge: {
    marginLeft: 6,
    marginTop: 1,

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
    marginLeft: 6,
    marginTop: 1,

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

    marginLeft: 7,

    paddingHorizontal: 7,
    paddingVertical: 5,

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

  callTimesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 4,
  },

  callTimeText: {
    fontSize: 9.5,
    color: '#697080',
    fontWeight: '500',
  },

  callTimeSeparator: {
    marginHorizontal: 5,
    fontSize: 9.5,
    color: '#9298A7',
  },

  callLogFooter: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E7E9EE',
  },

  callLogNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },

  callLogNoticeIcon: {
    marginRight: 6,
  },

  callLogNoticeText: {
    flex: 1,
    fontSize: 10.5,
    lineHeight: 15,
    color: '#92400E',
    fontWeight: '500',
  },

  recordingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    marginTop: 12,

    paddingTop: 10,

    borderTopWidth: 1,
    borderTopColor: '#E7E9EE',
  },

  playButton: {
    flexDirection: 'row',
    alignItems: 'center',

    backgroundColor: '#596AF0',

    paddingHorizontal: 12,
    paddingVertical: 8,

    borderRadius: 10,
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
  },

  stateContainer: {
    alignItems: 'center',

    backgroundColor: '#F8F9FB',

    borderRadius: 13,

    paddingVertical: 25,
    paddingHorizontal: 20,

    borderWidth: 1,
    borderColor: '#ECEEF2',
  },

  stateIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginBottom: 9,
  },

  stateTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#454B5B',
  },

  stateText: {
    marginTop: 6,

    fontSize: 9.5,
    lineHeight: 15,

    color: '#9298A7',

    textAlign: 'center',
  },

  modalOverlay: {
    flex: 1,

    backgroundColor: 'rgba(20, 24, 35, 0.55)',

    justifyContent: 'center',
    alignItems: 'center',

    paddingHorizontal: 18,
  },

  playerModal: {
    width: '100%',

    backgroundColor: '#FFFFFF',

    borderRadius: 24,

    padding: 22,

    elevation: 10,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.15,
          shadowRadius: 16,
        }
      : null),
  },

  closeButton: {
    alignSelf: 'flex-end',

    width: 34,
    height: 34,

    borderRadius: 10,

    backgroundColor: '#F3F4F7',

    alignItems: 'center',
    justifyContent: 'center',
  },

  playerIcon: {
    alignSelf: 'center',

    width: 64,
    height: 64,

    borderRadius: 20,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginTop: 2,
  },

  playerTitle: {
    marginTop: 14,

    fontSize: 14,
    lineHeight: 20,

    fontWeight: '700',
    color: '#292E3E',

    textAlign: 'center',
  },

  playerTime: {
    marginTop: 18,

    textAlign: 'center',

    fontSize: 11,
    fontWeight: '600',

    color: '#697080',
  },

  slider: {
    width: '100%',
    height: 40,

    marginTop: 3,
  },

  playerControls: {
    marginTop: 12,

    flexDirection: 'row',

    alignItems: 'center',

    justifyContent: 'space-between',
  },

  controlButton: {
    width: Platform.OS === 'ios' ? 44 : 42,
    height: Platform.OS === 'ios' ? 44 : 42,

    borderRadius: 12,

    backgroundColor: '#F4F5F8',

    alignItems: 'center',
    justifyContent: 'center',
  },

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },

  mainPlayButton: {
    width: 58,
    height: 58,

    borderRadius: 29,

    backgroundColor: '#596AF0',

    alignItems: 'center',
    justifyContent: 'center',

    shadowColor: '#596AF0',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.22,
    shadowRadius: 7,

    elevation: 5,
  },
});
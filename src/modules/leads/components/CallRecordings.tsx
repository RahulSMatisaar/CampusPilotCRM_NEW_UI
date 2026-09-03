import React, {
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import {
  getRecordingsByLeadId,
  downloadRecordingToCache,
} from '../../../api/callDetailsApi';

import {
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';


import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';

export default function CallRecordings({
  leadId,
}: {
  leadId: string;
}) {
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  useEffect(() => {
    const subscription = player.addListener(
      'playbackStatusUpdate',
      status => {
        console.log(
          '[AudioPlayer] STATUS =>',
          status,
        );
      },
    );

    return () => subscription.remove();
  }, [player]);
  const [
    recordings,
    setRecordings,
  ] = useState<any[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState<string | null>(null);
  const [playingCallId, setPlayingCallId] =
    useState<number | null>(null);
  const [playerVisible, setPlayerVisible] =
    useState(false);

  const [currentRecording, setCurrentRecording] =
    useState<any | null>(null);
  useEffect(() => {
    loadRecordings();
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
  const formatTime = (seconds: number = 0) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(
      seconds % 60,
    );

    return `${minutes}:${String(
      remainingSeconds,
    ).padStart(2, '0')}`;
  };
  const formatRecordingDuration = (seconds: number = 0) => {
  if (seconds < 60) {
    return `${seconds} sec`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  if (minutes < 60) {
    return `${minutes} min ${remainingSeconds} sec`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours} hr ${remainingMinutes} min`;
};

  const handlePlay = async (recording: any) => {
    try {
      setCurrentRecording(recording);
      setPlayerVisible(true);
      setPlayingCallId(recording.callId);

      const fileName = decodeURIComponent(
        recording.fileName,
      );

      const fileUri =
        await downloadRecordingToCache(
          recording.callId,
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
      <Text style={styles.recordingsTitle}>
        Call Recordings
      </Text>

      {loading ? (
        <ActivityIndicator size="large" />
      ) : error ? (
        <Text style={styles.emptyText}>
          {error}
        </Text>
      ) : recordings.length === 0 ? (
        <Text style={styles.emptyText}>
          No call recordings found.
        </Text>
      ) : (
        recordings.map(recording => (
          <View
            key={recording.callId}
            style={styles.recordingCard}
          >
            <View style={styles.recordingHeader}>
              <MaterialIcons
                name="call"
                size={22}
                color="#FF8A3D"
              />

              <Text
                style={styles.recordingDuration}
              >
           {formatRecordingDuration(recording.duration,)}
              </Text>
            </View>

            <Text
              style={styles.recordingFileName}
              numberOfLines={2}
            >
              {decodeURIComponent(recording.fileName)}
            </Text>

            <Text style={styles.recordingDate}>
  {new Date(
    recording.callDateTime,
  ).toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
   
  })}
</Text>

            <View style={styles.recordingFooter}>
              
              <TouchableOpacity
                style={styles.playButton}
                activeOpacity={0.7}
                onPress={() => handlePlay(recording)}
                disabled={playingCallId === recording.callId}
              >
                <MaterialIcons
                  name="play-arrow"
                  size={20}
                  color="#FFFFFF"
                />

                <Text style={styles.playText}>
                  {playingCallId === recording.callId
                    ? 'Loading...'
                    : 'Play'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))
      )}


      <Modal
        visible={playerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          player.pause();
          setPlayerVisible(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.playerModal}>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => {
                player.pause();
                setPlayerVisible(false);
              }}
            >
              <MaterialIcons
                name="close"
                size={24}
                color="#111827"
              />
            </TouchableOpacity>

            <Text
              style={styles.playerTitle}
              numberOfLines={2}
            >
              {currentRecording
                ? decodeURIComponent(
                  currentRecording.fileName,
                )
                : 'Call Recording'}
            </Text>

            <Text style={styles.playerTime}>
              {formatTime(
                playerStatus.currentTime,
              )}
              {' '}
              ─────────
              {' '}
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
              minimumTrackTintColor="#111827"
              maximumTrackTintColor="#9CA3AF"
              thumbTintColor="#111827"
            />

            <View style={styles.playerControls}>

              <TouchableOpacity
                onPress={() => {
                  player.seekTo(0);
                  player.play();
                }}
              >
                <MaterialIcons
                  name="replay"
                  size={38}
                  color="#111827"
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  const newTime = Math.max(
                    0,
                    playerStatus.currentTime - 10,
                  );

                  player.seekTo(newTime);
                }}
              >
                <MaterialIcons
                  name="replay-10"
                  size={38}
                  color="#111827"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.mainPlayButton}
                onPress={() => {
                  if (playerStatus.playing) {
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
                  size={42}
                  color="#111827"
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  const newTime = Math.min(
                    playerStatus.duration,
                    playerStatus.currentTime + 10,
                  );

                  player.seekTo(newTime);
                }}
              >
                <MaterialIcons   
                  name="forward-10"
                  size={38}
                  color="#111827"
                />
              </TouchableOpacity>

             <TouchableOpacity
  onPress={() => {
    console.log(
      '[CallRecordings] More options',
    );
  }}
>
  <MaterialIcons
    name="more-vert"
    size={38}
    color="#111827"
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
    backgroundColor: '#F8FAFC',
    margin: 12,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },

  recordingsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 14,
  },

  recordingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  recordingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  recordingDuration: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },

  recordingFileName: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },

  recordingDate: {
    marginTop: 6,
    fontSize: 12,
    color: '#6B7280',
  },

  recordingFooter: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

 
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF8A3D',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },

  playText: {
    marginLeft: 4,
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  emptyText: {
    textAlign: 'center',
    color: '#9CA3AF',
    paddingVertical: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  playerModal: {
    width: '92%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    elevation: 8,
  },

  closeButton: {
    alignSelf: 'flex-end',
  },

  playerTitle: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },

  playerTime: {
    marginTop: 24,
    textAlign: 'center',
    fontSize: 13,
    color: '#374151',
  },

  slider: {
    width: '100%',
    height: 40,
    marginTop: 4,
  },

  playerControls: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  mainPlayButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
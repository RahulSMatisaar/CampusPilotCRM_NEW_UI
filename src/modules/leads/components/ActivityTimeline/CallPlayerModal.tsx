import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import {
  formatRecordingTime,
  resolveRecordingFileName,
} from '../../utils/callRecordingUtils';

export interface CallPlayerModalProps {
  visible: boolean;
  onClose: () => void;
  player: any;
  playerStatus: any;
  recording: any;
}

export default function CallPlayerModal({
  visible,
  onClose,
  player,
  playerStatus,
  recording,
}: CallPlayerModalProps) {
  const insets = useSafeAreaInsets();
  const handleClose = () => {
    try {
      player.pause();
    } catch {
      // ignore
    }
    onClose();
  };

  const recordingTitle = recording
    ? decodeURIComponent(resolveRecordingFileName(recording))
    : 'Call Recording';

  const currentTime = playerStatus?.currentTime || 0;
  const duration = playerStatus?.duration || 0;
  const isPlaying = Boolean(playerStatus?.playing);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={handleClose}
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
            onPress={handleClose}
            hitSlop={
              Platform.OS === 'ios'
                ? { top: 8, bottom: 8, left: 8, right: 8 }
                : undefined
            }
            accessibilityRole="button"
            accessibilityLabel="Close player"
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
            {recordingTitle}
          </Text>

          <Text
            style={[styles.playerTime, Platform.OS === 'ios' && styles.tabularNums]}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {formatRecordingTime(currentTime)}
            {'  —  '}
            {formatRecordingTime(duration)}
          </Text>

          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={duration || 1}
            value={currentTime}
            onSlidingComplete={value => {
              try {
                player.seekTo(value);
              } catch {
                // ignore
              }
            }}
            minimumTrackTintColor="#596AF0"
            maximumTrackTintColor="#D8DBE4"
            thumbTintColor="#596AF0"
          />

          {/* CONTROLS */}
          <View style={styles.playerControls}>

            {/* REPLAY START */}
            <TouchableOpacity
              style={styles.controlButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Replay from start"
              onPress={() => {
                try {
                  player.seekTo(0);
                  player.play();
                } catch {
                  // ignore
                }
              }}
            >
              <MaterialIcons
                name="replay"
                size={24}
                color="#596274"
              />
            </TouchableOpacity>

            {/* -10 SECONDS */}
            <TouchableOpacity
              style={styles.controlButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Rewind 10 seconds"
              onPress={() => {
                try {
                  const newTime = Math.max(0, currentTime - 10);
                  player.seekTo(newTime);
                } catch {
                  // ignore
                }
              }}
            >
              <MaterialIcons
                name="replay-10"
                size={27}
                color="#596274"
              />
            </TouchableOpacity>

            {/* MAIN PLAY / PAUSE */}
            <TouchableOpacity
              style={styles.mainPlayButton}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              onPress={() => {
                try {
                  if (isPlaying) {
                    player.pause();
                  } else {
                    player.play();
                  }
                } catch {
                  // ignore
                }
              }}
            >
              <MaterialIcons
                name={isPlaying ? 'pause' : 'play-arrow'}
                size={32}
                color="#FFFFFF"
              />
            </TouchableOpacity>

            {/* +10 SECONDS */}
            <TouchableOpacity
              style={styles.controlButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Forward 10 seconds"
              onPress={() => {
                try {
                  const newTime = Math.min(duration, currentTime + 10);
                  player.seekTo(newTime);
                } catch {
                  // ignore
                }
              }}
            >
              <MaterialIcons
                name="forward-10"
                size={27}
                color="#596274"
              />
            </TouchableOpacity>

            {/* MORE OPTIONS */}
            <TouchableOpacity
              style={styles.controlButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="More options"
              onPress={() => {
                console.log('[CallPlayerModal] More options');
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
  );
}

const styles = StyleSheet.create({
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
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.15,
    shadowRadius: 16,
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

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});

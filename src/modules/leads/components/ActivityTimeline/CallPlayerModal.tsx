import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  safeDecodeUriComponent,
} from '../../utils/callRecordingUtils';

const SPEED_OPTIONS = [1, 1.5, 2] as const;

export interface CallPlayerModalProps {
  visible: boolean;
  onClose: () => void;
  player: any;
  playerStatus: any;
  recording: any;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export default function CallPlayerModal({
  visible,
  onClose,
  player,
  playerStatus,
  recording,
  loading = false,
  error = null,
  onRetry,
}: CallPlayerModalProps) {
  const insets = useSafeAreaInsets();
  const [speedIndex, setSpeedIndex] = useState(0);

  useEffect(() => {
    if (!visible) {
      setSpeedIndex(0);
    }
  }, [visible, recording]);

  const handleClose = () => {
    try {
      player?.pause();
    } catch {
      // ignore
    }
    onClose();
  };

  const recordingTitle = recording
    ? safeDecodeUriComponent(resolveRecordingFileName(recording))
    : 'Call Recording';

  const currentTime = playerStatus?.currentTime || 0;
  const duration = playerStatus?.duration || 0;
  const isPlaying = Boolean(playerStatus?.playing);
  const controlsDisabled = Boolean(loading || error);
  const currentRate = SPEED_OPTIONS[speedIndex] ?? 1;
  const isUnsupportedFormatError = Boolean(
    error &&
      (error.toLowerCase().includes('not supported on iphone') ||
        error.toLowerCase().includes('cannot be played on iphone') ||
        error.toLowerCase().includes('converted to m4a')),
  );

  const handlePlayPause = async () => {
    if (controlsDisabled) return;
    try {
      if (isPlaying) {
        player.pause();
        return;
      }
      const hasFinished =
        Boolean(playerStatus?.didJustFinish) ||
        (duration > 0 && currentTime >= duration - 0.1);
      if (hasFinished) {
        await player.seekTo(0);
      }
      player.play();
    } catch {
      // ignore
    }
  };

  const handleCycleSpeed = () => {
    if (controlsDisabled) return;
    const nextIndex = (speedIndex + 1) % SPEED_OPTIONS.length;
    const nextRate = SPEED_OPTIONS[nextIndex];
    setSpeedIndex(nextIndex);
    try {
      if (typeof player?.setPlaybackRate === 'function') {
        player.setPlaybackRate(nextRate);
      } else if (player) {
        player.playbackRate = nextRate;
      }
    } catch {
      // ignore
    }
  };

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

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#596AF0" />
              <Text
                style={styles.loadingText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Preparing recording...
              </Text>
            </View>
          ) : null}

          {!loading && error ? (
            <View style={styles.errorBanner}>
              <View style={styles.errorHeaderRow}>
                <MaterialIcons
                  name={isUnsupportedFormatError ? 'info-outline' : 'error-outline'}
                  size={18}
                  color="#DC2626"
                />
                <Text
                  style={styles.errorText}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  {error}
                </Text>
              </View>
              {onRetry && !isUnsupportedFormatError ? (
                <TouchableOpacity
                  style={styles.retryButton}
                  activeOpacity={0.75}
                  onPress={onRetry}
                  accessibilityRole="button"
                  accessibilityLabel="Retry recording download"
                >
                  <MaterialIcons name="refresh" size={16} color="#FFFFFF" />
                  <Text style={styles.retryButtonText}>Retry</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <Text
            style={[styles.playerTime, Platform.OS === 'ios' && styles.tabularNums]}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {formatRecordingTime(currentTime)}
            {'  —  '}
            {formatRecordingTime(duration)}
          </Text>

          <Slider
            style={[styles.slider, controlsDisabled && styles.disabledControl]}
            minimumValue={0}
            maximumValue={duration || 1}
            value={currentTime}
            disabled={controlsDisabled}
            onSlidingComplete={value => {
              if (controlsDisabled) return;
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
              style={[styles.controlButton, controlsDisabled && styles.disabledControl]}
              activeOpacity={0.7}
              disabled={controlsDisabled}
              accessibilityRole="button"
              accessibilityLabel="Replay from start"
              onPress={async () => {
                if (controlsDisabled) return;
                try {
                  await player.seekTo(0);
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
              style={[styles.controlButton, controlsDisabled && styles.disabledControl]}
              activeOpacity={0.7}
              disabled={controlsDisabled}
              accessibilityRole="button"
              accessibilityLabel="Rewind 10 seconds"
              onPress={() => {
                if (controlsDisabled) return;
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
              style={[styles.mainPlayButton, controlsDisabled && styles.disabledControl]}
              activeOpacity={0.8}
              disabled={controlsDisabled}
              accessibilityRole="button"
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              onPress={handlePlayPause}
            >
              <MaterialIcons
                name={isPlaying ? 'pause' : 'play-arrow'}
                size={32}
                color="#FFFFFF"
              />
            </TouchableOpacity>

            {/* +10 SECONDS */}
            <TouchableOpacity
              style={[styles.controlButton, controlsDisabled && styles.disabledControl]}
              activeOpacity={0.7}
              disabled={controlsDisabled}
              accessibilityRole="button"
              accessibilityLabel="Forward 10 seconds"
              onPress={() => {
                if (controlsDisabled) return;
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

            {/* PLAYBACK SPEED */}
            <TouchableOpacity
              style={[styles.controlButton, controlsDisabled && styles.disabledControl]}
              activeOpacity={0.7}
              disabled={controlsDisabled}
              accessibilityRole="button"
              accessibilityLabel={`Playback speed ${currentRate}x`}
              onPress={handleCycleSpeed}
            >
              <Text
                style={[styles.speedText, Platform.OS === 'ios' && styles.tabularNums]}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
              >
                {`${currentRate}x`}
              </Text>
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

  loadingContainer: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#596AF0',
  },

  errorBanner: {
    marginTop: 14,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
    gap: 10,
  },

  errorHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },

  errorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: '#991B1B',
    fontWeight: '500',
  },

  retryButton: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DC2626',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },

  retryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  disabledControl: {
    opacity: 0.45,
  },

  speedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#596274',
  },
});

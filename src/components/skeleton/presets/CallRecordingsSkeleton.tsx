import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../Skeleton';

export interface CallRecordingsSkeletonProps {
  count?: number;
}

/**
 * Skeleton loader matching CallRecordings component.
 */
export function CallRecordingsSkeleton({ count = 3 }: CallRecordingsSkeletonProps) {
  return (
    <View style={styles.container}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={`recording-skel-${index}`} style={styles.card}>
          <View style={styles.topRow}>
            {/* Play button circle */}
            <Skeleton width={38} height={38} variant="circular" style={styles.playButton} />

            <View style={styles.info}>
              <View style={styles.titleRow}>
                <Skeleton width="55%" height={14} variant="rounded" />
                <Skeleton width={60} height={18} borderRadius={9} />
              </View>
              <Skeleton width="40%" height={11} variant="rounded" style={styles.timestamp} />
            </View>
          </View>

          {/* Waveform / progress track placeholder */}
          <View style={styles.waveformContainer}>
            <Skeleton width="100%" height={6} borderRadius={3} />
          </View>

          {/* Bottom metadata */}
          <View style={styles.bottomRow}>
            <Skeleton width={42} height={10} variant="rounded" />
            <Skeleton width={50} height={10} variant="rounded" />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playButton: {
    marginRight: 10,
  },
  info: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  timestamp: {
    marginTop: 2,
  },
  waveformContainer: {
    marginVertical: 10,
    paddingHorizontal: 2,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});

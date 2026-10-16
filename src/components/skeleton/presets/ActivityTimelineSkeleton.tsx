import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../Skeleton';

export interface ActivityTimelineSkeletonProps {
  count?: number;
}

/**
 * Skeleton loader matching ActivityTimeline layout with nodes and connector lines.
 */
export function ActivityTimelineSkeleton({ count = 3 }: ActivityTimelineSkeletonProps) {
  return (
    <View style={styles.container}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={`timeline-skel-${index}`} style={styles.itemRow}>
          {/* Left: Node and connector line */}
          <View style={styles.leftCol}>
            <Skeleton width={26} height={26} variant="circular" />
            {index < count - 1 && <View style={styles.connectorLine} />}
          </View>

          {/* Right: Activity Card */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Skeleton width="45%" height={13} variant="rounded" />
              <Skeleton width={60} height={16} borderRadius={8} />
            </View>

            <Skeleton width="85%" height={11} variant="rounded" style={styles.cardDesc} />
            <Skeleton width="40%" height={10} variant="rounded" style={styles.cardDate} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  itemRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  leftCol: {
    alignItems: 'center',
    marginRight: 10,
    width: 26,
  },
  connectorLine: {
    width: 2,
    flex: 1,
    backgroundColor: '#E8EAF0',
    marginTop: 4,
  },
  card: {
    flex: 1,
    backgroundColor: '#F8F9FC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardDesc: {
    marginTop: 6,
  },
  cardDate: {
    marginTop: 5,
  },
});

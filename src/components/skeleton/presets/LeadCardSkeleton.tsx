import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../Skeleton';

/**
 * Skeleton loader matching LeadCard layout 1:1.
 */
export function LeadCardSkeleton() {
  return (
    <View style={styles.card}>
      {/* Top Row: Avatar + Name/Status/Details */}
      <View style={styles.topRow}>
        <Skeleton width={42} height={42} variant="circular" style={styles.avatar} />

        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Skeleton width="48%" height={15} variant="rounded" />
            <Skeleton width={68} height={18} borderRadius={10} />
          </View>

          <View style={styles.detailRow}>
            <Skeleton width={13} height={13} borderRadius={3} />
            <Skeleton width="60%" height={11} variant="rounded" style={styles.detailText} />
          </View>

          <View style={styles.detailRow}>
            <Skeleton width={13} height={13} borderRadius={3} />
            <Skeleton width="42%" height={11} variant="rounded" style={styles.detailText} />
          </View>
        </View>
      </View>

      {/* Program Row */}
      <View style={styles.programContainer}>
        <Skeleton width={23} height={23} borderRadius={6} style={styles.programIcon} />
        <Skeleton width="75%" height={12} variant="rounded" />
      </View>

      {/* Actions Row */}
      <View style={styles.actions}>
        <View style={styles.actionButton}>
          <Skeleton width={24} height={24} borderRadius={7} style={styles.actionIcon} />
          <Skeleton width={32} height={10} variant="rounded" />
        </View>

        <View style={styles.actionDivider} />

        <View style={styles.actionButton}>
          <Skeleton width={24} height={24} borderRadius={7} style={styles.actionIcon} />
          <Skeleton width={44} height={10} variant="rounded" />
        </View>

        <View style={styles.actionDivider} />

        <View style={styles.actionButton}>
          <Skeleton width={24} height={24} borderRadius={7} style={styles.actionIcon} />
          <Skeleton width={28} height={10} variant="rounded" />
        </View>
      </View>
    </View>
  );
}

export interface LeadListSkeletonProps {
  count?: number;
}

/**
 * Automated list skeleton for LeadsScreen and lead listings.
 */
export function LeadListSkeleton({ count = 5 }: LeadListSkeletonProps) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, index) => (
        <LeadCardSkeleton key={`lead-skeleton-${index}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingTop: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 9,
    borderWidth: 1,
    borderColor: '#E8EAF0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 5,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatar: {
    marginRight: 11,
  },
  info: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  detailText: {
    marginLeft: 6,
  },
  programContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FC',
    borderRadius: 8,
    marginTop: 11,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  programIcon: {
    marginRight: 7,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EFF0F4',
    paddingTop: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 31,
  },
  actionIcon: {
    marginRight: 5,
  },
  actionDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#E8EAF0',
  },
});

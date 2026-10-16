import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../Skeleton';

/**
 * Skeleton loader matching ConversationCard in WhatsAppScreen.
 */
export function WhatsAppConversationSkeleton() {
  return (
    <View style={styles.card}>
      <Skeleton width={42} height={42} variant="circular" style={styles.avatar} />

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Skeleton width="42%" height={14} variant="rounded" />
          <Skeleton width={64} height={18} borderRadius={10} />
        </View>

        <View style={styles.bottomRow}>
          <Skeleton width="50%" height={12} variant="rounded" />
        </View>
      </View>

      <Skeleton width={36} height={36} variant="circular" style={styles.editButton} />
    </View>
  );
}

export interface WhatsAppListSkeletonProps {
  count?: number;
}

/**
 * Automated skeleton list for WhatsAppScreen.
 */
export function WhatsAppListSkeleton({ count = 7 }: WhatsAppListSkeletonProps) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, index) => (
        <WhatsAppConversationSkeleton key={`wa-skel-${index}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginBottom: 8,
    minHeight: 68,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  avatar: {
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  editButton: {
    marginLeft: 8,
  },
});

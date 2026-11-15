import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Skeleton } from '../Skeleton';

/**
 * Skeleton loader matching Email & WhatsApp template cards.
 */
export function EmailTemplateSkeleton() {
  return (
    <View style={styles.templateCard}>
      <View style={styles.templateHeader}>
        <Skeleton width="48%" height={15} variant="rounded" />
        <Skeleton width={72} height={20} borderRadius={6} />
      </View>
      <View style={styles.bodyContainer}>
        <Skeleton width="96%" height={12} variant="rounded" style={styles.bodyLine} />
        <Skeleton width="75%" height={12} variant="rounded" />
      </View>
    </View>
  );
}

export interface EmailTemplateListSkeletonProps {
  count?: number;
}

/**
 * List skeleton for email and WhatsApp template lists.
 */
export function EmailTemplateListSkeleton({ count = 3 }: EmailTemplateListSkeletonProps) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, index) => (
        <EmailTemplateSkeleton key={`template-skel-${index}`} />
      ))}
    </View>
  );
}

/**
 * Skeleton loader for Email and WhatsApp preview cards.
 */
export function EmailPreviewSkeleton() {
  return (
    <View style={styles.previewContainer}>
      {/* Recipient box */}
      <View style={styles.previewCard}>
        <Skeleton width={56} height={11} variant="rounded" style={styles.previewLabel} />
        <Skeleton width="65%" height={14} variant="rounded" />
      </View>

      {/* Subject box */}
      <View style={styles.previewCard}>
        <Skeleton width={48} height={11} variant="rounded" style={styles.previewLabel} />
        <Skeleton width="80%" height={14} variant="rounded" />
      </View>

      {/* Message body box */}
      <View style={styles.messageCard}>
        <Skeleton width={52} height={11} variant="rounded" style={styles.previewLabel} />
        <Skeleton width="94%" height={13} variant="rounded" style={styles.bodyMargin} />
        <Skeleton width="88%" height={13} variant="rounded" style={styles.bodyMargin} />
        <Skeleton width="92%" height={13} variant="rounded" style={styles.bodyMargin} />
        <Skeleton width="60%" height={13} variant="rounded" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    marginTop: 8,
  },
  templateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  bodyContainer: {
    paddingTop: 2,
  },
  bodyLine: {
    marginBottom: 6,
  },
  previewContainer: {
    marginTop: 10,
  },
  previewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  messageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  previewLabel: {
    marginBottom: 6,
  },
  bodyMargin: {
    marginBottom: 8,
  },
});

import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Skeleton, SkeletonGroup } from '../Skeleton';

export interface LeadFormSkeletonProps {
  type?: 'edit' | 'add';
}

/**
 * Skeleton loader matching AddLeadScreen and EditLeadScreen layouts 1:1.
 */
export function LeadFormSkeleton({ type = 'edit' }: LeadFormSkeletonProps) {
  return (
    <SkeletonGroup>
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <Skeleton width={38} height={38} borderRadius={10} />
          <View style={styles.headerTitleContainer}>
            <Skeleton
              width={type === 'edit' ? 90 : 100}
              height={18}
              variant="rounded"
            />
            <Skeleton width={140} height={11} variant="rounded" style={styles.subMargin} />
          </View>
        </View>

        {/* TABS */}
        <View style={styles.tabsWrapper}>
          <View style={styles.tabContainer}>
            {['Student Details', 'Academic Details', 'Document Details'].map((tab, idx) => (
              <View
                key={tab}
                style={[
                  styles.tabButton,
                  idx === 0 && styles.activeTabButton,
                ]}
              >
                <Skeleton width={16} height={16} borderRadius={4} />
                <Skeleton
                  width={idx === 0 ? 80 : 70}
                  height={12}
                  variant="rounded"
                  style={styles.tabTextMargin}
                />
              </View>
            ))}
          </View>
        </View>

        {/* FORM CONTENT */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <LeadFormCardSkeleton />
        </ScrollView>

        {/* BOTTOM ACTION BUTTON */}
        <View style={styles.bottomBar}>
          <Skeleton width="100%" height={50} borderRadius={12} />
        </View>
      </View>
    </SkeletonGroup>
  );
}

/**
 * Skeleton form card containing field labels and input skeletons.
 */
export function LeadFormCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Skeleton width={28} height={28} borderRadius={8} />
        <View style={styles.cardTitleBox}>
          <Skeleton width={130} height={15} variant="rounded" />
          <Skeleton width={180} height={10} variant="rounded" style={styles.subMargin} />
        </View>
      </View>

      <View style={styles.cardDivider} />

      {/* FORM FIELDS */}
      {[
        'Student Name *',
        'Mobile Number *',
        'Email Address',
        'Parent / Guardian Name',
        'Parent Mobile',
        'City / Location',
      ].map((label, idx) => (
        <View key={`form-field-${idx}`} style={styles.fieldRow}>
          <Skeleton width={110} height={12} variant="rounded" style={styles.labelMargin} />
          <Skeleton width="100%" height={46} borderRadius={10} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EBECEF',
  },
  headerTitleContainer: {
    marginLeft: 12,
  },
  subMargin: {
    marginTop: 4,
  },
  tabsWrapper: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECEEF2',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#F0F2F7',
    borderRadius: 10,
    padding: 3,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  activeTabButton: {
    backgroundColor: '#FFFFFF',
  },
  tabTextMargin: {
    marginLeft: 6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardTitleBox: {
    marginLeft: 10,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#ECEEF2',
    marginVertical: 14,
  },
  fieldRow: {
    marginBottom: 16,
  },
  labelMargin: {
    marginBottom: 6,
  },
  bottomBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#ECEEF2',
  },
});

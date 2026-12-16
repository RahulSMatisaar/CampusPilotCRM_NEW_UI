import React from 'react';
import { View, StyleSheet, ScrollView, Platform } from 'react-native';
import { Skeleton, SkeletonGroup } from '../Skeleton';

/**
 * Skeleton loader matching LeadDetailsScreen layout 1:1.
 */
export function LeadDetailsSkeleton() {
  return (
    <SkeletonGroup>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Skeleton width={38} height={38} borderRadius={11} />

          <View style={styles.headerTitleContainer}>
            <View style={styles.headerTitleRow}>
              <Skeleton width={110} height={18} variant="rounded" />
              <Skeleton width={52} height={18} borderRadius={9} style={styles.headerBadge} />
            </View>
            <Skeleton width={140} height={12} variant="rounded" style={styles.headerSubtitle} />
          </View>

          <Skeleton width={38} height={38} borderRadius={11} />
        </View>

        {/* SUMMARY CARD */}
        <View style={styles.section}>
          <View style={styles.summaryCard}>
            {/* Top row with avatar, name, contact */}
            <View style={styles.summaryTopRow}>
              <Skeleton width={48} height={48} borderRadius={14} style={styles.summaryAvatar} />

              <View style={styles.summaryInfo}>
                <Skeleton width="55%" height={17} variant="rounded" />
                <View style={styles.summaryContactRow}>
                  <Skeleton width={14} height={14} borderRadius={3} />
                  <Skeleton width="45%" height={12} variant="rounded" style={styles.summaryContactText} />
                </View>
                <View style={styles.summaryContactRow}>
                  <Skeleton width={14} height={14} borderRadius={3} />
                  <Skeleton width="65%" height={12} variant="rounded" style={styles.summaryContactText} />
                </View>
              </View>

              <Skeleton width={44} height={34} borderRadius={10} />
            </View>

            {/* Status pills row */}
            <View style={styles.summaryStatusRow}>
              <Skeleton width={88} height={24} borderRadius={12} />
              <Skeleton width={76} height={24} borderRadius={12} style={styles.subStatusMargin} />
            </View>

            <View style={styles.summaryDivider} />

            {/* Counsellor + Source info */}
            <View style={styles.summaryFooterRow}>
              <View style={styles.summaryFooterCol}>
                <Skeleton width={50} height={10} variant="rounded" />
                <Skeleton width={80} height={13} variant="rounded" style={styles.footerValMargin} />
              </View>
              <View style={styles.summaryFooterCol}>
                <Skeleton width={42} height={10} variant="rounded" />
                <Skeleton width={70} height={13} variant="rounded" style={styles.footerValMargin} />
              </View>
              <View style={styles.summaryFooterCol}>
                <Skeleton width={48} height={10} variant="rounded" />
                <Skeleton width={60} height={13} variant="rounded" style={styles.footerValMargin} />
              </View>
            </View>
          </View>
        </View>

        {/* ACTION BAR */}
        <View style={styles.section}>
          <View style={styles.actionBar}>
            {[1, 2, 3, 4].map(i => (
              <React.Fragment key={`action-skel-${i}`}>
                {i > 1 && <View style={styles.actionDivider} />}
                <View style={styles.actionItem}>
                  <Skeleton width={38} height={38} variant="circular" />
                  <Skeleton width={34} height={10} variant="rounded" style={styles.actionLabelMargin} />
                </View>
              </React.Fragment>
            ))}
          </View>
        </View>

        {/* SECTION HEADING & TABS */}
        <View style={styles.sectionHeading}>
          <Skeleton width={26} height={26} borderRadius={8} style={styles.headingIcon} />
          <View>
            <Skeleton width={120} height={14} variant="rounded" />
            <Skeleton width={160} height={10} variant="rounded" style={styles.headingSubMargin} />
          </View>
        </View>

        {/* TAB CHIPS */}
        <View style={styles.tabsRow}>
          {['Details', 'Timeline'].map(tab => (
            <Skeleton
              key={tab}
              width={110}
              height={36}
              borderRadius={12}
              style={styles.tabChip}
            />
          ))}
        </View>

        {/* DETAILS CARD GRID */}
        <View style={styles.detailsCard}>
          <View style={styles.detailsHeader}>
            <Skeleton width={100} height={14} variant="rounded" />
            <Skeleton width={20} height={20} borderRadius={5} />
          </View>

          <View style={styles.detailsDivider} />

          <View style={styles.detailsGrid}>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <View key={`detail-skel-${i}`} style={styles.detailItem}>
                <View style={styles.detailItemHeader}>
                  <Skeleton width={16} height={16} borderRadius={4} />
                  <Skeleton width={65} height={11} variant="rounded" style={styles.detailItemLabel} />
                </View>
                <Skeleton width="85%" height={14} variant="rounded" style={styles.detailItemVal} />
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F5FA',
  },
  contentContainer: {
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  headerTitleContainer: {
    flex: 1,
    marginHorizontal: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerBadge: {
    marginLeft: 8,
  },
  headerSubtitle: {
    marginTop: 4,
  },
  section: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  summaryAvatar: {
    marginRight: 12,
  },
  summaryInfo: {
    flex: 1,
  },
  summaryContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  summaryContactText: {
    marginLeft: 6,
  },
  summaryStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  subStatusMargin: {
    marginLeft: 8,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#EFF0F4',
    marginVertical: 12,
  },
  summaryFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryFooterCol: {
    flex: 1,
  },
  footerValMargin: {
    marginTop: 4,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#E8EAF1',
  },
  actionItem: {
    flex: 1,
    alignItems: 'center',
  },
  actionLabelMargin: {
    marginTop: 5,
  },
  actionDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#EFF0F4',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 6,
    marginBottom: 10,
  },
  headingIcon: {
    marginRight: 8,
  },
  headingSubMargin: {
    marginTop: 3,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  tabChip: {
    marginRight: 8,
  },
  detailsCard: {
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EAF1',
  },
  detailsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailsDivider: {
    height: 1,
    backgroundColor: '#EFF0F4',
    marginVertical: 10,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  detailItem: {
    width: '50%',
    paddingVertical: 8,
    paddingRight: 8,
  },
  detailItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailItemLabel: {
    marginLeft: 5,
  },
  detailItemVal: {
    marginTop: 5,
    marginLeft: 21,
  },
});

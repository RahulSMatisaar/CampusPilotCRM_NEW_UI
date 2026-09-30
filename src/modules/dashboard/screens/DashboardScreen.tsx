import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import DashboardHeader from '../components/DashboardHeader';
import StatCard from '../components/StatCard';
import QuickActionCard from '../components/QuickActionCard';

import CallOverlay from '../../calling/components/CallOverlay';
import { quickLeadApi } from '../../../api/leadApi';

import {
  mockCallInfo,
  mockNewLead,
  mockExistingLead,
} from '../../calling/mock/callMockData';

export default function DashboardScreen({
  navigation,
}: any) {
  const [
    isCallOverlayVisible,
    setIsCallOverlayVisible,
  ] = useState(false);

  const [callData] = useState(mockCallInfo);

  const [leadData, setLeadData] =
  useState(mockExistingLead);

  const [selectedPeriod, setSelectedPeriod] =
    useState('Week');

  const [
    selectedCounsellor,
    setSelectedCounsellor,
  ] = useState('Ananya Rao');

  const periods = [
    'Today',
    'Week',
    'Month',
    'Quarter',
  ];

  const counsellors = [
    'Ananya Rao',
    'Devansh Mehta',
  ];

  const recentActivities = [
    {
      initials: 'VR',
      title: 'Vihaan Reddy moved',
      subtitle: 'to New',
      time: '12 min ago',
    },
    {
      initials: 'DP',
      title: 'Diya Patel qualified by',
      subtitle: 'Ananya Rao',
      time: '48 min ago',
    },
    {
      initials: 'KS',
      title: 'Kabir Singh',
      subtitle: 'converted',
      time: '2 hr ago',
    },
    {
      initials: 'YB',
      title: 'Yash Bhatt marked',
      subtitle: 'failed',
      time: '3 hr ago',
    },
  ];

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={
          styles.contentContainer
        }
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <DashboardHeader
          navigation={navigation}
        />

        {/* PERIOD FILTER */}
        <View style={styles.periodContainer}>
          {periods.map((period) => {
            const isActive =
              selectedPeriod === period;

            return (
              <TouchableOpacity
                key={period}
                activeOpacity={0.8}
                onPress={() =>
                  setSelectedPeriod(period)
                }
                style={[
                  styles.periodButton,
                  isActive &&
                    styles.periodButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.periodText,
                    isActive &&
                      styles.periodTextActive,
                  ]}
                >
                  {period}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* STAT CARDS */}
        <View style={styles.statsRow}>
          <StatCard
            title="Total Leads"
            value="640"
            change="14% vs last period"
            icon="people-outline"
          />

          <StatCard
            title="New Leads"
            value="218"
            change="218 added"
            icon="add"
          />
        </View>

        {/* LEAD FUNNEL */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardTitle}>
            Lead Funnel
          </Text>

          <FunnelRow
            label="New"
            value="218"
            percentage={100}
          />

          <FunnelRow
            label="Contacted"
            value="164"
            percentage={75}
          />

          <FunnelRow
            label="Qualified"
            value="96"
            percentage={44}
          />

          <FunnelRow
            label="Converted"
            value="42"
            percentage={19}
          />

          <FunnelRow
            label="Failed"
            value="28"
            percentage={13}
          />
        </View>

        {/* COUNSELLOR PERFORMANCE */}
        <View style={styles.sectionCard}>
          <Text style={styles.cardTitle}>
            Counsellor Performance
          </Text>

          <View style={styles.counsellorTabs}>
            {counsellors.map((counsellor) => {
              const isActive =
                selectedCounsellor ===
                counsellor;

              return (
                <TouchableOpacity
                  key={counsellor}
                  activeOpacity={0.8}
                  onPress={() =>
                    setSelectedCounsellor(
                      counsellor,
                    )
                  }
                  style={[
                    styles.counsellorTab,
                    isActive &&
                      styles.counsellorTabActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.counsellorText,
                      isActive &&
                        styles.counsellorTextActive,
                    ]}
                  >
                    {counsellor}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* PERFORMANCE CHART */}
          <View style={styles.chart}>
            <View
              style={[
                styles.bar,
                { height: 25 },
              ]}
            />

            <View
              style={[
                styles.bar,
                { height: 36 },
              ]}
            />

            <View
              style={[
                styles.bar,
                { height: 32 },
              ]}
            />

            <View
              style={[
                styles.bar,
                { height: 51 },
              ]}
            />

            <View
              style={[
                styles.bar,
                { height: 45 },
              ]}
            />

            <View
              style={[
                styles.bar,
                { height: 64 },
              ]}
            />

            <View
              style={[
                styles.bar,
                { height: 72 },
              ]}
            />
          </View>
        </View>

        {/* QUICK ACTIONS */}
        <View style={styles.quickActionsGrid}>
          <QuickActionCard
            title="Add Lead"
            icon="person-add-alt-1"
            onPress={() =>
              navigation.navigate('AddLead')
            }
          />

          <QuickActionCard
            title="Bulk Actions"
            icon="layers"
            iconColor="#5E8DCE"
            iconBackground="#EEF6FF"
          />

          <QuickActionCard
            title="Failed Leads"
            icon="error-outline"
            iconColor="#9B6BE8"
            iconBackground="#F4EDFF"
          />

          <QuickActionCard
            title="Settings"
            icon="settings"
            iconColor="#D7A33B"
            iconBackground="#FFF6DE"
          />
        </View>

        {/* RECENT ACTIVITY */}
        <View style={styles.activityCard}>
          <Text style={styles.cardTitle}>
            Recent Activity
          </Text>

          {recentActivities.map(
            (activity, index) => (
              <View
                key={`${activity.initials}-${index}`}
                style={[
                  styles.activityRow,
                  index ===
                    recentActivities.length - 1 &&
                    styles.lastActivityRow,
                ]}
              >
                <View style={styles.avatar}>
                  <Text
                    style={styles.avatarText}
                  >
                    {activity.initials}
                  </Text>
                </View>

                <View
                  style={
                    styles.activityContent
                  }
                >
                  <Text
                    style={styles.activityTitle}
                    numberOfLines={1}
                  >
                    {activity.title}
                  </Text>

                  <Text
                    style={styles.activitySubtitle}
                    numberOfLines={1}
                  >
                    {activity.subtitle}
                  </Text>
                </View>

                <Text style={styles.activityTime}>
                  {activity.time}
                </Text>
              </View>
            ),
          )}
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>

      {/* EXISTING CALL FUNCTIONALITY */}
      <CallOverlay
        visible={isCallOverlayVisible}
        call={callData}
        lead={leadData}
        onClose={() =>
  setIsCallOverlayVisible(false)
}
        onLeadChange={setLeadData}
        onQuickSave={async () => {
          try {
            if (!leadData.name?.trim()) {
              Alert.alert('Validation', 'Please enter a lead name');
              return;
            }
            await quickLeadApi({
              studentName: leadData.name.trim(),
              studentMobile: leadData.phone,
              email: leadData.email.trim(),
            });
            Alert.alert('Success', 'Lead created successfully!');
            setIsCallOverlayVisible(false);
          } catch (err: any) {
            console.error('[DashboardScreen] Quick Save error:', err);
            Alert.alert(
              'Error',
              err?.response?.data?.message || 'Failed to save lead',
            );
          }
        }}
        onCompleteDetails={() => {
          setIsCallOverlayVisible(false);

          navigation.navigate('AddLead', {
            phone: leadData.phone,
            name: leadData.name,
            email: leadData.email,
          });
        }}
      />
    </View>
  );
}

/* =========================================================
   FUNNEL ROW
========================================================= */

interface FunnelRowProps {
  label: string;
  value: string;
  percentage: number;
}

function FunnelRow({
  label,
  value,
  percentage,
}: FunnelRowProps) {
  return (
    <View style={styles.funnelRow}>
      <Text style={styles.funnelLabel}>
        {label}
      </Text>

      <View
        style={styles.funnelBarBackground}
      >
        <View
          style={[
            styles.funnelBar,
            {
              width: `${percentage}%`,
            },
          ]}
        />
      </View>

      <Text style={styles.funnelValue}>
        {value}
      </Text>
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F5FA',
  },

  container: {
    flex: 1,
    backgroundColor: '#F4F5FA',
  },

  contentContainer: {
    paddingBottom: 20,
  },

  /* PERIOD */

  periodContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginTop: 4,
    marginBottom: 9,
    gap: 7,
  },

  periodButton: {
    height: 29,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: '#ECEEF4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  periodButtonActive: {
    backgroundColor: '#586AF1',
  },

  periodText: {
    fontSize: 9.5,
    color: '#555B6B',
    fontWeight: '500',
  },

  periodTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  /* STAT CARDS */

  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    marginBottom: 9,
  },

  /* COMMON CARD */

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    marginHorizontal: 18,
    marginBottom: 9,
    paddingHorizontal: 11,
    paddingTop: 11,
    paddingBottom: 11,
    borderWidth: 1,
    borderColor: '#E7E9EF',
  },

  cardTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#262B3A',
    marginBottom: 9,
  },

  /* FUNNEL */

  funnelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 23,
  },

  funnelLabel: {
    width: 52,
    fontSize: 8.5,
    color: '#7A7F8D',
  },

  funnelBarBackground: {
    flex: 1,
    height: 6,
    backgroundColor: '#EEF0F5',
    borderRadius: 4,
    overflow: 'hidden',
    marginHorizontal: 5,
  },

  funnelBar: {
    height: 6,
    backgroundColor: '#586AF1',
    borderRadius: 4,
  },

  funnelValue: {
    width: 28,
    textAlign: 'right',
    fontSize: 8.5,
    fontWeight: '600',
    color: '#363B4A',
  },

  /* COUNSELLOR */

  counsellorTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
  },

  counsellorTab: {
    backgroundColor: '#EFF0F4',
    borderRadius: 13,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },

  counsellorTabActive: {
    backgroundColor: '#586AF1',
  },

  counsellorText: {
    fontSize: 8.5,
    color: '#555B69',
    fontWeight: '500',
  },

  counsellorTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  /* CHART */

  chart: {
    height: 82,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 1,
    paddingBottom: 1,
  },

  bar: {
    width: 20,
    backgroundColor: '#20A36B',
    borderRadius: 5,
  },

  /* QUICK ACTIONS */

  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 2,
  },

  /* RECENT ACTIVITY */

  activityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    marginHorizontal: 18,
    marginTop: 2,
    paddingHorizontal: 11,
    paddingTop: 11,
    paddingBottom: 4,
    borderWidth: 1,
    borderColor: '#E7E9EF',
  },

  activityRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F1F5',
  },

  lastActivityRow: {
    borderBottomWidth: 0,
  },

  avatar: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  avatarText: {
    fontSize: 7.5,
    fontWeight: '700',
    color: '#596CF1',
  },

  activityContent: {
    flex: 1,
    paddingRight: 5,
  },

  activityTitle: {
    fontSize: 9,
    color: '#343948',
    fontWeight: '500',
  },

  activitySubtitle: {
    fontSize: 8.5,
    color: '#343948',
    marginTop: 1,
  },

  activityTime: {
    fontSize: 7.5,
    color: '#858A98',
    minWidth: 42,
    textAlign: 'right',
  },

  bottomSpace: {
    height: 65,
  },
});
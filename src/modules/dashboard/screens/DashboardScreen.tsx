import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native';
import DashboardHeader from '../components/DashboardHeader';
import StatCard from '../components/StatCard';
import QuickActionCard from '../components/QuickActionCard';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import CallOverlay from '../../calling/components/CallOverlay';
import calendar from '../../calendar/screens/CalendarScreen';

import {
  mockCallInfo,
  mockNewLead,
} from '../../calling/mock/callMockData';

export default function DashboardScreen({
  navigation,
}: any) {
  const [isCallOverlayVisible, setIsCallOverlayVisible] = useState(false);
  const [callData] = useState(mockCallInfo);
  const [leadData, setLeadData] = useState(mockNewLead);

  return (
 <View style={{ flex: 1 }}>

    <ScrollView

      style={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <DashboardHeader navigation={navigation} />

      <View style={styles.statsContainer}>
  <StatCard
    title="Today's Leads"
    value="125"
    change="+12%"
  />

  <StatCard
    title="Follow Ups"
    value="42"
    change="+8%"
  />
</View>

<View style={styles.statsContainer}>
  <StatCard
    title="Admissions"
    value="18"
    change="+5%"
  />

  <StatCard
    title="Revenue"
    value="₹2.4L"
    change="+18%"
  />
</View>

      <Text style={styles.sectionTitle}>
        Quick Actions
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
       contentContainerStyle={{
  paddingHorizontal: 16,
  paddingBottom: 8,
}}
      >
        <QuickActionCard
  title="Test Call"
  icon="call"
  onPress={() => setIsCallOverlayVisible(true)}
/>
<QuickActionCard
title="Calendar"
icon="calendar-month"
onPress={() => navigation.navigate('CalendarScreen')}
/>
        {/* <QuickActionCard
          title="Add Lead"
          icon="person-add"
        />

        <QuickActionCard
          title="Follow Up"
          icon="event-note"
        />

        <QuickActionCard
          title="Broadcast"
          icon="campaign"
        />

        <QuickActionCard
          title="Add Task"
          icon="assignment-add"
        /> */}
      </ScrollView>

      <Text style={styles.sectionTitle}>
        Recent Activity
      </Text>

      <View style={styles.activityCard}>
  <View style={styles.activityRow}>
    <MaterialIcons
      name="check-circle"
      size={20}
      color="#10B981"
    />

    <View style={styles.activityContent}>
      <Text style={styles.activityTitle}>
        New admission completed
      </Text>

      <Text style={styles.activityTime}>
        5 minutes ago
      </Text>
    </View>
  </View>
</View>

     <View style={styles.activityCard}>
  <View style={styles.activityRow}>
    <MaterialIcons
      name="event"
      size={20}
      color="#F59E0B"
    />

    <View style={styles.activityContent}>
      <Text style={styles.activityTitle}>
        Follow-up scheduled
      </Text>

      <Text style={styles.activityTime}>
        20 minutes ago
      </Text>
    </View>
  </View>
</View>

     <View style={styles.activityCard}>
  <View style={styles.activityRow}>
    <MaterialIcons
      name="campaign"
      size={20}
      color="#3B82F6"
    />

    <View style={styles.activityContent}>
      <Text style={styles.activityTitle}>
        WhatsApp campaign sent
      </Text>

      <Text style={styles.activityTime}>
        1 hour ago
      </Text>
    </View>
  </View>
</View>

<View style={{ height: 120 }} />
    </ScrollView>
     <CallOverlay
      visible={isCallOverlayVisible}
      call={callData}
      lead={leadData}
      onClose={() => setIsCallOverlayVisible(false)}
      onLeadChange={setLeadData}
      onQuickSave={() => {
        console.log('Quick Save', leadData);
        setIsCallOverlayVisible(false);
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    marginTop: 8,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 14,
  },

  activityCard: {
  backgroundColor: '#FFFFFF',
  marginHorizontal: 16,
  marginBottom: 12,
  padding: 18,
  borderRadius: 18,
  elevation: 3,
},

  activityTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },

  activityTime: {
    marginTop: 4,
    fontSize: 12,
    color: '#6B7280',
  },
  activityRow: {
  flexDirection: 'row',
  alignItems: 'center',
},

activityContent: {
  marginLeft: 12,
  flex: 1,
},
});
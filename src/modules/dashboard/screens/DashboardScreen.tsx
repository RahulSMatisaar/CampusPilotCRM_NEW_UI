import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import DashboardHeader from '../components/DashboardHeader';
import StatCard from '../components/StatCard';
import DashboardFollowUpItem from '../components/DashboardFollowUpItem';
import { getDashboardData, type DashboardData } from '../services/dashboardService';
import { showToast } from '../../../components/Toast';
import { useRole } from '../../../roles/useRole';

const EMPTY_DATA: DashboardData = { myLeads: 0, dueToday: 0, overdue: 0, hotLeads: 0, overdueFollowUps: [], todayFollowUps: [] };

export default function DashboardScreen({ navigation }: any) {
  const role = useRole();
  const isCounselor = role === 'counselor';
  const [data, setData] = useState<DashboardData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const result = await getDashboardData(role);
      setData(result);
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? 'Could not load dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role]);

  useFocusEffect(useCallback(() => {
    void loadDashboard(false);
  }, [loadDashboard]));

  const openLeads = () => navigation.navigate('Leads');
  const openHotLeads = () => navigation.navigate('Leads', { initialStatus: 'Hot Leads' });
  const openFollowUps = () => navigation.navigate('FollowUps', { tab: 'overdue' });
  const openOverdue = () => navigation.navigate('FollowUps', { tab: 'overdue' });
  const openAddLead = () => navigation.navigate('AddLead');
  const openAdmittedLeads = () => navigation.navigate('Leads', { initialStatus: 'Admitted Leads' });
  const openLeadDetails = (item: any) => navigation.navigate('LeadDetails', { leadId: String(item.leadId) });
  // Overdue first, then today's follow-ups.
  const cardItems = [...data.overdueFollowUps, ...data.todayFollowUps];
  const overdueIds = new Set(data.overdueFollowUps.map(item => String(item.id)));
  const visibleFollowUps = cardItems.slice(0, 4);

  return (
    <View style={styles.screen}>
      <DashboardHeader navigation={navigation} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadDashboard(false); }} tintColor="#596AF0" />}
      >
        <View style={styles.statsGrid}>
          {isCounselor ? (
            <>
              <StatCard title="My leads" value={loading ? '—' : data.myLeads} subtitle="assigned to you" onPress={openLeads} />
              <StatCard title="Due today" value={loading ? '—' : data.dueToday} subtitle="follow-ups pending" onPress={openFollowUps} />
              <StatCard title="Overdue" value={loading ? '—' : data.overdue} subtitle="needs attention" tone="danger" onPress={openOverdue} />
              <StatCard title="Hot leads" value={loading ? '—' : data.hotLeads} subtitle="ready to convert" onPress={openHotLeads} />
            </>
          ) : role === 'reporting-manager' ? (
            <>
              <StatCard title="Team leads" value={loading ? '—' : data.myLeads} subtitle="you and your team" onPress={openLeads} />
              <StatCard title="Due today" value={loading ? '—' : data.dueToday} subtitle="follow-ups pending" onPress={openFollowUps} />
              <StatCard title="Overdue" value={loading ? '—' : data.overdue} subtitle="needs attention" tone="danger" onPress={openOverdue} />
              <StatCard title="Admitted" value={loading ? '—' : (data.admitted ?? 0)} subtitle="students admitted" onPress={openAdmittedLeads} />
            </>
          ) : (
            <>
              <StatCard title="Total leads" value={loading ? '—' : data.myLeads} subtitle="all leads" onPress={openLeads} />
              <StatCard title="Unassigned" value={loading ? '—' : (data.unassigned ?? '—')} subtitle="need an owner" onPress={openLeads} />
              <StatCard title="Overdue" value={loading ? '—' : data.overdue} subtitle="needs attention" tone="danger" onPress={openOverdue} />
              <StatCard title="Admitted" value={loading ? '—' : (data.admitted ?? 0)} subtitle="students admitted" onPress={openAdmittedLeads} />
            </>
          )}
        </View>

        <TouchableOpacity style={styles.addLead} onPress={openAddLead} activeOpacity={0.75}>
          <View style={styles.addIcon}><MaterialIcons name="person-add" size={24} color="#596AF0" /></View>
          <Text style={styles.addLabel}>Add lead</Text>
        </TouchableOpacity>

        <View style={styles.followUpsCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{isCounselor ? "Today's follow-ups" : 'Team follow-ups today'}</Text>
            <TouchableOpacity onPress={openFollowUps} hitSlop={8}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {loading && cardItems.length === 0 ? (
            <View style={styles.stateRow}><ActivityIndicator color="#596AF0" /><Text style={styles.stateText}>Loading follow-ups…</Text></View>
          ) : visibleFollowUps.length ? (
            visibleFollowUps.map(item => <DashboardFollowUpItem key={String(item.id)} item={item} overdue={overdueIds.has(String(item.id))} onLeadPress={openLeadDetails} />)
          ) : (
            <View style={styles.stateRow}><MaterialIcons name="event-available" size={18} color="#98A2B3" /><Text style={styles.stateText}>No follow-ups scheduled for today.</Text></View>
          )}
          {!loading && cardItems.length > visibleFollowUps.length && (
            <TouchableOpacity style={styles.moreRow} onPress={openFollowUps}>
              <Text style={styles.moreText}>View {cardItems.length - visibleFollowUps.length} more follow-ups</Text>
              <MaterialIcons name="chevron-right" size={17} color="#596AF0" />
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3F5FA' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 20, gap: 10 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  stateRow: { minHeight: 64, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderTopWidth: 1, borderTopColor: '#EEF1F6' },
  stateText: { color: '#7B8498', fontSize: 10 },
  moreRow: { minHeight: 35, borderTopWidth: 1, borderTopColor: '#EEF1F6', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 3 },
  moreText: { color: '#344DB5', fontSize: 10, fontWeight: '700' },
   addLead: {
    minHeight: 100,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#DDE3EE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },

  addIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  addLabel: {
    color: '#182238',
    fontSize: 14,
    fontWeight: '700',
  },

  followUpsCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDE3EE',
    borderRadius: 11,
    overflow: 'hidden',
  },

  sectionHeader: {
    minHeight: 58,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#182238',
  },

  seeAll: {
    color: '#344DB5',
    fontSize: 12,
    fontWeight: '700',
  },
});
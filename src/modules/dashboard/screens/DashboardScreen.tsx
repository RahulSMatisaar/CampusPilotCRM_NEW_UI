import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';
import DashboardHeader from '../components/DashboardHeader';
import StatCard from '../components/StatCard';
import DashboardFollowUpItem from '../components/DashboardFollowUpItem';
import AddLeadFabMenu from '../components/AddLeadFabMenu';
import TeamTodayCard from '../components/TeamTodayCard';
import { getDashboardData, type DashboardData, type DashboardRole } from '../services/dashboardService';
import { getTeamOverview, type TeamMember } from '../../../roles/shared/teamApi';
import { showToast } from '../../../components/Toast';
import { useRole } from '../../../roles/useRole';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

const EMPTY_DATA: DashboardData = {
  myLeads: 0,
  dueToday: 0,
  overdue: 0,
  newLeads: 0,
  hotLeads: 0,
  overdueFollowUps: [],
  todayFollowUps: [],
};

const formatCurrencyCompact = (amount: number | null | undefined): string => {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
};

export default function DashboardScreen({ navigation }: any) {
  const role = useRole() as DashboardRole;
  const isCounselor = role === 'counselor';
  const isSuperAdmin = role === 'super-admin';

  const [data, setData] = useState<DashboardData>(EMPTY_DATA);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(
    async (showLoader = true) => {
      if (showLoader) setLoading(true);
      try {
        const [result, teamResult] = await Promise.allSettled([
          getDashboardData(role),
          isCounselor
            ? Promise.resolve(null)
            : getTeamOverview(role === 'admin' || role === 'super-admin'),
        ]);

        if (result.status === 'fulfilled') {
          setData(result.value);
        } else {
          showToast(
            (result.reason as any)?.response?.data?.message ?? 'Could not load dashboard data',
          );
        }

        if (teamResult.status === 'fulfilled' && teamResult.value) {
          setTeamMembers(teamResult.value.counselors);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isCounselor, role],
  );

  useFocusEffect(
    useCallback(() => {
      void loadDashboard(false);
    }, [loadDashboard]),
  );

  const openLeads = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'leads' });
    navigation.navigate('Leads');
  };
  const openNewLeads = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'new_leads' });
    navigation.navigate('Leads', { initialStatus: 'New' });
  };
  const openHotLeads = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'hot_leads' });
    navigation.navigate('Leads', { initialStatus: 'Hot Leads' });
  };
  const openAdmittedLeads = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'admitted_leads' });
    navigation.navigate('Leads', { initialStatus: 'Admitted Leads' });
  };
  const openFollowUpsToday = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'followups_today' });
    navigation.navigate('FollowUps', { tab: 'today' });
  };
  const openOverdue = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'followups_overdue' });
    navigation.navigate('FollowUps', { tab: 'overdue' });
  };
  const openQuickAdd = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'quick_add' });
    navigation.navigate('QuickLead');
  };
  const openAddLead = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'add_lead' });
    navigation.navigate('AddLead');
  };
  const openLeadDetails = (item: any) => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'lead_details' });
    navigation.navigate('LeadDetails', { leadId: String(item.leadId) });
  };

  const openTeam = () => {
    void trackGoogleAnalyticsEvent('dashboard_shortcut_tap', { target: 'team' });
    const state = navigation.getState?.();
    if (state?.routeNames?.includes?.('Team')) {
      navigation.navigate('Team');
    } else {
      navigation.navigate('Leads');
    }
  };

  const cardItems = data.todayFollowUps;
  const visibleFollowUps = cardItems.slice(0, 4);

  return (
    <View style={styles.screen}>
      <DashboardHeader navigation={navigation} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          !isSuperAdmin && styles.contentWithFab,
        ]}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadDashboard(false);
            }}
            tintColor="#2F4AA6"
          />
        }
      >
        <View style={styles.statsGrid}>
          {isCounselor ? (
            <>
              <StatCard
                title="Due today"
                value={loading ? '—' : data.dueToday}
                tone="primary"
                icon={
                  <MaterialCommunityIcons
                    name="calendar-check-outline"
                    size={20}
                    color="#2F4AA6"
                  />
                }
                onPress={openFollowUpsToday}
              />
              <StatCard
                title="Overdue"
                value={loading ? '—' : data.overdue}
                tone="danger"
                icon={<Ionicons name="alarm-outline" size={20} color="#DC2626" />}
                onPress={openOverdue}
              />
              <StatCard
                title="New leads"
                value={loading ? '—' : data.newLeads}
                tone="neutral"
                icon={<Ionicons name="sparkles-outline" size={20} color="#111827" />}
                onPress={openNewLeads}
              />
              <StatCard
                title="Hot leads"
                value={loading ? '—' : data.hotLeads}
                tone="warning"
                icon={<Ionicons name="flame-outline" size={20} color="#B45309" />}
                onPress={openHotLeads}
              />
            </>
          ) : role === 'reporting-manager' ? (
            <>
              <StatCard
                title="Team leads"
                value={loading ? '—' : data.myLeads}
                tone="primary"
                icon={
                  <MaterialCommunityIcons
                    name="account-group-outline"
                    size={20}
                    color="#2F4AA6"
                  />
                }
                onPress={openLeads}
              />
              <StatCard
                title="Due today"
                value={loading ? '—' : data.dueToday}
                tone="neutral"
                icon={
                  <MaterialCommunityIcons
                    name="calendar-check-outline"
                    size={20}
                    color="#111827"
                  />
                }
                onPress={openFollowUpsToday}
              />
              <StatCard
                title="Overdue"
                value={loading ? '—' : data.overdue}
                tone="danger"
                icon={<Ionicons name="alarm-outline" size={20} color="#DC2626" />}
                onPress={openOverdue}
              />
              <StatCard
                title="Admitted"
                value={loading ? '—' : data.admitted ?? 0}
                tone="success"
                icon={
                  <Ionicons
                    name="school-outline"
                    size={20}
                    color="#16A34A"
                  />
                }
                onPress={openAdmittedLeads}
              />
            </>
          ) : role === 'admin' ? (
            <>
              <StatCard
                title="Total leads"
                value={loading ? '—' : data.myLeads}
                tone="neutral"
                icon={
                  <MaterialCommunityIcons
                    name="contacts-outline"
                    size={20}
                    color="#111827"
                  />
                }
                onPress={openLeads}
              />
              <StatCard
                title="Unassigned"
                value={loading ? '—' : data.unassigned ?? '—'}
                tone="warning"
                icon={
                  <Ionicons
                    name="person-add-outline"
                    size={20}
                    color="#B45309"
                  />
                }
                onPress={openLeads}
              />
              <StatCard
                title="Overdue"
                value={loading ? '—' : data.overdue}
                tone="danger"
                icon={<Ionicons name="alarm-outline" size={20} color="#DC2626" />}
                onPress={openOverdue}
              />
              <StatCard
                title="Admitted"
                value={loading ? '—' : data.admitted ?? 0}
                tone="success"
                icon={
                  <Ionicons
                    name="school-outline"
                    size={20}
                    color="#16A34A"
                  />
                }
                onPress={openAdmittedLeads}
              />
            </>
          ) : (
            <>
              <StatCard
                title="Leads"
                value={loading ? '—' : data.myLeads}
                tone="primary"
                icon={
                  <MaterialCommunityIcons
                    name="account-group-outline"
                    size={20}
                    color="#2F4AA6"
                  />
                }
                onPress={openLeads}
              />
              <StatCard
                title="Admitted"
                value={loading ? '—' : data.admitted ?? 0}
                tone="success"
                icon={
                  <Ionicons
                    name="school-outline"
                    size={20}
                    color="#16A34A"
                  />
                }
                onPress={openAdmittedLeads}
              />
              <StatCard
                title="Spend"
                value={loading ? '—' : formatCurrencyCompact(data.spend)}
                tone="neutral"
                icon={
                  <MaterialCommunityIcons
                    name="currency-inr"
                    size={20}
                    color="#4F46E5"
                  />
                }
              />
              <StatCard
                title="Cost per lead"
                value={loading ? '—' : formatCurrencyCompact(data.costPerLead)}
                tone="warning"
                icon={
                  <MaterialCommunityIcons
                    name="chart-line"
                    size={20}
                    color="#B45309"
                  />
                }
              />
            </>
          )}
        </View>

        <View style={styles.followUpsCard}>
          <View style={styles.sectionHeader}>
            <Text
              style={[
                styles.sectionTitle,
                Platform.OS === 'ios' && styles.iosSectionTitle,
              ]}
              numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {isCounselor ? "Today's follow-ups" : 'Team follow-ups today'}
            </Text>
            <TouchableOpacity
              onPress={openFollowUpsToday}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="View all follow-ups"
            >
              <Text
                style={styles.seeAll}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                View all
              </Text>
            </TouchableOpacity>
          </View>

          {loading && cardItems.length === 0 ? (
            <View style={styles.stateRow}>
              <ActivityIndicator color="#2F4AA6" />
              <Text style={styles.stateText}>Loading follow-ups…</Text>
            </View>
          ) : visibleFollowUps.length ? (
            visibleFollowUps.map(item => (
              <DashboardFollowUpItem
                key={String(item.id)}
                item={item}
                onLeadPress={openLeadDetails}
              />
            ))
          ) : (
            <View style={styles.stateRow}>
              <MaterialIcons name="event-available" size={18} color="#94A3B8" />
              <Text style={styles.stateText}>No follow-ups scheduled for today.</Text>
            </View>
          )}

          {!loading && cardItems.length > visibleFollowUps.length ? (
            <TouchableOpacity
              style={styles.moreRow}
              onPress={openFollowUpsToday}
              accessibilityRole="button"
            >
              <Text
                style={styles.moreText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                View {cardItems.length - visibleFollowUps.length} more follow-ups
              </Text>
              <MaterialIcons name="chevron-right" size={17} color="#2F4AA6" />
            </TouchableOpacity>
          ) : null}
        </View>

        {!isCounselor ? (
          <TeamTodayCard
            members={teamMembers}
            onSeeTeam={openTeam}
            onMemberPress={member => {
              if (!member.loginId) return; // no login yet, so no leads to open
              navigation.navigate('Leads', {
                initialOwnerId: member.loginId,
                initialOwnerName: member.name,
              });
            }}
          />
        ) : null}
      </ScrollView>

      {!isSuperAdmin ? (
        <AddLeadFabMenu
          onQuickAdd={openQuickAdd}
          onFullEnquiry={openAddLead}
          bottomOffset={16}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F6FA',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 12,
  },
  contentWithFab: {
    paddingBottom: 88,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  followUpsCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    overflow: 'hidden',
  },
  sectionHeader: {
    minHeight: 52,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  iosSectionTitle: {
    flex: 1,
    marginRight: 8,
  },
  seeAll: {
    color: '#2F4AA6',
    fontSize: 12.5,
    fontWeight: '700',
  },
  stateRow: {
    minHeight: 64,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
  },
  stateText: {
    color: '#64748B',
    fontSize: 12,
  },
  moreRow: {
    minHeight: Platform.OS === 'ios' ? 44 : 38,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
  },
  moreText: {
    color: '#2F4AA6',
    fontSize: 12,
    fontWeight: '700',
  },
});

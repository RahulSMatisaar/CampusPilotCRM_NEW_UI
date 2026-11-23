<<<<<<< HEAD
import React, { useCallback, useMemo, useState } from 'react';
=======
import React, { useCallback, useState } from 'react';
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import AppHeader from '../../components/AppHeader';
import { getInitials } from '../../utils/getInitials';
import {
  getTeamOverview,
<<<<<<< HEAD
  type TeamMember,
=======
  type TeamCounselor,
  type TeamManager,
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
  type TeamOverview,
} from './teamApi';

type Props = { role: 'reporting-manager' | 'admin' };

<<<<<<< HEAD
const EMPTY: TeamOverview = { counselors: [], managers: [] };
const fmt = (value: number | undefined | null) => (value ?? 0).toLocaleString('en-IN');
const percent = (value: number | undefined | null) => `${Number((value ?? 0).toFixed(1))}%`;
const sum = (items: TeamMember[], pick: (item: TeamMember) => number) =>
  items.reduce((total, item) => total + (pick(item) || 0), 0);
=======
const EMPTY: TeamOverview = { counselors: [], summary: null, managers: [], managerSummary: null };
const fmt = (value: number | undefined | null) => (value ?? 0).toLocaleString('en-IN');

const capacityTone = (status?: string | null) => {
  const key = String(status ?? '').toLowerCase();
  if (key.startsWith('above')) return { bg: '#FEE4E2', fg: '#B42318' };
  if (key.startsWith('at')) return { bg: '#FFF3D7', fg: '#8A5B00' };
  if (key.startsWith('below')) return { bg: '#DDF8EC', fg: '#07865A' };
  return { bg: '#F0F3F9', fg: '#596579' };
};
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063

function Tile({ title, value, tone }: { title: string; value: string | number; tone?: 'danger' }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileTitle}>{title}</Text>
      <Text style={[styles.tileValue, tone === 'danger' && styles.tileDanger]}>{value}</Text>
    </View>
  );
}

<<<<<<< HEAD
function Stat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, danger && value > 0 && styles.statDanger]}>{fmt(value)}</Text>
=======
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{fmt(value)}</Text>
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

<<<<<<< HEAD
function PersonCard({ member, onPress }: { member: TeamMember; onPress?: () => void }) {
  const body = (
    <>
      <View style={styles.cardTop}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{getInitials(member.name, '?')}</Text></View>
        <View style={styles.cardInfo}>
          <Text style={styles.name} numberOfLines={1}>{member.name}</Text>
          {!!member.email && <Text style={styles.subtitle} numberOfLines={1}>{member.email}</Text>}
        </View>
        <View style={[styles.chip, member.isActive ? styles.chipOn : styles.chipOff]}>
          <Text style={[styles.chipText, member.isActive ? styles.chipTextOn : styles.chipTextOff]}>
            {member.isActive ? 'Active' : 'Inactive'}
          </Text>
        </View>
        {onPress && <MaterialIcons name="chevron-right" size={20} color="#98A2B3" />}
      </View>
      <View style={styles.statsRow}>
        <Stat label="Leads" value={member.totalLeads} />
        <Stat label="Due today" value={member.today} />
        <Stat label="Overdue" value={member.overdue} danger />
        <Stat label="Hot" value={member.hot} />
      </View>
      <Text style={styles.metaLine}>
        {`Admitted ${fmt(member.studentsAdmitted)}  ·  Conversion ${percent(member.conversionPercent)}  ·  Contacted ${fmt(member.contactedLeads)}`}
      </Text>
    </>
  );
  return onPress ? (
    <TouchableOpacity style={styles.card} activeOpacity={0.8} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open leads of ${member.name}`}>
=======
type PersonCardProps = {
  name: string;
  subtitle: string;
  chip: { label: string; on: boolean } | null;
  leads: number;
  pending: number;
  active: number;
  capacity?: number | null;
  capacityStatus?: string | null;
  onPress?: () => void;
};

function PersonCard({ name, subtitle, chip, leads, pending, active, capacity, capacityStatus, onPress }: PersonCardProps) {
  const tone = capacityTone(capacityStatus);
  const body = (
    <>
      <View style={styles.cardTop}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{getInitials(name, '?')}</Text></View>
        <View style={styles.cardInfo}>
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
          {!!subtitle && <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>}
        </View>
        {chip && (
          <View style={[styles.chip, chip.on ? styles.chipOn : styles.chipOff]}>
            <Text style={[styles.chipText, chip.on ? styles.chipTextOn : styles.chipTextOff]}>{chip.label}</Text>
          </View>
        )}
        {onPress && <MaterialIcons name="chevron-right" size={20} color="#98A2B3" />}
      </View>
      <View style={styles.statsRow}>
        <Stat label="Leads" value={leads} />
        <Stat label="Pending" value={pending} />
        <Stat label="Active" value={active} />
      </View>
      {!!capacityStatus && (
        <View style={styles.capacityRow}>
          <View style={[styles.capacityPill, { backgroundColor: tone.bg }]}>
            <Text style={[styles.capacityText, { color: tone.fg }]}>{capacityStatus}</Text>
          </View>
          {capacity !== null && capacity !== undefined && <Text style={styles.capacityNote}>Capacity {capacity}</Text>}
        </View>
      )}
    </>
  );
  return onPress ? (
    <TouchableOpacity style={styles.card} activeOpacity={0.8} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open leads of ${name}`}>
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
      {body}
    </TouchableOpacity>
  ) : (
    <View style={styles.card}>{body}</View>
  );
}

/*
 * Team tab for reporting managers and admins.
 *  - Reporting manager: their counsellors.
 *  - Admin: counsellors and reporting managers (switch at the top).
<<<<<<< HEAD
 * Every person comes with their counts from the server (leads, due today, overdue, hot ...).
=======
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
 * Tapping a counsellor opens Leads filtered to that person.
 */
export default function TeamScreenBase({ role }: Props) {
  const navigation = useNavigation<any>();
  const isAdmin = role === 'admin';
  const [data, setData] = useState<TeamOverview>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'counselors' | 'managers'>('counselors');

  const load = useCallback(async () => {
    try {
      const result = await getTeamOverview(isAdmin);
      setData(result);
      setError(null);
    } catch (e: any) {
      setError(e?.response?.data?.message ?? 'Could not load the team. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAdmin]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

<<<<<<< HEAD
  const openCounselorLeads = (item: TeamMember) =>
    navigation.navigate('Leads', { initialOwnerId: item.loginId, initialOwnerName: item.name });

  const showManagers = isAdmin && tab === 'managers';
  const list = showManagers ? data.managers : data.counselors;

  const totals = useMemo(() => ({
    people: list.length,
    leads: sum(list, item => item.totalLeads),
    dueToday: sum(list, item => item.today),
    overdue: sum(list, item => item.overdue),
  }), [list]);
=======
  const openCounselorLeads = (item: TeamCounselor) =>
    navigation.navigate('Leads', { initialOwnerId: item.loginId, initialOwnerName: item.name });

  const showManagers = isAdmin && tab === 'managers';
  const summary = data.summary;
  const managerSummary = data.managerSummary;

  const subtitleFor = (item: TeamCounselor | TeamManager) =>
    [item.campus, item.location].filter(Boolean).join(' · ');
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063

  return (
    <View style={styles.screen}>
      <AppHeader title="Team" subtitle={isAdmin ? 'Counsellors and managers' : 'Your counsellors'} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor="#596AF0" />}
      >
        {isAdmin && (
          <View style={styles.segment}>
            {(['counselors', 'managers'] as const).map(key => (
              <TouchableOpacity
                key={key}
                style={[styles.segmentButton, tab === key && styles.segmentActive]}
                onPress={() => setTab(key)}
                accessibilityRole="button"
              >
                <Text style={[styles.segmentText, tab === key && styles.segmentTextActive]}>
                  {key === 'counselors' ? 'Counsellors' : 'Managers'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {!loading && !error && (
          <View style={styles.tiles}>
<<<<<<< HEAD
            <Tile title={showManagers ? 'Managers' : 'Counsellors'} value={fmt(totals.people)} />
            <Tile title="Due today" value={fmt(totals.dueToday)} />
            <Tile title="Overdue" value={fmt(totals.overdue)} tone="danger" />
=======
            {showManagers ? (
              <>
                <Tile title="Managers" value={fmt(managerSummary?.totalManagers ?? data.managers.length)} />
                <Tile title="Assigned leads" value={fmt(managerSummary?.totalAssignedLeads)} />
                <Tile title="Above capacity" value={fmt(managerSummary?.aboveCapacityCount)} tone="danger" />
              </>
            ) : (
              <>
                <Tile title="Counsellors" value={fmt(summary?.totalCounsellors ?? data.counselors.length)} />
                <Tile title="Active today" value={fmt(summary?.activeToday)} />
                <Tile title="Above capacity" value={fmt(summary?.aboveCapacity)} tone="danger" />
              </>
            )}
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
          </View>
        )}

        {loading ? (
          <View style={styles.state}><ActivityIndicator color="#596AF0" /><Text style={styles.stateText}>Loading team…</Text></View>
        ) : error ? (
          <View style={styles.state}>
            <MaterialIcons name="error-outline" size={22} color="#D92D20" />
            <Text style={styles.stateText}>{error}</Text>
            <TouchableOpacity style={styles.retry} onPress={() => { setLoading(true); void load(); }}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
<<<<<<< HEAD
        ) : list.length ? (
          list.map((item, index) => (
            <PersonCard
              key={`${showManagers ? 'm' : 'c'}-${item.loginId || `row${index}`}`}
              member={item}
              onPress={showManagers ? undefined : () => openCounselorLeads(item)}
=======
        ) : showManagers ? (
          data.managers.length ? (
            data.managers.map(item => (
              <PersonCard
                key={`m-${item.id}`}
                name={item.name}
                subtitle={subtitleFor(item)}
                chip={{ label: item.activeToday ? 'Active today' : 'Not active today', on: Boolean(item.activeToday) }}
                leads={item.assignedLeads}
                pending={item.pendingLeads}
                active={item.activeLeads}
                capacity={item.capacity}
                capacityStatus={item.capacityStatus}
              />
            ))
          ) : (
            <View style={styles.state}><Text style={styles.stateText}>No reporting managers found.</Text></View>
          )
        ) : data.counselors.length ? (
          data.counselors.map(item => (
            <PersonCard
              key={`c-${item.loginId}`}
              name={item.name}
              subtitle={subtitleFor(item)}
              chip={item.status ? { label: item.status, on: item.status.toLowerCase() === 'active' } : null}
              leads={item.assignedLeads}
              pending={item.pendingLeads}
              active={item.activeLeads}
              capacity={item.capacity}
              capacityStatus={item.capacityStatus}
              onPress={() => openCounselorLeads(item)}
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
            />
          ))
        ) : (
          <View style={styles.state}>
            <MaterialIcons name="groups" size={26} color="#98A2B3" />
<<<<<<< HEAD
            <Text style={styles.stateText}>
              {showManagers
                ? 'No reporting managers found.'
                : isAdmin ? 'No counsellors found.' : 'No counsellors are assigned to you yet.'}
            </Text>
          </View>
        )}
=======
            <Text style={styles.stateText}>{isAdmin ? 'No counsellors found.' : 'No counsellors are assigned to you yet.'}</Text>
          </View>
        )}

        {!loading && !error && !showManagers && data.counselors.length > 0 && (
          <Text style={styles.footnote}>Overdue and follow-up counts for each counsellor are coming soon.</Text>
        )}
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3F5FA' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 24, gap: 10 },
  segment: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10 },
  segmentButton: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8 },
  segmentActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  segmentText: { fontSize: 12, fontWeight: '600', color: '#7B8498' },
  segmentTextActive: { color: '#344DB5' },
  tiles: { flexDirection: 'row', gap: 7 },
  tile: { flex: 1, minHeight: 64, backgroundColor: '#FFFFFF', borderColor: '#DDE3EE', borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 9, justifyContent: 'center' },
  tileTitle: { color: '#5D6A83', fontSize: 10, marginBottom: 3 },
  tileValue: { color: '#17233B', fontSize: 20, lineHeight: 23, fontWeight: '800' },
  tileDanger: { color: '#D92D20' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EE', borderRadius: 11, padding: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#344DB5', fontSize: 13, fontWeight: '800' },
  cardInfo: { flex: 1 },
  name: { color: '#182238', fontSize: 14, fontWeight: '700' },
  subtitle: { color: '#7B8498', fontSize: 10.5, marginTop: 2 },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  chipOn: { backgroundColor: '#DDF8EC' },
  chipOff: { backgroundColor: '#F0F3F9' },
  chipText: { fontSize: 9.5, fontWeight: '700' },
  chipTextOn: { color: '#07865A' },
  chipTextOff: { color: '#596579' },
  statsRow: { flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF1F6' },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: '#17233B', fontSize: 16, fontWeight: '800' },
<<<<<<< HEAD
  statDanger: { color: '#D92D20' },
  statLabel: { color: '#7B8498', fontSize: 10, marginTop: 2 },
  metaLine: { color: '#7B8498', fontSize: 10.5, marginTop: 10, textAlign: 'center' },
=======
  statLabel: { color: '#7B8498', fontSize: 10, marginTop: 2 },
  capacityRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  capacityPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  capacityText: { fontSize: 10, fontWeight: '700' },
  capacityNote: { color: '#7B8498', fontSize: 10 },
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
  state: { minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  stateText: { color: '#7B8498', fontSize: 12, textAlign: 'center' },
  retry: { marginTop: 4, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: '#596AF0' },
  retryText: { color: '#344DB5', fontSize: 12, fontWeight: '700' },
<<<<<<< HEAD
=======
  footnote: { color: '#98A2B3', fontSize: 10.5, textAlign: 'center', marginTop: 4 },
>>>>>>> 8c3b622e222c4f372ac9c3998a15a50fd2096063
});

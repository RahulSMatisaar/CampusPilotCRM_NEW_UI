import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import AppHeader from '../../components/AppHeader';
import { getInitials } from '../../utils/getInitials';
import { trackGoogleAnalyticsEvent } from '../../firebase/analytics';
import {
  getTeamOverview,
  type TeamMember,
  type TeamOverview,
} from './teamApi';

type Props = { role: 'reporting-manager' | 'admin' };

const EMPTY: TeamOverview = { counselors: [], managers: [] };
const fmt = (value: number | undefined | null) => (value ?? 0).toLocaleString('en-IN');
const percent = (value: number | undefined | null) => `${Number((value ?? 0).toFixed(1))}%`;
const sum = (items: TeamMember[], pick: (item: TeamMember) => number) =>
  items.reduce((total, item) => total + (pick(item) || 0), 0);
const iosTabularStyle: TextStyle | undefined =
  Platform.OS === 'ios' ? { fontVariant: ['tabular-nums'] } : undefined;

function Tile({ title, value, tone }: { title: string; value: string | number; tone?: 'danger' }) {
  return (
    <View style={styles.tile}>
      <Text
        style={styles.tileTitle}
        numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {title}
      </Text>
      <Text
        style={[styles.tileValue, tone === 'danger' && styles.tileDanger, iosTabularStyle]}
        numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
        adjustsFontSizeToFit={Platform.OS === 'ios'}
        minimumFontScale={Platform.OS === 'ios' ? 0.75 : undefined}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
      >
        {value}
      </Text>
    </View>
  );
}

function Stat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text
        style={[styles.statValue, danger && value > 0 && styles.statDanger, iosTabularStyle]}
        numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
        adjustsFontSizeToFit={Platform.OS === 'ios'}
        minimumFontScale={Platform.OS === 'ios' ? 0.75 : undefined}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
      >
        {fmt(value)}
      </Text>
      <Text
        style={styles.statLabel}
        numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
      >
        {label}
      </Text>
    </View>
  );
}

function PersonCard({ member, onPress }: { member: TeamMember; onPress?: () => void }) {
  const body = (
    <>
      <View style={styles.cardTop}>
        <View style={styles.avatar}>
          <Text
            style={styles.avatarText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
          >
            {getInitials(member.name, '?')}
          </Text>
        </View>
        <View style={styles.cardInfo}>
          <Text
            style={styles.name}
            numberOfLines={1}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {member.name}
          </Text>
          {!!member.personCode && (
            <View style={styles.codeChip}>
              <MaterialIcons name="tag" size={11} color="#596AF0" />
              <Text
                style={styles.codeText}
                numberOfLines={1}
                selectable
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
              >
                {member.personCode}
              </Text>
            </View>
          )}
          {!!member.email && (
            <Text
              style={styles.subtitle}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {member.email}
            </Text>
          )}
        </View>
        <View style={[styles.chip, member.isActive ? styles.chipOn : styles.chipOff]}>
          <Text
            style={[styles.chipText, member.isActive ? styles.chipTextOn : styles.chipTextOff]}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
          >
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
      <Text
        style={[styles.metaLine, iosTabularStyle]}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
      >
        {`Admitted ${fmt(member.studentsAdmitted)}  ·  Conversion ${percent(member.conversionPercent)}  ·  Contacted ${fmt(member.contactedLeads)}`}
      </Text>
      {member.counsellorsCount !== undefined && (
        <Text
          style={[styles.metaLine, iosTabularStyle]}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
        >
          {`Counsellors ${fmt(member.counsellorsCount)}`}
        </Text>
      )}
      {!!member.reportingManagerName && member.counsellorsCount === undefined && (
        <Text
          style={styles.metaLine}
          numberOfLines={1}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
        >
          {`Reports to ${member.reportingManagerName}`}
        </Text>
      )}
    </>
  );
  return onPress ? (
    <TouchableOpacity style={styles.card} activeOpacity={0.8} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open leads of ${member.name}`}>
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
 * Every person comes with their counts from the server (leads, due today, overdue, hot ...).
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

  const openCounselorLeads = (item: TeamMember) => {
    // A person without a login cannot own leads, so there is nothing to open for them.
    if (!item.loginId) return;
    void trackGoogleAnalyticsEvent('team_counselor_opened');
    navigation.navigate('Leads', { initialOwnerId: item.loginId, initialOwnerName: item.name });
  };

  const showManagers = isAdmin && tab === 'managers';
  const list = showManagers ? data.managers : data.counselors;

  const totals = useMemo(() => ({
    people: list.length,
    leads: sum(list, item => item.totalLeads),
    dueToday: sum(list, item => item.today),
    overdue: sum(list, item => item.overdue),
  }), [list]);

  return (
    <View style={styles.screen}>
      <AppHeader title="Team" subtitle={isAdmin ? 'Counsellors and managers' : 'Your counsellors'} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor="#596AF0" />}
      >
        {isAdmin && (
          <View style={styles.segment}>
            {(['counselors', 'managers'] as const).map(key => (
              <TouchableOpacity
                key={key}
                style={[styles.segmentButton, tab === key && styles.segmentActive]}
                onPress={() => {
                  void trackGoogleAnalyticsEvent('team_tab_switched', { tab: key });
                  setTab(key);
                }}
                accessibilityRole="button"
                accessibilityState={Platform.OS === 'ios' ? { selected: tab === key } : undefined}
              >
                <Text
                  style={[styles.segmentText, tab === key && styles.segmentTextActive]}
                  numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                >
                  {key === 'counselors' ? 'Counsellors' : 'Managers'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {!loading && !error && (
          <View style={styles.tiles}>
            <Tile title={showManagers ? 'Managers' : 'Counsellors'} value={fmt(totals.people)} />
            <Tile title="Due today" value={fmt(totals.dueToday)} />
            <Tile title="Overdue" value={fmt(totals.overdue)} tone="danger" />
          </View>
        )}

        {loading ? (
          <View style={styles.state}>
            <ActivityIndicator color="#596AF0" />
            <Text style={styles.stateText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>
              Loading team…
            </Text>
          </View>
        ) : error ? (
          <View style={styles.state}>
            <MaterialIcons name="error-outline" size={22} color="#D92D20" />
            <Text style={styles.stateText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>
              {error}
            </Text>
            <TouchableOpacity
              style={styles.retry}
              onPress={() => { setLoading(true); void load(); }}
              accessibilityRole="button"
            >
              <Text style={styles.retryText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>
                Try again
              </Text>
            </TouchableOpacity>
          </View>
        ) : list.length ? (
          list.map((item, index) => (
            <PersonCard
              key={`${showManagers ? 'm' : 'c'}-${item.personId || item.loginId || `row${index}`}`}
              member={item}
              onPress={showManagers || !item.loginId ? undefined : () => openCounselorLeads(item)}
            />
          ))
        ) : (
          <View style={styles.state}>
            <MaterialIcons name="groups" size={26} color="#98A2B3" />
            <Text style={styles.stateText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>
              {showManagers
                ? 'No reporting managers found.'
                : isAdmin ? 'No counsellors found.' : 'No counsellors are assigned to you yet.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3F5FA' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 24, gap: 10 },
  segment: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10 },
  segmentButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    ...(Platform.OS === 'ios' ? { minHeight: 44, justifyContent: 'center' } : null),
  },
  segmentActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.08,
          shadowRadius: 2,
        }
      : null),
  },
  segmentText: { fontSize: 12, fontWeight: '600', color: '#7B8498' },
  segmentTextActive: { color: '#344DB5' },
  tiles: { flexDirection: 'row', gap: 7 },
  tile: {
    flex: 1,
    minHeight: 64,
    backgroundColor: '#FFFFFF',
    borderColor: '#DDE3EE',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
    justifyContent: 'center',
    ...(Platform.OS === 'ios' ? { minWidth: 0 } : null),
  },
  tileTitle: { color: '#5D6A83', fontSize: 10, marginBottom: 3 },
  tileValue: { color: '#17233B', fontSize: 20, lineHeight: 23, fontWeight: '800' },
  tileDanger: { color: '#D92D20' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE3EE', borderRadius: 11, padding: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'ios' ? { flexShrink: 0 } : null),
  },
  avatarText: { color: '#344DB5', fontSize: 13, fontWeight: '800' },
  cardInfo: { flex: 1, ...(Platform.OS === 'ios' ? { minWidth: 0 } : null) },
  name: { color: '#182238', fontSize: 14, fontWeight: '700' },
  subtitle: { color: '#7B8498', fontSize: 10.5, marginTop: 2 },
  codeChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF0FE',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginTop: 3,
    ...(Platform.OS === 'ios' ? { maxWidth: '100%' } : null),
  },
  codeText: {
    marginLeft: 3,
    fontSize: 10.5,
    fontWeight: '700',
    color: '#596AF0',
    letterSpacing: 0.3,
    ...(Platform.OS === 'ios' ? { flexShrink: 1 } : null),
  },
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, ...(Platform.OS === 'ios' ? { flexShrink: 0 } : null) },
  chipOn: { backgroundColor: '#DDF8EC' },
  chipOff: { backgroundColor: '#F0F3F9' },
  chipText: { fontSize: 9.5, fontWeight: '700' },
  chipTextOn: { color: '#07865A' },
  chipTextOff: { color: '#596579' },
  statsRow: { flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF1F6' },
  stat: { flex: 1, alignItems: 'center', ...(Platform.OS === 'ios' ? { minWidth: 0 } : null) },
  statValue: { color: '#17233B', fontSize: 16, fontWeight: '800' },
  statDanger: { color: '#D92D20' },
  statLabel: { color: '#7B8498', fontSize: 10, marginTop: 2 },
  metaLine: { color: '#7B8498', fontSize: 10.5, marginTop: 10, textAlign: 'center' },
  state: { minHeight: 120, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  stateText: { color: '#7B8498', fontSize: 12, textAlign: 'center' },
  retry: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#596AF0',
    ...(Platform.OS === 'ios' ? { minHeight: 44, justifyContent: 'center' } : null),
  },
  retryText: { color: '#344DB5', fontSize: 12, fontWeight: '700' },
});
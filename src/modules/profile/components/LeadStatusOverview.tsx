import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { getAssignedLeads, getLeadStatusCounts } from '../../../api/leadApi';
import {
  getFollowUps,
  isFollowUpDone,
  isOverdueFollowUp,
  OVERDUE_STATUSES,
} from '../../followup/services/followUpApi';
import type { FollowUp } from '../../followup/types/followUp.types';
import type { Lead, LeadStatusCount } from '../../leads/types/lead.types';
import { getStatusCountByName, getStatusCountsTotal } from '../../leads/utils/statusCounts';
import { useRole } from '../../../roles/useRole';

type TileKey = 'All' | 'New' | 'Hot Leads' | 'Warm Leads' | 'FollowUpDue' | 'Admitted Leads';

type PreviewRow = {
  id: string;
  name: string;
  subtitle: string;
};

const extractLeads = (response: any): Lead[] => {
  const raw = response?.data?.data ?? response?.data;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(response?.data?.items)) return response.data.items;
  return [];
};

const dateKey = (value?: string | null) => {
  if (!value) return '';
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
};

const formatCount = (value: number) => Number(value || 0).toLocaleString('en-IN');

type Props = {
  /** Changes when the screen is pulled to refresh or Sync Now runs. */
  refreshSignal?: number;
};

export default function LeadStatusOverview({ refreshSignal = 0 }: Props) {
  const navigation = useNavigation<any>();
  const role = useRole();
  const showOwner = role !== 'counselor';

  const [counts, setCounts] = useState<LeadStatusCount[]>([]);
  const [followUpDueCount, setFollowUpDueCount] = useState(0);
  const [dueFollowUpRows, setDueFollowUpRows] = useState<PreviewRow[]>([]);
  const [loadingCounts, setLoadingCounts] = useState(true);
  const [countsFailed, setCountsFailed] = useState(false);

  const [selected, setSelected] = useState<TileKey>('All');
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const selectedRef = useRef<TileKey>('All');
  const requestRef = useRef(0);
  const cacheRef = useRef<Record<string, PreviewRow[]>>({});

  const toLeadPreviewRow = useCallback(
    (lead: Lead): PreviewRow => {
      const name = lead.studentName || (lead as any).name || 'Unnamed lead';
      const course = lead.courseNames?.[0] || lead.programs?.[0] || lead.programName || '';
      const status = lead.status || '';
      const subStatus = lead.subStatus || '';
      const owner = showOwner ? lead.leadOwner : '';
      const subtitle = [course, subStatus || status, showOwner ? owner : status]
        .filter((val, idx, arr) => Boolean(val) && arr.indexOf(val) === idx)
        .join(' · ');
      return {
        id: String(lead.id),
        name,
        subtitle: subtitle || 'Lead',
      };
    },
    [showOwner],
  );

  const loadCounts = useCallback(
    async (force = false) => {
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

      const [countsRes, followUpsRes] = await Promise.allSettled([
        getLeadStatusCounts({}, force ? { forceRefresh: true } : undefined),
        getFollowUps(1, 100),
      ]);

      if (countsRes.status === 'fulfilled') {
        const raw = countsRes.value.data?.data ?? countsRes.value.data;
        setCounts(Array.isArray(raw) ? raw : []);
        setCountsFailed(false);
      } else {
        setCountsFailed(true);
      }

      if (followUpsRes.status === 'fulfilled') {
        const page = followUpsRes.value;
        const rows = page.data;
        const statusCounts = page.meta?.statusCounts;
        const overdueCount =
          Array.isArray(statusCounts) && statusCounts.length > 0
            ? statusCounts
                .filter(entry =>
                  OVERDUE_STATUSES.includes(String(entry.status ?? '').trim().toLowerCase()),
                )
                .reduce((sum, entry) => sum + (Number(entry.count) || 0), 0)
            : rows.filter(isOverdueFollowUp).length;

        const todayPending = rows.filter(
          item => dateKey(item.scheduledDate) === todayStr && !isFollowUpDone(item) && !isOverdueFollowUp(item),
        );
        const overdueRows = rows.filter(isOverdueFollowUp);
        const combined = [...overdueRows, ...todayPending];

        setFollowUpDueCount(overdueCount + todayPending.length);
        setDueFollowUpRows(
          combined.slice(0, 5).map((item: FollowUp) => {
            const name = item.lead?.studentName?.trim() || `Lead #${item.leadId}`;
            const course = item.lead?.preferredCourse || item.lead?.programs?.[0] || '';
            const status = isOverdueFollowUp(item) ? 'Overdue' : item.lead?.status || 'Due today';
            const owner = showOwner ? item.lead?.leadOwner : '';
            return {
              id: String(item.leadId),
              name,
              subtitle: [course, status, owner].filter(Boolean).join(' · '),
            };
          }),
        );
      }

      setLoadingCounts(false);
    },
    [showOwner],
  );

  const loadPreview = useCallback(
    async (tileKey: TileKey, force = false) => {
      if (tileKey === 'FollowUpDue') {
        setPreviewLoading(false);
        setPreviewFailed(false);
        return;
      }

      const requestId = ++requestRef.current;
      if (!force && cacheRef.current[tileKey]) {
        setPreviewRows(cacheRef.current[tileKey]);
        setPreviewLoading(false);
        setPreviewFailed(false);
        return;
      }
      setPreviewLoading(true);
      setPreviewFailed(false);
      setPreviewRows([]);
      try {
        const response = await getAssignedLeads({
          pageNumber: 1,
          pageSize: 5,
          status: tileKey === 'All' ? undefined : tileKey,
        });
        if (requestId !== requestRef.current) return;
        const rows = extractLeads(response).slice(0, 5).map(toLeadPreviewRow);
        cacheRef.current[tileKey] = rows;
        setPreviewRows(rows);
      } catch {
        if (requestId === requestRef.current) setPreviewFailed(true);
      } finally {
        if (requestId === requestRef.current) setPreviewLoading(false);
      }
    },
    [toLeadPreviewRow],
  );

  useFocusEffect(
    useCallback(() => {
      void loadCounts();
      cacheRef.current = {};
      void loadPreview(selectedRef.current, true);
    }, [loadCounts, loadPreview]),
  );

  useEffect(() => {
    if (refreshSignal === 0) return;
    void loadCounts(true);
    cacheRef.current = {};
    void loadPreview(selectedRef.current, true);
  }, [refreshSignal, loadCounts, loadPreview]);

  const total = getStatusCountsTotal(counts);
  const countFor = (status: string) => getStatusCountByName(counts, status);

  const tiles: Array<{ key: TileKey; label: string; count: number }> = [
    { key: 'All', label: 'Total leads', count: total },
    { key: 'New', label: 'New', count: countFor('New') },
    { key: 'Hot Leads', label: 'Hot', count: countFor('Hot Leads') },
    { key: 'Warm Leads', label: 'Warm', count: countFor('Warm Leads') },
    { key: 'FollowUpDue', label: 'Follow-up due', count: followUpDueCount },
    { key: 'Admitted Leads', label: 'Admitted', count: countFor('Admitted Leads') },
  ];

  const onSelect = (key: TileKey) => {
    selectedRef.current = key;
    setSelected(key);
    void loadPreview(key);
  };

  const activeRows = selected === 'FollowUpDue' ? dueFollowUpRows : previewRows;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.cardTitle}>Leads Details</Text>
      </View>

      {loadingCounts ? (
        <ActivityIndicator color="#2F4AA6" style={styles.spinner} />
      ) : countsFailed && counts.length === 0 ? (
        <View style={styles.errorWrap}>
          <Text style={styles.muted}>Could not load your lead counts.</Text>
          <TouchableOpacity
            style={styles.retry}
            activeOpacity={0.8}
            onPress={() => void loadCounts(true)}
          >
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {tiles.map(tile => {
              const active = tile.key === selected;
              return (
                <TouchableOpacity
                  key={tile.key}
                  style={[styles.tile, active && styles.tileActive]}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${tile.label}, ${tile.count}`}
                  onPress={() => onSelect(tile.key)}
                >
                  <Text style={styles.tileCount} numberOfLines={1}>
                    {formatCount(tile.count)}
                  </Text>
                  <Text style={styles.tileLabel} numberOfLines={1}>
                    {tile.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.previewWrap}>
            {previewLoading ? (
              <ActivityIndicator color="#2F4AA6" style={styles.spinner} />
            ) : previewFailed && selected !== 'FollowUpDue' ? (
              <View style={styles.errorWrap}>
                <Text style={styles.muted}>Could not load these leads.</Text>
                <TouchableOpacity
                  style={styles.retry}
                  activeOpacity={0.8}
                  onPress={() => void loadPreview(selected, true)}
                >
                  <Text style={styles.retryText}>Try again</Text>
                </TouchableOpacity>
              </View>
            ) : activeRows.length === 0 ? (
              <Text style={[styles.muted, styles.emptyPad]}>
                {selected === 'FollowUpDue'
                  ? 'No follow-ups due right now.'
                  : 'No leads in this status.'}
              </Text>
            ) : (
              activeRows.map((item, index) => (
                <TouchableOpacity
                  key={`${item.id}-${index}`}
                  style={[
                    styles.leadRow,
                    index === activeRows.length - 1 && styles.leadRowLast,
                  ]}
                  activeOpacity={0.75}
                  onPress={() => navigation.navigate('LeadDetails', { leadId: item.id })}
                >
                  <View style={styles.leadInfo}>
                    <Text style={styles.leadName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.leadMeta} numberOfLines={1}>
                      {item.subtitle}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={18} color="#9AA1B1" />
                </TouchableOpacity>
              ))
            )}
          </View>

          <TouchableOpacity
            style={styles.seeAllBtn}
            activeOpacity={0.75}
            accessibilityRole="button"
            onPress={() => {
              if (selected === 'FollowUpDue') {
                navigation.navigate('FollowUps', { tab: 'overdue' });
              } else {
                navigation.navigate(
                  'Leads',
                  selected !== 'All' ? { initialStatus: selected } : undefined,
                );
              }
            }}
          >
            <Text style={styles.seeAllText}>
              {selected === 'FollowUpDue'
                ? 'View all in Follow-ups'
                : total > 0
                  ? `View all ${formatCount(total)} in Leads`
                  : 'View all in Leads'}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3E6EE',
    marginBottom: 12,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E6EE',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1F2937',
  },
  spinner: {
    paddingVertical: 18,
  },
  errorWrap: {
    padding: 16,
  },
  muted: {
    fontSize: 12.5,
    color: '#6B7385',
  },
  emptyPad: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  grid: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E6EE',
  },
  tile: {
    width: '31.5%',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E3E6EE',
    backgroundColor: '#F7F8FB',
    padding: 10,
  },
  tileActive: {
    borderWidth: 2,
    borderColor: '#2F4AA6',
    backgroundColor: '#FFFFFF',
  },
  tileCount: {
    fontSize: 19,
    fontWeight: '800',
    color: '#1F2937',
  },
  tileLabel: {
    fontSize: 11.5,
    color: '#6B7385',
    marginTop: 2,
  },
  previewWrap: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2FD',
  },
  leadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2FD',
  },
  leadRowLast: {
    borderBottomWidth: 0,
  },
  leadInfo: {
    flex: 1,
    minWidth: 0,
  },
  leadName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1F2937',
  },
  leadMeta: {
    fontSize: 12,
    color: '#6B7385',
    marginTop: 2,
  },
  seeAllBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  seeAllText: {
    color: '#2F4AA6',
    fontSize: 13,
    fontWeight: '700',
  },
  retry: {
    backgroundColor: '#2F4AA6',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});

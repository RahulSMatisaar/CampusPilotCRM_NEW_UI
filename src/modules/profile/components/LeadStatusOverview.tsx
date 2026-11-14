import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { getAssignedLeads, getLeadStatusCounts } from '../../../api/leadApi';
import type { Lead, LeadStatusCount } from '../../leads/types/lead.types';

// Same statuses as the tabs on the Leads page (see LeadStatusTabs). Keep the two in sync.
const LEAD_STATUSES = ['Hot Leads', 'Warm Leads', 'Cold Leads', 'Closed Leads', 'Admitted Leads'];

const extractLeads = (response: any): Lead[] => {
  const raw = response?.data?.data ?? response?.data;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(response?.data?.items)) return response.data.items;
  return [];
};

const formatCount = (value: number) => Number(value || 0).toLocaleString('en-IN');

type Props = {
  /** Changes when the screen is pulled to refresh, to reload the counts. */
  refreshSignal?: number;
};

export default function LeadStatusOverview({ refreshSignal = 0 }: Props) {
  const navigation = useNavigation<any>();
  const [counts, setCounts] = useState<LeadStatusCount[]>([]);
  const [loadingCounts, setLoadingCounts] = useState(true);
  const [countsFailed, setCountsFailed] = useState(false);

  const [selected, setSelected] = useState<string | null>('All');
  const [previewLeads, setPreviewLeads] = useState<Lead[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const selectedRef = useRef<string | null>('All');
  const requestRef = useRef(0);
  const cacheRef = useRef<Record<string, Lead[]>>({});

  const loadCounts = useCallback(async (force = false) => {
    try {
      const response = await getLeadStatusCounts({}, force ? { forceRefresh: true } : undefined);
      const raw = response.data?.data ?? response.data;
      setCounts(Array.isArray(raw) ? raw : []);
      setCountsFailed(false);
    } catch {
      setCountsFailed(true);
    } finally {
      setLoadingCounts(false);
    }
  }, []);

  const loadPreview = useCallback(async (status: string, force = false) => {
    const requestId = ++requestRef.current;
    if (!force && cacheRef.current[status]) {
      setPreviewLeads(cacheRef.current[status]);
      setPreviewLoading(false);
      setPreviewFailed(false);
      return;
    }
    setPreviewLoading(true);
    setPreviewFailed(false);
    setPreviewLeads([]);
    try {
      const response = await getAssignedLeads({
        pageNumber: 1,
        pageSize: 5,
        status: status === 'All' ? undefined : status,
      });
      if (requestId !== requestRef.current) return;
      const items = extractLeads(response).slice(0, 5);
      cacheRef.current[status] = items;
      setPreviewLeads(items);
    } catch {
      if (requestId === requestRef.current) setPreviewFailed(true);
    } finally {
      if (requestId === requestRef.current) setPreviewLoading(false);
    }
  }, []);

  // Reload whenever the Profile tab comes into view.
  useFocusEffect(useCallback(() => {
    void loadCounts();
    cacheRef.current = {};
    void loadPreview(selectedRef.current ?? 'All', true);
  }, [loadCounts, loadPreview]));

  // Pull-to-refresh on the Profile screen.
  useEffect(() => {
    if (refreshSignal === 0) return;
    void loadCounts(true);
    cacheRef.current = {};
    void loadPreview(selectedRef.current ?? 'All', true);
  }, [refreshSignal, loadCounts, loadPreview]);

  // The server already sends the total in an "All" row; adding every row would count each lead twice.
  const allRow = counts.find(item => String(item?.status ?? '').trim().toLowerCase() === 'all');
  const total = allRow
    ? Number(allRow.count) || 0
    : counts.reduce((sum, item) => sum + (Number(item?.count) || 0), 0);
  const countFor = (status: string) => Number(counts.find(item => item.status === status)?.count ?? 0);

  const tiles = [
    { status: 'All', label: 'All Leads', count: total },
    ...LEAD_STATUSES.map(status => ({ status, label: status, count: countFor(status) })),
  ];

  const onSelect = (status: string) => {
    selectedRef.current = status;
    setSelected(status);
    void loadPreview(status);
  };

  const selectedTile = tiles.find(tile => tile.status === selected) ?? tiles[0];

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>My leads</Text>

      {loadingCounts ? (
        <ActivityIndicator color="#596AF0" style={styles.spinner} />
      ) : countsFailed && counts.length === 0 ? (
        <View>
          <Text style={styles.muted}>Could not load your lead counts.</Text>
          <TouchableOpacity style={styles.retry} activeOpacity={0.8} onPress={() => void loadCounts(true)}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {tiles.map(tile => {
              const active = tile.status === selected;
              return (
                <TouchableOpacity
                  key={tile.status}
                  style={[styles.tile, active && styles.tileActive]}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${tile.label}, ${tile.count}`}
                  onPress={() => onSelect(tile.status)}
                >
                  <Text style={styles.tileLabel} numberOfLines={1}>{tile.label}</Text>
                  <Text style={[styles.tileCount, active && styles.tileCountActive]}>{formatCount(tile.count)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedTile ? (
            <View style={styles.preview}>
              {previewLoading ? (
                <ActivityIndicator color="#596AF0" style={styles.spinner} />
              ) : previewFailed ? (
                <View>
                  <Text style={styles.muted}>Could not load these leads.</Text>
                  <TouchableOpacity style={styles.retry} activeOpacity={0.8} onPress={() => void loadPreview(selected ?? 'All', true)}>
                    <Text style={styles.retryText}>Try again</Text>
                  </TouchableOpacity>
                </View>
              ) : previewLeads.length === 0 ? (
                <Text style={styles.muted}>No leads in this status.</Text>
              ) : (
                previewLeads.map(lead => {
                  const name = lead.studentName || (lead as any).name || 'Unnamed lead';
                  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0].toUpperCase()).join('') || '?';
                  const meta = [lead.subStatus, lead.programs?.[0]].filter(Boolean).join(' · ');
                  return (
                    <TouchableOpacity
                      key={String(lead.id)}
                      style={styles.leadRow}
                      activeOpacity={0.7}
                      onPress={() => navigation.navigate('LeadDetails', { leadId: lead.id })}
                    >
                      <View style={styles.leadAvatar}><Text style={styles.leadAvatarText}>{initials}</Text></View>
                      <View style={styles.leadInfo}>
                        <Text style={styles.leadName} numberOfLines={1}>{name}</Text>
                        {!!meta && <Text style={styles.leadMeta} numberOfLines={1}>{meta}</Text>}
                      </View>
                      {!!lead.status && <View style={styles.leadStatusBadge}><Text style={styles.leadStatusText} numberOfLines={1}>{lead.status}</Text></View>}
                      <MaterialIcons name="chevron-right" size={18} color="#A0A9BA" />
                    </TouchableOpacity>
                  );
                })
              )}

              <TouchableOpacity
                style={styles.seeAll}
                activeOpacity={0.8}
                accessibilityRole="button"
                onPress={() => navigation.navigate('Leads', selected && selected !== 'All' ? { initialStatus: selected } : undefined)}
              >
                <Text style={styles.seeAllText}>View all leads</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.hint}>Your five most recent leads are shown below.</Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 16, marginBottom: 15, borderWidth: 1, borderColor: '#DCE3F2', shadowColor: '#24366B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.055, shadowRadius: 9, elevation: 2 },
  cardTitle: { fontSize: 11, fontWeight: '900', color: '#3447C5', marginBottom: 13, letterSpacing: 1.05, textTransform: 'uppercase' },
  spinner: { paddingVertical: 16 },
  muted: { fontSize: 12, color: '#8791A5', paddingVertical: 9 },
  hint: { fontSize: 11, color: '#8791A5', marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48.5%', backgroundColor: '#F4F6FC', borderRadius: 13, paddingVertical: 13, paddingHorizontal: 13, marginBottom: 9, borderWidth: 1, borderColor: '#E0E6F3' },
  tileActive: { backgroundColor: '#E9EDFF', borderColor: '#596AF0', borderWidth: 1.5 },
  tileLabel: { fontSize: 10, color: '#66738D', fontWeight: '700', letterSpacing: 0.25 },
  tileCount: { fontSize: 22, fontWeight: '900', color: '#24324D', marginTop: 5 },
  tileCountActive: { color: '#4054D6' },
  preview: { marginTop: 9, borderTopWidth: 1.5, borderTopColor: '#E5EAF6', paddingTop: 13 },
  leadRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#EDF0F7', gap: 10 },
  leadAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' },
  leadAvatarText: { color: '#596AF0', fontSize: 11, fontWeight: '800' },
  leadInfo: { flex: 1, minWidth: 0 },
  leadName: { fontSize: 13, fontWeight: '800', color: '#26334D' },
  leadMeta: { fontSize: 10, color: '#8490A6', marginTop: 4 },
  leadStatusBadge: { maxWidth: 86, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 9, backgroundColor: '#EEF2FF' },
  leadStatusText: { fontSize: 9, fontWeight: '700', color: '#4B5FD1' },
  seeAll: { backgroundColor: '#596AF0', borderRadius: 11, paddingVertical: 13, alignItems: 'center', marginTop: 13, shadowColor: '#596AF0', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 5, elevation: 2 },
  seeAllText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12, letterSpacing: 0.45 },
  retry: { backgroundColor: '#596AF0', borderRadius: 10, paddingVertical: 11, alignItems: 'center', marginTop: 5 },
  retryText: { color: '#FFFFFF', fontWeight: '800' },
});

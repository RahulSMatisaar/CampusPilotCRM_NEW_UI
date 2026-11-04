import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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

  const [selected, setSelected] = useState<string | null>(null);
  const [previewLeads, setPreviewLeads] = useState<Lead[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const selectedRef = useRef<string | null>(null);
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
    if (selectedRef.current) void loadPreview(selectedRef.current, true);
  }, [loadCounts, loadPreview]));

  // Pull-to-refresh on the Profile screen.
  useEffect(() => {
    if (refreshSignal === 0) return;
    void loadCounts(true);
    cacheRef.current = {};
    if (selectedRef.current) void loadPreview(selectedRef.current, true);
  }, [refreshSignal, loadCounts, loadPreview]);

  const total = counts.reduce((sum, item) => sum + (Number(item?.count) || 0), 0);
  const countFor = (status: string) => Number(counts.find(item => item.status === status)?.count ?? 0);

  const tiles = [
    { status: 'All', label: 'All Leads', count: total },
    ...LEAD_STATUSES.map(status => ({ status, label: status, count: countFor(status) })),
  ];

  const onSelect = (status: string) => {
    if (selectedRef.current === status) {
      selectedRef.current = null;
      requestRef.current += 1;
      setSelected(null);
      return;
    }
    selectedRef.current = status;
    setSelected(status);
    void loadPreview(status);
  };

  const selectedTile = tiles.find(tile => tile.status === selected);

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

          {selected && selectedTile ? (
            <View style={styles.preview}>
              <Text style={styles.previewTitle}>{`${selectedTile.label} · ${formatCount(selectedTile.count)}`}</Text>

              {previewLoading ? (
                <ActivityIndicator color="#596AF0" style={styles.spinner} />
              ) : previewFailed ? (
                <View>
                  <Text style={styles.muted}>Could not load these leads.</Text>
                  <TouchableOpacity style={styles.retry} activeOpacity={0.8} onPress={() => void loadPreview(selected, true)}>
                    <Text style={styles.retryText}>Try again</Text>
                  </TouchableOpacity>
                </View>
              ) : previewLeads.length === 0 ? (
                <Text style={styles.muted}>No leads in this status.</Text>
              ) : (
                previewLeads.map(lead => {
                  const name = lead.studentName || (lead as any).name || 'Unnamed lead';
                  const meta = [lead.subStatus, lead.programs?.[0]].filter(Boolean).join(' · ');
                  return (
                    <TouchableOpacity
                      key={String(lead.id)}
                      style={styles.leadRow}
                      activeOpacity={0.7}
                      onPress={() => navigation.navigate('LeadDetails', { leadId: lead.id })}
                    >
                      <Text style={styles.leadName} numberOfLines={1}>{name}</Text>
                      {!!meta && <Text style={styles.leadMeta} numberOfLines={1}>{meta}</Text>}
                    </TouchableOpacity>
                  );
                })
              )}

              <TouchableOpacity
                style={styles.seeAll}
                activeOpacity={0.8}
                accessibilityRole="button"
                onPress={() => navigation.navigate('Leads', { initialStatus: selected })}
              >
                <Text style={styles.seeAllText}>See all</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.hint}>Tap a status to preview your leads.</Text>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#EEF0F3' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginBottom: 12 },
  spinner: { paddingVertical: 16 },
  muted: { fontSize: 13, color: '#555', paddingVertical: 8 },
  hint: { fontSize: 12, color: '#7B8498', marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48.5%', backgroundColor: '#F5F6FA', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 8, borderWidth: 1, borderColor: '#F5F6FA' },
  tileActive: { backgroundColor: '#F0F3FF', borderColor: '#596AF0' },
  tileLabel: { fontSize: 11, color: '#7B8498' },
  tileCount: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginTop: 2 },
  tileCountActive: { color: '#344DB5' },
  preview: { marginTop: 8, borderTopWidth: 1, borderTopColor: '#EEF0F3', paddingTop: 12 },
  previewTitle: { fontSize: 13, fontWeight: '700', color: '#1F2937', marginBottom: 4 },
  leadRow: { paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F3F4F6' },
  leadName: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  leadMeta: { fontSize: 11, color: '#7B8498', marginTop: 2 },
  seeAll: { backgroundColor: '#596AF0', borderRadius: 8, paddingVertical: 11, alignItems: 'center', marginTop: 12 },
  seeAllText: { color: '#fff', fontWeight: '600' },
  retry: { backgroundColor: '#596AF0', borderRadius: 8, paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  retryText: { color: '#fff', fontWeight: '600' },
});

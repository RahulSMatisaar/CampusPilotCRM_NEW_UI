import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import axios from 'axios';

import {
  View,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  Text,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import WhatsAppHeader from '../components/WhatsAppHeader';
import ConversationCard from '../components/ConversationCard';
import LeadSearchBar from '../../leads/components/LeadSearchBar';
import { WhatsAppListSkeleton } from '../../../components/skeleton';

import {
  getAssignedLeads,
  searchLeads,
} from '../../../api/leadApi';
import { CacheManager, CACHE_KEYS, CACHE_TTL } from '../../../services/cache';
import { showToast } from '../../../components/Toast';

import {
  useWhatsAppDispatchMode,
  getWhatsAppModeToast,
  WhatsAppDispatchMode,
} from '../utils/whatsappDispatchPreference';

import {
  Lead,
} from '../../leads/types/lead.types';

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;

export default function WhatsAppScreen({
  navigation,
}: any) {
  const [leads, setLeads] =
    useState<Lead[]>([]);

  const [loading, setLoading] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [search, setSearch] =
    useState('');

  // Search is applied only when the user submits it.
  const [appliedSearch, setAppliedSearch] =
    useState('');

  // Allows submitting the same search again to trigger a fresh request.
  const [searchTrigger, setSearchTrigger] =
    useState(0);

  const [page, setPage] =
    useState(1);

  const [pageSize] =
    useState(50);

  const insets = useSafeAreaInsets();

  const listRef =
    useRef<FlatList<Lead>>(null);
  const searchRequestIdRef = useRef(0);
  const searchAbortControllerRef = useRef<AbortController | null>(null);
  const baselineLeadsRef = useRef<Lead[]>([]);

  const [dispatchMode, setDispatchMode] = useWhatsAppDispatchMode();

  const handleToggleDispatchMode = (mode: WhatsAppDispatchMode) => {
    setDispatchMode(mode);
    showToast(getWhatsAppModeToast(mode));
  };

  useEffect(() => {
    return () => {
      if (searchAbortControllerRef.current) {
        searchAbortControllerRef.current.abort();
      }
    };
  }, []);

  const loadLeads = useCallback(async () => {
    const requestId = ++searchRequestIdRef.current;

    if (searchAbortControllerRef.current) {
      searchAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortControllerRef.current = controller;

    const hasSearch = appliedSearch.trim().length > 0;
    const cacheKey = CACHE_KEYS.leadsList(
      page,
      'whatsapp',
      hasSearch ? appliedSearch.trim() : '',
    );

    // 1. Instant hit: Show cached leads immediately if available
    const cached = CacheManager.get<Lead[]>(cacheKey);
    if (cached.data && Array.isArray(cached.data) && cached.data.length > 0) {
      setLeads(cached.data);
      setLoading(false);
    } else if (hasSearch && baselineLeadsRef.current.length > 0) {
      // 0ms instant local filter
      const q = appliedSearch.trim().toLowerCase();
      const numOnly = q.replace(/\D/g, '');
      const localMatches = baselineLeadsRef.current.filter((item: any) => {
        const name = (item.studentName || item.name || '').toLowerCase();
        const email = (item.studentEmail || item.email || '').toLowerCase();
        const mobile = (item.studentMobile || item.parentMobile || item.mobile || '').replace(/\D/g, '');
        return (
          name.includes(q) ||
          email.includes(q) ||
          (numOnly.length >= 3 && mobile.includes(numOnly))
        );
      });
      if (localMatches.length > 0) {
        setLeads(localMatches);
      }
      setLoading(true);
    } else {
      setLoading(true);
    }

    try {
      let response;
      if (hasSearch) {
        response = await searchLeads({
          search: appliedSearch.trim(),
          pageNumber: page,
          pageSize: 25,
          signal: controller.signal,
        });
      } else {
        response = await getAssignedLeads({
          pageNumber: page,
          pageSize,
          signal: controller.signal,
        });
      }

      if (requestId !== searchRequestIdRef.current) return;

      const rawData = response.data?.data ?? response.data;
      const leadData: Lead[] = Array.isArray(rawData)
        ? rawData
        : Array.isArray(rawData?.data)
          ? rawData.data
          : Array.isArray(rawData?.items)
            ? rawData.items
            : Array.isArray(response.data?.items)
              ? response.data.items
              : [];

      setLeads(leadData);

      if (!hasSearch && page === 1 && leadData.length > 0) {
        baselineLeadsRef.current = leadData;
      }

      CacheManager.set(cacheKey, leadData, CACHE_TTL.LEADS_LIST);
    } catch (error: any) {
      if (axios.isCancel(error) || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
        return;
      }

      console.log(
        'WhatsApp tab load error:',
        error?.response?.data || error.message,
      );
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, [appliedSearch, page, pageSize]);

  useFocusEffect(
    useCallback(() => {
      void loadLeads();
    }, [loadLeads, searchTrigger]),
  );

  const handleSearch = (term?: string) => {
    const textToSearch = typeof term === 'string' ? term.trim() : search.trim();
    setAppliedSearch(textToSearch);
    setSearchTrigger(current => current + 1);

    if (page !== 1) {
      setPage(1);
    }

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  const handleClearSearch = () => {
    setSearch('');
    setAppliedSearch('');
    setSearchTrigger(current => current + 1);

    if (page !== 1) {
      setPage(1);
    }

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  const handleChangeSearch = (text: string) => {
    setSearch(text);
  };

  const handlePullToRefresh = async () => {
    setRefreshing(true);
    try {
      await loadLeads();
    } finally {
      setRefreshing(false);
    }
  };

  const openSendScreen = (lead: Lead) => {
    navigation.navigate('WhatsAppSend', {
      leadId: lead.id,
    });
  };

  return (
    <SafeAreaView
      style={{ flex: 1 }}
      edges={[]}
    >
      <View style={styles.container}>

        <WhatsAppHeader
          navigation={navigation}
          dispatchMode={dispatchMode}
          onToggleDispatchMode={handleToggleDispatchMode}
        />

        <View style={styles.searchWrapper}>
          <LeadSearchBar
            value={search}
            onChangeText={handleChangeSearch}
            onSearch={handleSearch}
            onClear={handleClearSearch}
            loading={loading && search.trim().length > 0}
          />
        </View>

        {loading && leads.length === 0 ? (
          <WhatsAppListSkeleton count={7} />
        ) : (
          <FlatList
            ref={listRef}
            data={leads}
            {...(isIos
              ? {
                  refreshControl: (
                    <RefreshControl
                      refreshing={refreshing}
                      onRefresh={handlePullToRefresh}
                      tintColor="#128C7E"
                    />
                  ),
                }
              : {
                  refreshing,
                  onRefresh: handlePullToRefresh,
                })}
            contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
            keyboardDismissMode={isIos ? 'on-drag' : undefined}
            keyboardShouldPersistTaps={isIos ? 'handled' : undefined}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ConversationCard
                lead={item}
                onPress={() => openSendScreen(item)}
                onEdit={() => navigation.navigate('EditLead', { leadId: item.id })}
              />
            )}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
                styles.listContent,
                { paddingBottom: isIos ? Math.max(insets.bottom, 16) + 28 : 40 + insets.bottom },
              ]}
            ListEmptyComponent={
              <View style={styles.center}>
                <Text style={styles.emptyText} maxFontSizeMultiplier={iosMaxFont}>
                  No leads found.
                </Text>
              </View>
            }
          />
        )}

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },

  searchWrapper: {
    paddingTop: 6,
  },

  listContent: {
    paddingTop: 4,
    paddingBottom: 40,
  },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },

  loadingText: {
    marginTop: 8,
    fontSize: 11,
    color: '#6B7280',
  },

  emptyText: {
    fontSize: 12,
    color: '#6B7280',
  },
});
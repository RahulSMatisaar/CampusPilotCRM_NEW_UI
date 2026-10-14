import React, {
  useCallback,
  useRef,
  useState,
} from 'react';

import {
  View,
  FlatList,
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

import {
  getAssignedLeads,
  searchLeads,
} from '../../../api/leadApi';
import { CacheManager, CACHE_KEYS, CACHE_TTL } from '../../../services/cache';

import {
  Lead,
} from '../../leads/types/lead.types';

export default function WhatsAppScreen({
  navigation,
}: any) {
  const [leads, setLeads] =
    useState<Lead[]>([]);

  const [loading, setLoading] =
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


  const loadLeads = useCallback(async () => {
    const requestId = ++searchRequestIdRef.current;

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
    } else {
      setLoading(true);
    }

    try {
      let response;
      if (hasSearch) {
        response = await searchLeads({
          search: appliedSearch.trim(),
          pageNumber: page,
          pageSize,
        });
      } else {
        response = await getAssignedLeads({
          pageNumber: page,
          pageSize,
        });
      }

      // Ignore outdated responses from earlier requests.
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

      // Cache fresh data for 3 minutes (SWR)
      CacheManager.set(cacheKey, leadData, CACHE_TTL.LEADS_LIST);
    } catch (error: any) {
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
    if (text.trim() === '' && appliedSearch !== '') {
      handleClearSearch();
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

        <WhatsAppHeader navigation={navigation} />

        <View style={styles.searchWrapper}>
          <LeadSearchBar
            value={search}
            onChangeText={handleChangeSearch}
            onSearch={handleSearch}
            onClear={handleClearSearch}
          />
        </View>

        {loading && leads.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator
              size="large"
              color="#596AF0"
            />

            <Text style={styles.loadingText}>
              Loading leads...
            </Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={leads}
            refreshing={loading}
            onRefresh={loadLeads}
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
                { paddingBottom: 40 + insets.bottom },
              ]}
            ListEmptyComponent={
              <View style={styles.center}>
                <Text style={styles.emptyText}>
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

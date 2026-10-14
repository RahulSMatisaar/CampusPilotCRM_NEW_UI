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
} from '../../../api/leadApi';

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

  const loadLeads = useCallback(async () => {
    try {
      setLoading(true);

      const hasSearch = appliedSearch.trim().length > 0;

      const params = {
        pageNumber: page,
        pageSize,
        search: hasSearch ? appliedSearch.trim() : undefined,
      };

      const response =
        await getAssignedLeads(params);

      const leadData =
        response.data?.data?.data ?? [];

      setLeads(leadData);
    } catch (error: any) {
      console.log(
        'WhatsApp tab load error:',
        error?.response?.data || error.message,
      );
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, page, pageSize]);

  useFocusEffect(
    useCallback(() => {
      void loadLeads();
    }, [loadLeads, searchTrigger]),
  );

  const handleSearch = () => {
    setAppliedSearch(search.trim());
    setSearchTrigger(current => current + 1);

    if (page !== 1) {
      setPage(1);
    }

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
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
            onChangeText={setSearch}
            onSearch={handleSearch}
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

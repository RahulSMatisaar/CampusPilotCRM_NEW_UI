import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  View,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import {
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
  getAssignedLeads,
  getAssignedLeadsCount,
  getLeadStatusCounts,
} from '../../../api/leadApi';

import {
  Lead,
  LeadStatusCount,
} from '../types/lead.types';

import LeadListHeader from '../components/LeadListHeader';
import LeadStatusTabs from '../components/LeadStatusTabs';
import LeadCard from '../components/LeadCard';
import LeadSearchBar from '../components/LeadSearchBar';
import LeadPagination from '../components/LeadPagination';

export default function LeadsScreen({
  navigation,
  route,
}: any) {
  const insets = useSafeAreaInsets();

  const [selectedStatus, setSelectedStatus] =
    useState('All');

  const [leads, setLeads] =
    useState<Lead[]>([]);

  const [loading, setLoading] =
    useState(false);

  const [allStatusCounts, setAllStatusCounts] =
    useState<LeadStatusCount[]>([]);

  const [page, setPage] =
    useState(1);

  const [search, setSearch] =
    useState('');

  const [appliedFilters, setAppliedFilters] =
    useState<any>(null);

  const [pageSize] =
    useState(50);

  const [allTotalRecords, setAllTotalRecords] =
    useState(0);

  const [totalPages, setTotalPages] =
    useState(1);

  const [hasPreviousPage, setHasPreviousPage] =
    useState(false);

  const [hasNextPage, setHasNextPage] =
    useState(false);

  const listRef =
    useRef<FlatList<Lead>>(null);

  /*
   * Pick up filters that the LeadFilterScreen
   * sends back when the user taps Apply.
   */
  useEffect(() => {
    const incoming = route?.params?.filters;

    if (!incoming) return;

    console.log('Received filters:', incoming);

    setAppliedFilters(incoming);
    setPage(1);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  }, [route?.params?.filters]);

  useEffect(() => {
    loadLeads();
  }, [page, selectedStatus, appliedFilters]);

  const loadLeads = async () => {
    try {
      setLoading(true);

      const params: any = {
        pageNumber: page,
        pageSize,
        search: search.trim() || undefined,
        status:
          selectedStatus === 'All'
            ? undefined
            : selectedStatus,
      };

      if (appliedFilters) {
        Object.assign(params, appliedFilters);
      }

      const response = await getAssignedLeads(params);

      const leadData = response.data?.data?.data ?? [];

      setLeads(leadData);

      const countResponse = await getAssignedLeadsCount({
        search: search.trim() || undefined,
        status:
          selectedStatus === 'All'
            ? undefined
            : selectedStatus,
      });

      const countData = countResponse.data?.data;

      const currentTotalRecords = Number(
        countData?.totalRecords ?? 0,
      );

      const currentTotalPages = Math.max(
        1,
        Math.ceil(currentTotalRecords / pageSize),
      );

      setTotalPages(currentTotalPages);
      setHasPreviousPage(page > 1);
      setHasNextPage(page < currentTotalPages);

      if (selectedStatus === 'All') {
        setAllTotalRecords(currentTotalRecords);
      }
    } catch (error: any) {
      console.log('MESSAGE:', error.message);
      console.log('STATUS:', error.response?.status);
      console.log('DATA:', error.response?.data);
      console.log('CODE:', error.code);
    } finally {
      setLoading(false);
    }
  };

  const loadStatusCounts = async () => {
    try {
      const response = await getLeadStatusCounts();
      const counts = response.data?.data ?? [];
      setAllStatusCounts(counts);
    } catch (error: any) {
      console.log('Status Count Error:', error.message);
    }
  };

  useEffect(() => {
    loadStatusCounts();
  }, []);

  const handleStatusSelect = (status: string) => {
    if (status === selectedStatus) return;

    setPage(1);
    setSelectedStatus(status);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  const handleSearch = () => {
    if (page !== 1) {
      setPage(1);
      listRef.current?.scrollToOffset({
        offset: 0,
        animated: false,
      });
    } else {
      loadLeads();
    }
  };

  const handlePreviousPage = () => {
    if (!hasPreviousPage) return;

    setPage(currentPage =>
      Math.max(1, currentPage - 1),
    );

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  const handleNextPage = () => {
    if (!hasNextPage) return;

    setPage(currentPage => currentPage + 1);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  const handleOpenFilters = () => {
    navigation.navigate('LeadFilterScreen');
  };

  const handleClearFilters = () => {
    setAppliedFilters(null);

    navigation.setParams({ filters: undefined });

    setPage(1);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  const hasActiveFilters = Boolean(appliedFilters);

  const isFilteredEmpty =
    !loading &&
    leads.length === 0 &&
    (hasActiveFilters || search.trim().length > 0);

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <LeadListHeader
        navigation={navigation}
        totalRecords={allTotalRecords}
      />

      <View style={styles.headerDivider} />

      {/* SEARCH + FILTER + STATUS */}
      <View style={styles.controlsSection}>
        <View style={styles.searchRow}>
          <View style={styles.searchContainer}>
            <LeadSearchBar
              value={search}
              onChangeText={setSearch}
              onSearch={handleSearch}
            />
          </View>

          {/* FILTER BUTTON */}
          <TouchableOpacity
            style={[
              styles.filterButton,
              hasActiveFilters &&
                styles.filterButtonActive,
            ]}
            activeOpacity={0.8}
            onPress={handleOpenFilters}
          >
            <MaterialIcons
              name="filter-list"
              size={22}
              color="#596AF0"
            />

            {hasActiveFilters && (
              <View style={styles.filterDot} />
            )}
          </TouchableOpacity>
        </View>

        {/* ACTIVE FILTER CHIP */}
        {hasActiveFilters && (
          <View style={styles.activeFilterRow}>
            <TouchableOpacity
              style={styles.activeFilterChip}
              onPress={handleClearFilters}
              activeOpacity={0.75}
            >
              <MaterialIcons
                name="filter-alt"
                size={14}
                color="#596AF0"
              />

              <Text style={styles.activeFilterText}>
                Filters applied
              </Text>

              <MaterialIcons
                name="close"
                size={14}
                color="#596AF0"
              />
            </TouchableOpacity>
          </View>
        )}

        <LeadStatusTabs
          statusCounts={allStatusCounts}
          totalRecords={allTotalRecords}
          selected={selectedStatus}
          onSelect={handleStatusSelect}
        />
      </View>

      {/* LEADS */}
      <FlatList
        ref={listRef}
        data={leads}
        refreshing={loading}
        onRefresh={loadLeads}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <LeadCard
            lead={item}
            onPress={() =>
              navigation.navigate('LeadDetails', {
                leadId: item.id,
              })
            }
          />
        )}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingBottom: 100 + insets.bottom,
            flexGrow: leads.length === 0 ? 1 : 0,
          },
        ]}
        ListEmptyComponent={
          isFilteredEmpty ? (
            <View style={styles.emptyStateWrap}>
              <View style={styles.emptyStateCard}>
                <View style={styles.emptyIconWrap}>
                  <MaterialIcons
                    name="search-off"
                    size={30}
                    color="#596AF0"
                  />
                </View>

                <Text style={styles.emptyTitle}>
                  No leads found
                </Text>

                <Text style={styles.emptyText}>
                  No leads match the current filters. Try
                  changing or clearing your filters.
                </Text>

                <TouchableOpacity
                  style={styles.emptyButton}
                  onPress={handleClearFilters}
                  activeOpacity={0.85}
                >
                  <MaterialIcons
                    name="refresh"
                    size={16}
                    color="#FFFFFF"
                  />

                  <Text style={styles.emptyButtonText}>
                    Clear filters
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null
        }
        ListFooterComponent={
          leads.length > 0 ? (
            <LeadPagination
              page={page}
              totalPages={totalPages}
              hasPreviousPage={hasPreviousPage}
              hasNextPage={hasNextPage}
              onPrevious={handlePreviousPage}
              onNext={handleNextPage}
            />
          ) : null
        }
      />

      {/* ADD LEAD FAB */}
      <TouchableOpacity
        style={[
          styles.fab,
          {
            bottom: 82 + insets.bottom,
          },
        ]}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('AddLead')}
      >
        <MaterialIcons
          name="person-add"
          size={22}
          color="#FFFFFF"
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F5FA',
  },

  headerDivider: {
    height: 1,
    backgroundColor: '#E9EAF0',
  },

  controlsSection: {
    paddingTop: 4,
    backgroundColor: '#F4F5FA',
  },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },

  searchContainer: {
    flex: 1,
  },

  filterButton: {
    width: 46,
    height: 46,
    marginLeft: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E1E3EA',
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },

  filterButtonActive: {
    borderColor: '#596AF0',
    backgroundColor: '#EEF0FF',
  },

  filterDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#596AF0',
  },

  activeFilterRow: {
    paddingHorizontal: 8,
    paddingTop: 8,
  },

  activeFilterChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EEF0FF',
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#DCE0FF',
  },

  activeFilterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#596AF0',
  },

  listContent: {
    paddingTop: 2,
  },

  /* EMPTY STATE */

  emptyStateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 40,
  },

  emptyStateCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },

  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#252A3A',
  },

  emptyText: {
    marginTop: 7,
    fontSize: 12,
    lineHeight: 18,
    color: '#858A98',
    textAlign: 'center',
  },

  emptyButton: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#596AF0',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },

  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  fab: {
    position: 'absolute',
    right: 18,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
  },
});
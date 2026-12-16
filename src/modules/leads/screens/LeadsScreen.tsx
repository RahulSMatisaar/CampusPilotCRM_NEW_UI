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
  StyleSheet,
  Text,
  TouchableOpacity,
  Platform,
  RefreshControl,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useFocusEffect } from '@react-navigation/native';

import {
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import {
  getAssignedLeads,
  getAssignedLeadsCount,
  getFilteredLeads,
  getFilteredLeadsCount,
  getLeadStatusCounts,
  searchLeads,
} from '../../../api/leadApi';
import { CacheManager, CACHE_KEYS, CACHE_TTL } from '../../../services/cache';

import {
  Lead,
  LeadStatusCount,
} from '../types/lead.types';

import { getStatusCountByName, getStatusCountsTotal } from '../utils/statusCounts';
import { showToast } from '../../../components/Toast';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import LeadListHeader from '../components/LeadListHeader';
import LeadStatusTabs from '../components/LeadStatusTabs';
import { useRole } from '../../../roles/useRole';
import LeadCard from '../components/LeadCard';
import AddLeadFabMenu from '../../dashboard/components/AddLeadFabMenu';
import LeadSearchBar from '../components/LeadSearchBar';
import LeadPagination from '../components/LeadPagination';
import { LeadListSkeleton } from '../../../components/skeleton';

const extractCount = (res: any): number => {
  if (res === null || res === undefined) return 0;
  if (typeof res === 'number') return res;
  if (typeof res === 'string' && !isNaN(Number(res)) && res.trim() !== '') {
    return Number(res);
  }
  const inner = res.data ?? res;
  if (typeof inner === 'number') return inner;
  if (typeof inner === 'string' && !isNaN(Number(inner)) && inner.trim() !== '') {
    return Number(inner);
  }
  const val =
    inner?.totalRecords ??
    inner?.totalCount ??
    inner?.count ??
    inner?.total ??
    res?.totalRecords ??
    res?.totalCount ??
    res?.count ??
    res?.total ??
    inner?.data?.totalRecords ??
    inner?.data?.count;
  return Number(val) || 0;
};

export default function LeadsScreen({
  navigation,
  route,
}: any) {
  const insets = useSafeAreaInsets();
  const isAdmin = useRole() === 'admin';
  const [assignmentFilter, setAssignmentFilter] = useState<'All' | 'Assigned' | 'Unassigned'>('All');

  const [selectedStatus, setSelectedStatus] =
    useState('All');

  const [leads, setLeads] =
    useState<Lead[]>([]);

  const [loading, setLoading] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [allStatusCounts, setAllStatusCounts] =
    useState<LeadStatusCount[]>([]);

  const [page, setPage] =
    useState(1);

  const [search, setSearch] =
    useState('');

  // Search is applied only when the user submits it.
  const [appliedSearch, setAppliedSearch] =
    useState('');

  // Allows submitting the same search again to trigger a fresh request.
  const [searchTrigger, setSearchTrigger] =
    useState(0);

  const [appliedFilters, setAppliedFilters] =
    useState<any>(null);

  const [pageSize] =
    useState(50);

  const [allTotalRecords, setAllTotalRecords] = useState<number>(() => {
    const cached = CacheManager.get<{ totalRecords: number }>(
      CACHE_KEYS.leadsList(1, 'All', ''),
    );
    const count = cached.data?.totalRecords ?? 0;
    if (count === 1427 || count === 357614) {
      CacheManager.invalidateLeads();
      return 0;
    }
    return count > 50 ? count : 0;
  });

  const [totalPages, setTotalPages] =
    useState(1);

  const [hasPreviousPage, setHasPreviousPage] =
    useState(false);

  const [hasNextPage, setHasNextPage] =
    useState(false);

  const listRef =
    useRef<FlatList<Lead>>(null);
  const searchRequestIdRef = useRef(0);
  const statusCountsRef = useRef<LeadStatusCount[]>([]);
  const searchAbortControllerRef = useRef<AbortController | null>(null);
  const baselineLeadsRef = useRef<Lead[]>([]);

  useEffect(() => {
    return () => {
      if (searchAbortControllerRef.current) {
        searchAbortControllerRef.current.abort();
      }
    };
  }, []);

  /*
   * Pick up filters that the LeadFilterScreen
   * sends back when the user taps Apply.
   */
  useEffect(() => {
    const incoming = route?.params?.filters;

    if (incoming === undefined) return;

    console.log('Received filters:', incoming);

    setAppliedFilters(incoming);
    setPage(1);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  }, [route?.params?.filters]);

  const loadLeads = useCallback(async () => {
    const requestId = ++searchRequestIdRef.current;

    // Abort previous in-flight request if user is still typing or searching
    if (searchAbortControllerRef.current) {
      searchAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortControllerRef.current = controller;

    const hasSearch = appliedSearch.trim().length > 0;

    const hasCustomFilters = Boolean(
      appliedFilters &&
        Object.keys(appliedFilters).filter(
          k => k !== 'PageNumber' && k !== 'PageSize',
        ).length > 0,
    );
    const hasFilters = hasCustomFilters || isAdmin;
    const requestFilters = {
      ...(appliedFilters ?? {}),
      ...(isAdmin
        ? {
            IsAdmin: true,
            AssignmentStatus:
              assignmentFilter === 'All' ? undefined : assignmentFilter,
          }
        : {}),
    };

    const cacheKey = CACHE_KEYS.leadsList(
      page,
      isAdmin ? `${selectedStatus}:${assignmentFilter}` : selectedStatus,
      hasSearch ? appliedSearch.trim() : '',
      hasFilters ? appliedFilters : undefined,
    );

    // 1. Instant hit: Show cached leads and pagination immediately if available
    const cached = CacheManager.get<{
      leads: Lead[];
      totalRecords: number;
      totalPages: number;
    }>(cacheKey);

    if (
      cached.data &&
      Array.isArray(cached.data.leads) &&
      cached.data.leads.length > 0
    ) {
      setLeads(cached.data.leads);
      if (typeof cached.data.totalRecords === 'number') {
        if (selectedStatus === 'All' && !hasSearch && !hasFilters) {
          if (cached.data.totalRecords > 50 && cached.data.totalRecords !== 1427 && cached.data.totalRecords !== 357614) {
            setAllTotalRecords(cached.data.totalRecords);
          }
        }
        const cachedPages =
          cached.data.totalPages ||
          Math.max(1, Math.ceil(cached.data.totalRecords / pageSize));
        setTotalPages(cachedPages);
        setHasPreviousPage(page > 1);
        setHasNextPage(page < cachedPages);
      }
      setLoading(false);
    } else if (hasSearch && baselineLeadsRef.current.length > 0) {
      // 0ms instant local match: filter already-loaded leads immediately while server responds
      const q = appliedSearch.trim().toLowerCase();
      const numOnly = q.replace(/\D/g, '');
      const statusNorm = selectedStatus !== 'All' ? selectedStatus.trim().toLowerCase() : '';
      const localMatches = baselineLeadsRef.current.filter((item: any) => {
        if (statusNorm && String(item.status ?? '').trim().toLowerCase() !== statusNorm) {
          return false;
        }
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
      let countResponsePromise: Promise<any> | null = null;

      // When loading the assigned list without search or custom filters,
      // trigger the total count query in parallel so we don't block on serial round-trips.
      if (!hasFilters) {
        const countParams: Record<string, any> = {
          signal: controller.signal,
        };
        if (hasSearch) {
          countParams.search = appliedSearch.trim();
        }
        if (selectedStatus !== 'All') {
          countParams.status = selectedStatus;
        }
        countResponsePromise = getAssignedLeadsCount(countParams).catch(err => {
          if (!axios.isCancel(err)) {
            console.warn('[LeadsScreen] Parallel getAssignedLeadsCount failed:', err?.message);
          }
          return null;
        });
      }

      if (hasFilters) {
        /* -------- Filter endpoint (PascalCase) -------- */
        response = await getFilteredLeads({
          ...requestFilters,
          ...(selectedStatus !== 'All' ? { Status: selectedStatus } : {}),
          PageNumber: page,
          PageSize: pageSize,
          Search: hasSearch ? appliedSearch.trim() : undefined,
          signal: controller.signal,
        });
      } else if (hasSearch) {
        /* -------- Search endpoint (optimized page size for fast responses) -------- */
        response = await searchLeads({
          search: appliedSearch.trim(),
          status:
            selectedStatus === 'All'
              ? undefined
              : selectedStatus,
          pageNumber: page,
          pageSize,
          signal: controller.signal,
        });
      } else {
        /* -------- Default assigned list -------- */
        response = await getAssignedLeads({
          pageNumber: page,
          pageSize,
          status:
            selectedStatus === 'All'
              ? undefined
              : selectedStatus,
          signal: controller.signal,
        });
      }

      // Ignore stale responses if a newer request has already started.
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

      // Keep baseline leads updated for instant in-memory matching on subsequent searches
      if (!hasSearch && !hasFilters && page === 1 && leadData.length > 0) {
        baselineLeadsRef.current = leadData;
      }

      let currentTotalRecords = 0;

      // Extract any total reported directly by the list response object
      const countFromList = Number(
        (!Array.isArray(rawData) && (rawData?.totalRecords ?? rawData?.totalCount ?? rawData?.total)) ||
        response.data?.totalRecords ||
        response.data?.totalCount ||
        response.data?.total ||
        0,
      );

      if (hasFilters) {
        try {
          const filterCountParams = {
            ...requestFilters,
            ...(selectedStatus !== 'All' ? { Status: selectedStatus } : {}),
          };
          // The count endpoint returns a paged envelope and defaults to 10 rows
          // if these are omitted, which can make the filter pager show one page.
          filterCountParams.PageNumber = 1;
          filterCountParams.PageSize = 100;
          if (hasSearch) {
            filterCountParams.Search = appliedSearch.trim();
          }

          const countResponse = await getFilteredLeadsCount(filterCountParams);
          const countData = countResponse.data?.data ?? countResponse.data;
          console.log('[LeadsScreen] Filtered count response:', countData);

          const extracted = extractCount(countData);
          currentTotalRecords =
            extracted > 0
              ? extracted
              : (page - 1) * pageSize +
                leadData.length +
                (leadData.length === pageSize ? 1 : 0);
        } catch (countError) {
          // Keep filtered pagination usable if the count request fails.
          currentTotalRecords =
            (page - 1) * pageSize +
            leadData.length +
            (leadData.length === pageSize ? 1 : 0);
          console.warn('[LeadsScreen] Filtered lead count failed:', countError);
        }
      } else if (hasSearch) {
        const searchCountRes = countResponsePromise
          ? await countResponsePromise
          : null;
        const searchCountData = searchCountRes?.data?.data ?? searchCountRes?.data;
        const searchedCount = extractCount(searchCountData);
        currentTotalRecords = Number(
          countFromList ||
          response.data?.estimatedTotalHits ||
          response.data?.totalHits ||
          searchedCount ||
          leadData.length,
        );
      } else {
        // Default assigned leads list (unsearched, unfiltered)
        if (countFromList > pageSize) {
          currentTotalRecords = countFromList;
        } else {
          try {
            const countParams: Record<string, any> = {};
            if (selectedStatus !== 'All') {
              countParams.status = selectedStatus;
            }

            const countRes = countResponsePromise
              ? await countResponsePromise
              : await getAssignedLeadsCount(countParams);

            const countData = countRes?.data?.data ?? countRes?.data;
            console.log('[LeadsScreen] Assigned count response:', countData);

            const assignedCount = extractCount(countData);
            if (assignedCount > 0) {
              currentTotalRecords = assignedCount;
            } else if (countFromList > 0) {
              currentTotalRecords = countFromList;
            } else {
              currentTotalRecords = leadData.length;
            }
          } catch (countError) {
            console.warn('[LeadsScreen] getAssignedLeadsCount failed:', countError);
            currentTotalRecords = countFromList > 0 ? countFromList : leadData.length;
          }
        }
      }

      // With no search or filter, the total is the number shown on the selected tab.
      if (!hasSearch && !hasFilters) {
        const tabCount = getStatusCountByName(statusCountsRef.current, selectedStatus);
        if (tabCount > 0) currentTotalRecords = tabCount;
      }

      if (!currentTotalRecords) {
        currentTotalRecords = leadData.length;
      }

      if (requestId !== searchRequestIdRef.current) return;

      const currentTotalPages = Math.max(
        1,
        Math.ceil(currentTotalRecords / pageSize),
      );

      setTotalPages(currentTotalPages);
      setHasPreviousPage(page > 1);
      setHasNextPage(page < currentTotalPages);

      if (selectedStatus === 'All' && !hasSearch && !hasFilters) {
        if (currentTotalRecords > 0 && currentTotalRecords !== 1427) {
          setAllTotalRecords(currentTotalRecords);
        }
      }

      // Cache fresh data and pagination state for 3 minutes (SWR)
      CacheManager.set(
        cacheKey,
        {
          leads: leadData,
          totalRecords: currentTotalRecords,
          totalPages: currentTotalPages,
        },
        CACHE_TTL.LEADS_LIST,
      );
    } catch (error: any) {
      if (axios.isCancel(error) || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
        // Silently ignore aborted request from newer search typing
        return;
      }

      console.log('MESSAGE:', error.message);
      console.log('STATUS:', error.response?.status);
      console.log('DATA:', error.response?.data);
      console.log('CODE:', error.code);

      const hadFilters = Boolean(
        appliedFilters &&
          Object.keys(appliedFilters).filter(
            k => k !== 'PageNumber' && k !== 'PageSize',
          ).length > 0,
      );

      if (hadFilters && !cached.data) {
        const status = error.response?.status;
        showToast(
          status
            ? `Could not apply filters (error ${status}).`
            : 'Could not apply filters. Check your connection.',
        );
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, [appliedFilters, appliedSearch, assignmentFilter, isAdmin, page, pageSize, searchTrigger, selectedStatus]);

  // The header and the "All Leads" tab show the same number: the status-counts "All" row.
  const displayTotal = getStatusCountsTotal(allStatusCounts) || allTotalRecords;

  const loadStatusCounts = useCallback(async () => {
    try {
      const response = await getLeadStatusCounts();
      const raw = response.data?.data ?? response.data;
      const counts = Array.isArray(raw) ? raw : [];
      setAllStatusCounts(counts);
      statusCountsRef.current = counts;

      console.log('[LeadsScreen] Status counts response:', response.data);

      // One source for every count on this screen: the status-counts response.
      const totalFromCounts = getStatusCountsTotal(counts);
      if (totalFromCounts > 0 && totalFromCounts !== 1427) {
        setAllTotalRecords(totalFromCounts);
      }
    } catch (error: any) {
      console.log('Status Count Error:', error.message);
    }
  }, []);

  // Run lead search/fetch when search or filter states change
  useFocusEffect(
    useCallback(() => {
      void loadLeads();
    }, [loadLeads]),
  );

  // Status counts load only on screen focus, independent of search queries
  useFocusEffect(
    useCallback(() => {
      void loadStatusCounts();
    }, [loadStatusCounts]),
  );

  useEffect(() => {
    loadStatusCounts();
  }, [loadStatusCounts]);

  // With no search or filter, the pager total is the number shown on the selected tab,
  // even when the counts arrive after the list.
  useEffect(() => {
    const hasSearch = appliedSearch.trim().length > 0;
    const hasFilters = Boolean(
      appliedFilters &&
        Object.keys(appliedFilters).filter(k => k !== 'PageNumber' && k !== 'PageSize').length > 0,
    );
    if (isAdmin || hasSearch || hasFilters) return;
    const tabCount = getStatusCountByName(allStatusCounts, selectedStatus);
    if (tabCount <= 0) return;
    const pages = Math.max(1, Math.ceil(tabCount / pageSize));
    setTotalPages(pages);
    setHasNextPage(page < pages);
  }, [allStatusCounts, selectedStatus, appliedSearch, appliedFilters, isAdmin, page, pageSize]);

  const handleStatusSelect = (status: string) => {
    if (status === selectedStatus) return;

    void trackGoogleAnalyticsEvent('lead_status_tab_selected', { status });
    setPage(1);
    setSelectedStatus(status);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  // Dashboard shortcuts can open Leads directly on a specific existing CRM status.
  useEffect(() => {
    const requestedStatus = route?.params?.initialStatus;
    if (!requestedStatus) return;
    setPage(1);
    setSelectedStatus(requestedStatus);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    navigation.setParams({ initialStatus: undefined });
  }, [route?.params?.initialStatus, navigation]);

  // The Team tab opens Leads for one counsellor (sent to the server as AssignedTo).
  useEffect(() => {
    const ownerId = route?.params?.initialOwnerId;
    if (ownerId === undefined || ownerId === null) return;
    setPage(1);
    setSelectedStatus('All');
    setAppliedFilters((current: any) => ({ ...(current ?? {}), LeadOwnerId: Number(ownerId) }));
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    navigation.setParams({ initialOwnerId: undefined, initialOwnerName: undefined });
  }, [route?.params?.initialOwnerId, navigation]);

  const handleSearch = (term?: string) => {
    const textToSearch = typeof term === 'string' ? term.trim() : search.trim();
    void trackGoogleAnalyticsEvent('lead_search_submitted', { has_query: Boolean(textToSearch) });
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

  const handlePullToRefresh = async () => {
    setRefreshing(true);
    try {
      await loadLeads();
      await loadStatusCounts();
    } finally {
      setRefreshing(false);
    }
  };

  const handleOpenFilters = () => {
    navigation.navigate('LeadFilterScreen', {
      initialFilters: appliedFilters,
      onApply: (filters: any) => {
        setAppliedFilters(filters);
        setPage(1);

        listRef.current?.scrollToOffset({
          offset: 0,
          animated: false,
        });
      },
    });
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

  const hasActiveFilters = Boolean(
    appliedFilters &&
      Object.keys(appliedFilters).filter(
        k => k !== 'PageNumber' && k !== 'PageSize',
      ).length > 0,
  );

  return (
    <View style={styles.container}>
      <LeadListHeader
        navigation={navigation}
        totalRecords={displayTotal}
      />

      <View style={styles.headerDivider} />

      <View style={styles.controlsSection}>
        <View style={styles.searchRow}>
          <View style={styles.searchContainer}>
            <LeadSearchBar
              value={search}
              onChangeText={handleChangeSearch}
              onSearch={handleSearch}
              onClear={handleClearSearch}
              loading={loading && search.trim().length > 0}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.filterButton,
              hasActiveFilters &&
                styles.filterButtonActive,
            ]}
            activeOpacity={0.8}
            onPress={handleOpenFilters}
            accessibilityRole="button"
            accessibilityLabel="Open lead filters"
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

        {hasActiveFilters && (
          <View style={styles.activeFilterRow}>
            <TouchableOpacity
              style={styles.activeFilterChip}
              onPress={handleClearFilters}
              activeOpacity={0.75}
              hitSlop={
                Platform.OS === 'ios'
                  ? { top: 8, bottom: 8, left: 4, right: 4 }
                  : undefined
              }
              accessibilityRole="button"
              accessibilityLabel="Clear applied filters"
            >
              <MaterialIcons
                name="filter-alt"
                size={14}
                color="#596AF0"
              />

              <Text
                style={styles.activeFilterText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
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
          totalRecords={displayTotal}
          selected={selectedStatus}
          onSelect={handleStatusSelect}
        />

        {isAdmin && (
          <View style={styles.assignmentTabs}>
            {(['All', 'Assigned', 'Unassigned'] as const).map(item => {
              const active = assignmentFilter === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.assignmentTab, active && styles.assignmentTabActive]}
                  activeOpacity={0.8}
                  hitSlop={
                    Platform.OS === 'ios'
                      ? { top: 8, bottom: 8, left: 4, right: 4 }
                      : undefined
                  }
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    void trackGoogleAnalyticsEvent('lead_assignment_filter_selected', { filter: item });
                    setAssignmentFilter(item);
                    setPage(1);
                    listRef.current?.scrollToOffset({ offset: 0, animated: false });
                  }}
                >
                  <Text
                    style={[styles.assignmentTabText, active && styles.assignmentTabTextActive]}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      <FlatList
        ref={listRef}
        data={leads}
        refreshing={Platform.OS === 'ios' ? undefined : refreshing}
        onRefresh={Platform.OS === 'ios' ? undefined : handlePullToRefresh}
        refreshControl={
          Platform.OS === 'ios' ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handlePullToRefresh}
              tintColor="#596AF0"
            />
          ) : undefined
        }
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
        keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
        keyboardShouldPersistTaps={Platform.OS === 'ios' ? 'handled' : undefined}
        keyExtractor={item => String(item.id)}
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
            paddingBottom: Platform.OS === 'ios' ? 92 : 100 + insets.bottom,
            flexGrow: leads.length === 0 ? 1 : 0,
          },
        ]}
        ListEmptyComponent={
          loading ? (
            <LeadListSkeleton count={5} />
          ) : (
            <View style={styles.simpleEmpty}>
              <Text
                style={styles.simpleEmptyText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                No leads found
              </Text>
            </View>
          )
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

      <AddLeadFabMenu
        onQuickAdd={() => navigation.navigate('QuickLead')}
        onFullEnquiry={() => navigation.navigate('AddLead')}
        bottomOffset={Platform.OS === 'ios' ? 16 : 6 + insets.bottom}
      />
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

  assignmentTabs: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 16,
    marginTop: 0,
    marginBottom: 8,
    padding: 3,
    gap: 2,
    borderRadius: 10,
    backgroundColor: '#EEF1F6',
  },

  assignmentTab: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },

  assignmentTabActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },

  assignmentTabText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },

  assignmentTabTextActive: {
    color: '#2F4AA6',
    fontWeight: '700',
  },

  listContent: {
    paddingTop: 2,
  },

  simpleEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },

  simpleEmptyText: {
    fontSize: 13,
    color: '#858A98',
  },
});
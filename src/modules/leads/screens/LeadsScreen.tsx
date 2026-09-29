import React, {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  View,
  FlatList,
  StyleSheet,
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

  // Page size is fixed at 50.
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

    console.log(
      'Received filters:',
      incoming,
    );

    setAppliedFilters(incoming);
    setPage(1);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  }, [route?.params?.filters]);

  /*
   * Load leads whenever:
   * - page changes
   * - selected status changes
   * - applied filters change
   */
  useEffect(() => {
    loadLeads();
  }, [page, selectedStatus, appliedFilters]);

  const loadLeads = async () => {
    try {
      setLoading(true);

      const params: any = {
        pageNumber: page,
        pageSize,
        search:
          search.trim() || undefined,
        status:
          selectedStatus === 'All'
            ? undefined
            : selectedStatus,
      };

      /*
       * Merge in any filters that came from
       * the Lead Filter screen.
       */
      if (appliedFilters) {
        Object.assign(params, appliedFilters);
      }

      const response =
        await getAssignedLeads(params);

      const leadData =
        response.data?.data?.data ?? [];

      setLeads(leadData);

      const countResponse =
        await getAssignedLeadsCount({
          search:
            search.trim() || undefined,
          status:
            selectedStatus === 'All'
              ? undefined
              : selectedStatus,
        });

      const countData =
        countResponse.data?.data;

      const currentTotalRecords =
        Number(
          countData?.totalRecords ?? 0,
        );

      // Always compute locally — the backend's totalPages
      // is based on a different page size (10) than ours (50).
      const currentTotalPages =
        Math.max(
          1,
          Math.ceil(
            currentTotalRecords /
              pageSize,
          ),
        );

      setTotalPages(
        currentTotalPages,
      );

      setHasPreviousPage(
        page > 1,
      );

      setHasNextPage(
        page <
          currentTotalPages,
      );

      if (
        selectedStatus ===
        'All'
      ) {
        setAllTotalRecords(
          currentTotalRecords,
        );
      }
    } catch (error: any) {
      console.log(
        'MESSAGE:',
        error.message,
      );

      console.log(
        'STATUS:',
        error.response?.status,
      );

      console.log(
        'DATA:',
        error.response?.data,
      );

      console.log(
        'CODE:',
        error.code,
      );
    } finally {
      setLoading(false);
    }
  };

  /*
   * Existing status-count API.
   */
  const loadStatusCounts =
    async () => {
      try {
        const response =
          await getLeadStatusCounts();

        const counts =
          response.data?.data ?? [];

        setAllStatusCounts(
          counts,
        );
      } catch (error: any) {
        console.log(
          'Status Count Error:',
          error.message,
        );

        console.log(
          'Status Count Status:',
          error.response?.status,
        );

        console.log(
          'Status Count Data:',
          error.response?.data,
        );
      }
    };

  useEffect(() => {
    loadStatusCounts();
  }, []);

  const handleStatusSelect =
    (status: string) => {
      if (
        status ===
        selectedStatus
      ) {
        return;
      }

      setPage(1);

      setSelectedStatus(
        status,
      );

      listRef.current?.scrollToOffset(
        {
          offset: 0,
          animated: false,
        },
      );
    };

  const handleSearch =
    () => {
      if (page !== 1) {
        setPage(1);

        listRef.current?.scrollToOffset(
          {
            offset: 0,
            animated: false,
          },
        );
      } else {
        loadLeads();
      }
    };

  const handlePreviousPage =
    () => {
      if (
        !hasPreviousPage
      ) {
        return;
      }

      setPage(
        (currentPage) =>
          Math.max(
            1,
            currentPage - 1,
          ),
      );

      listRef.current?.scrollToOffset(
        {
          offset: 0,
          animated: false,
        },
      );
    };

  const handleNextPage =
    () => {
      if (
        !hasNextPage
      ) {
        return;
      }

      setPage(
        (currentPage) =>
          currentPage + 1,
      );

      listRef.current?.scrollToOffset(
        {
          offset: 0,
          animated: false,
        },
      );
    };

  /*
   * Open the full-screen LeadFilterScreen.
   */
  const handleOpenFilters = () => {
    navigation.navigate(
      'LeadFilterScreen',
    );
  };

  return (
    <View
      style={styles.container}
    >
      {/* HEADER */}
      <LeadListHeader
        navigation={navigation}
        totalRecords={
          allTotalRecords
        }
      />

      <View
        style={styles.headerDivider}
      />

      {/* SEARCH + FILTER + STATUS */}
      <View
        style={styles.controlsSection}
      >
        <View
          style={styles.searchRow}
        >
          <View
            style={
              styles.searchContainer
            }
          >
            <LeadSearchBar
              value={search}
              onChangeText={
                setSearch
              }
              onSearch={
                handleSearch
              }
            />
          </View>

          {/* FILTER BUTTON */}
          <TouchableOpacity
            style={
              styles.filterButton
            }
            activeOpacity={0.8}
            onPress={
              handleOpenFilters
            }
          >
            <MaterialIcons
              name="filter-list"
              size={22}
              color="#596AF0"
            />
          </TouchableOpacity>
        </View>

        <LeadStatusTabs
          statusCounts={
            allStatusCounts
          }
          totalRecords={
            allTotalRecords
          }
          selected={
            selectedStatus
          }
          onSelect={
            handleStatusSelect
          }
        />
      </View>

      {/* LEADS */}
      <FlatList
        ref={listRef}
        data={leads}
        refreshing={loading}
        onRefresh={
          loadLeads
        }
        keyExtractor={(
          item,
        ) => item.id}
        renderItem={({
          item,
        }) => (
          <LeadCard
            lead={item}
            onPress={() =>
              navigation.navigate(
                'LeadDetails',
                {
                  leadId:
                    item.id,
                },
              )
            }
          />
        )}
        showsVerticalScrollIndicator={
          false
        }
        contentContainerStyle={[
          styles.listContent,
          {
            paddingBottom:
              100 + insets.bottom,
          },
        ]}
        ListFooterComponent={
          <LeadPagination
            page={page}
            totalPages={
              totalPages
            }
            hasPreviousPage={
              hasPreviousPage
            }
            hasNextPage={
              hasNextPage
            }
            onPrevious={
              handlePreviousPage
            }
            onNext={
              handleNextPage
            }
          />
        }
      />

      {/* ADD LEAD FAB */}
      <TouchableOpacity
        style={[
          styles.fab,
          {
            bottom:
              82 +
              insets.bottom,
          },
        ]}
        activeOpacity={0.85}
        onPress={() =>
          navigation.navigate(
            'AddLead',
          )
        }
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

    backgroundColor:
      '#F4F5FA',
  },

  headerDivider: {
    height: 1,

    backgroundColor:
      '#E9EAF0',
  },

  controlsSection: {
    paddingTop: 4,

    backgroundColor:
      '#F4F5FA',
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

    backgroundColor:
      '#FFFFFF',

    alignItems: 'center',
    justifyContent: 'center',

    borderWidth: 1,
    borderColor:
      '#E1E3EA',

    elevation: 2,

    shadowColor:
      '#000000',

    shadowOffset: {
      width: 0,
      height: 1,
    },

    shadowOpacity: 0.08,

    shadowRadius: 2,
  },

  listContent: {
    paddingTop: 2,
  },

  fab: {
    position: 'absolute',

    right: 18,

    width: 52,
    height: 52,

    borderRadius: 26,

    backgroundColor:
      '#596AF0',

    alignItems: 'center',
    justifyContent: 'center',

    elevation: 6,

    shadowColor:
      '#000000',

    shadowOffset: {
      width: 0,
      height: 3,
    },

    shadowOpacity: 0.18,

    shadowRadius: 5,
  },
});
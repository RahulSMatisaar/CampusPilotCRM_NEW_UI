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
}: any) {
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

  // Keep backend pagination exactly as before.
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
   * Load leads whenever:
   * - page changes
   * - selected status changes
   */
  useEffect(() => {
    loadLeads();
  }, [page, selectedStatus]);

  const loadLeads = async () => {
    try {
      setLoading(true);

      console.log(
        'Selected Status:',
        selectedStatus,
      );

      const params = {
        pageNumber: page,
        pageSize,
        search:
          search.trim() || undefined,
        status:
          selectedStatus === 'All'
            ? undefined
            : selectedStatus,
      };

      console.log(
        'API Params:',
        params,
      );

      /*
       * Existing backend call.
       * DO NOT CHANGE.
       */
      const response =
        await getAssignedLeads(params);

      const leadData =
        response.data?.data?.data ?? [];

      console.log(
        'Leads Count:',
        leadData.length,
      );

      setLeads(leadData);

      /*
       * Existing total count call.
       */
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

      const apiTotalPages =
        Number(
          countData?.totalPages ?? 0,
        );

      const calculatedTotalPages =
        Math.max(
          1,
          Math.ceil(
            currentTotalRecords /
              pageSize,
          ),
        );

      const currentTotalPages =
        apiTotalPages > 0
          ? apiTotalPages
          : calculatedTotalPages;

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

  /*
   * Existing status selection.
   */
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

  /*
   * Existing search behavior.
   */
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

  /*
   * Existing previous page.
   */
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

  /*
   * Existing next page.
   */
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

      {/* SEARCH + STATUS */}
      <View
        style={styles.controlsSection}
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
        contentContainerStyle={
          styles.listContent
        }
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
        style={styles.fab}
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

  listContent: {
    paddingTop: 2,
    paddingBottom: 100,
  },

  fab: {
    position: 'absolute',

    right: 18,
    bottom: 82,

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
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

  const [leads, setLeads] = useState<Lead[]>([]);

  const [loading, setLoading] = useState(false);

  const [allStatusCounts, setAllStatusCounts] =
    useState<LeadStatusCount[]>([]);

  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');

  // Keep backend pagination.
  // 50 leads are loaded per page.
  const [pageSize] = useState(50);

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
        search: search.trim() || undefined,
        status:
          selectedStatus === 'All'
            ? undefined
            : selectedStatus,
      };

      console.log('API Params:', params);

      /*
       * Get current page of leads.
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
       * Get total count / pagination information.
       *
       * This is separate from the paginated
       * lead-list API because the list API
       * does not return totalRecords/totalPages.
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

      /*
       * Use API totalPages when available.
       * Otherwise calculate it from totalRecords.
       */
      const apiTotalPages =
        Number(
          countData?.totalPages ?? 0,
        );

      const calculatedTotalPages =
        Math.max(
          1,
          Math.ceil(
            currentTotalRecords / pageSize,
          ),
        );

      const currentTotalPages =
        apiTotalPages > 0
          ? apiTotalPages
          : calculatedTotalPages;

      /*
       * Store pagination state.
       */
      setTotalPages(
        currentTotalPages,
      );

      setHasPreviousPage(
        page > 1,
      );

      setHasNextPage(
        page < currentTotalPages,
      );

      /*
       * Header should show the total number
       * of assigned leads, not the number
       * of leads loaded on the current page.
       *
       * Keep the All Leads total separately.
       */
      if (selectedStatus === 'All') {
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
   * Load status counts once when the screen opens.
   *
   * We do not reload this on every search
   * keystroke because these are the overall
   * status-card counts.
   */
  const loadStatusCounts = async () => {
    try {
      const response =
        await getLeadStatusCounts();

      const counts =
        response.data?.data ?? [];

      setAllStatusCounts(counts);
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
   * Status tab selection.
   *
   * Whenever a different status is selected,
   * start from page 1.
   */
  const handleStatusSelect = (
    status: string,
  ) => {
    if (status === selectedStatus) {
      return;
    }

    setPage(1);
    setSelectedStatus(status);

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  /*
   * Search.
   *
   * Existing LeadSearchBar remains unchanged.
   * If we are already on page 1, reload using
   * the current search value.
   *
   * If we are on another page, changing to
   * page 1 triggers loadLeads().
   */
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

  /*
   * Go to previous page.
   */
  const handlePreviousPage = () => {
    if (!hasPreviousPage) {
      return;
    }

    setPage((currentPage) =>
      Math.max(
        1,
        currentPage - 1,
      ),
    );

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  /*
   * Go to next page.
   */
  const handleNextPage = () => {
    if (!hasNextPage) {
      return;
    }

    setPage(
      (currentPage) =>
        currentPage + 1,
    );

    listRef.current?.scrollToOffset({
      offset: 0,
      animated: false,
    });
  };

  return (
    <View style={styles.container}>
      <LeadListHeader
        navigation={navigation}
        totalRecords={allTotalRecords}
      />

      <View style={styles.divider} />

      <View style={styles.topSection}>
        <LeadSearchBar
          value={search}
          onChangeText={setSearch}
          onSearch={handleSearch}
        />

        <LeadStatusTabs
          statusCounts={allStatusCounts}
          totalRecords={allTotalRecords}
          selected={selectedStatus}
          onSelect={handleStatusSelect}
        />
      </View>

      <FlatList
        ref={listRef}
        data={leads}
        refreshing={loading}
        onRefresh={loadLeads}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <LeadCard
            lead={item}
            onPress={() =>
              navigation.navigate(
                'LeadDetails',
                {
                  leadId: item.id,
                },
              )
            }
          />
        )}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          styles.listContent
        }

        /*
         * Pagination is the footer of the list.
         *
         * Therefore it appears AFTER all leads
         * on the current page instead of at the top.
         */
        ListFooterComponent={
          <LeadPagination
            page={page}
            totalPages={totalPages}
            hasPreviousPage={
              hasPreviousPage
            }
            hasNextPage={hasNextPage}
            onPrevious={
              handlePreviousPage
            }
            onNext={
              handleNextPage
            }
          />
        }
      />

      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() =>
          navigation.navigate('AddLead')
        }
      >
        <MaterialIcons
          name="person-add"
          size={24}
          color="#FFFFFF"
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  topSection: {
    marginBottom: 2,
  },

  listContent: {
    paddingBottom: 20,
  },

  fab: {
    position: 'absolute',
    right: 20,
    bottom: 85,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FF8A3D',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },

  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
  },
});
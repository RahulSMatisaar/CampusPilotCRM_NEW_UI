import React, {
  useEffect,
  useState,
} from 'react';

import { getAssignedLeads } from '../../../api/leadApi';
import {
  Lead,
  LeadStatusCount,
} from '../types/lead.types'; import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import LeadListHeader from '../components/LeadListHeader';
import LeadStatusTabs from '../components/LeadStatusTabs';
import LeadCard from '../components/LeadCard';
import LeadSearchBar from '../components/LeadSearchBar';
import LeadActionChips from '../components/LeadActionChips';
import LeadPagination from '../components/LeadPagination';

export default function LeadsScreen({
  navigation,
}: any) {
  const [selectedStatus, setSelectedStatus] =
    useState('All');
  const [leads, setLeads] = useState<Lead[]>([]);

  const [loading, setLoading] = useState(false);

const [statusCounts, setStatusCounts] =
  useState<LeadStatusCount[]>([]);

const [allStatusCounts, setAllStatusCounts] =
  useState<LeadStatusCount[]>([]);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const [pageSize] = useState(50);

  const [totalRecords, setTotalRecords] =
  useState(0);

const [allTotalRecords, setAllTotalRecords] =
  useState(0);

    useEffect(() => {
    loadLeads();
  }, [page, selectedStatus]);

  const loadLeads = async () => {
    try {
      setLoading(true);
      console.log('Selected Status:', selectedStatus);
      const params = {
        pageNumber: page,
        pageSize,
        search,
        status:
          selectedStatus === 'All'
            ? undefined
            : selectedStatus,
      };

      console.log('API Params:', params);

      const response = await getAssignedLeads(params);
      console.log(
        'Leads Count:',
        response.data.data.data.length,
      );
      setLeads(response.data.data.data);

      if (selectedStatus === 'All') {
  setStatusCounts(
    response.data.data.meta.statusCounts,
  );

  setAllStatusCounts(
    response.data.data.meta.statusCounts,
  );

  setTotalRecords(
    response.data.data.totalRecords,
  );

  setAllTotalRecords(
    response.data.data.totalRecords,
  );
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
  
  return (

    <View style={styles.container}>
    <LeadListHeader
  navigation={navigation}
  totalRecords={allTotalRecords}
/>
      <View style={styles.divider} />

      <View style={{ marginBottom: 2 }}>
        <LeadSearchBar
          value={search}
          onChangeText={setSearch}
          onSearch={() => {
            if (page !== 1) {
              setPage(1);
            } else {
              loadLeads();
            }
          }}
        />
       
        <LeadStatusTabs
          statusCounts={allStatusCounts}
         totalRecords={allTotalRecords}
          selected={selectedStatus}
          onSelect={setSelectedStatus}
        />
        

        {/* <LeadActionChips /> */}
      </View>
      <FlatList
        data={leads}
        refreshing={loading}
        onRefresh={loadLeads}
        keyExtractor={(item) => item.id}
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
        contentContainerStyle={{
          paddingBottom: 50,
        }}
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
    <LeadPagination
  page={page}
  totalPages={1}
  hasPreviousPage={false}
  hasNextPage={false}
  onPrevious={() => {}}
  onNext={() => {}}
/>
    </View>
      
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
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
import React from 'react';
import { LeadStatusCount } from '../types/lead.types';
import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

interface Props {
  statusCounts: LeadStatusCount[];
  totalRecords: number;
  selected: string;
  onSelect: (status: string) => void;
}

const REQUIRED_STATUSES = [
  'Hot Leads',
  'Warm Leads',
  'Cold Leads',
  'Closed Leads',
  'Admitted Leads',
];

const getStatusCount = (
  statusCounts: LeadStatusCount[] = [],
  status: string,
) => {
  const item = statusCounts.find(
    (x) => x.status === status,
  );

  return item?.count ?? 0;
};

export default function LeadStatusTabs({
  statusCounts,
  totalRecords,
  selected,
  onSelect,
}: Props) {
  const tabs = [
    {
      status: 'All',
      label: 'All Leads',
      count: totalRecords,
    },
    ...REQUIRED_STATUSES.map((status) => ({
      status,
      label: status,
      count: getStatusCount(statusCounts, status),
    })),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {tabs.map((item) => (
        <TouchableOpacity
          key={item.status}
          style={[
            styles.tab,
            selected === item.status && styles.activeTab,
          ]}
          onPress={() => onSelect(item.status)}
        >
          <Text
            style={[
              styles.tabText,
              selected === item.status &&
                styles.activeText,
            ]}
          >
            {item.label} ({item.count})
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  tab: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  activeTab: {
    backgroundColor: '#FF8A3D',
    borderColor: '#FF8A3D',
  },

  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },

  activeText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
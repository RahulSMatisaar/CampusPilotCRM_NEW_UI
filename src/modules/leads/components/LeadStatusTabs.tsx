import React, { useState } from 'react';
import { LeadStatusCount } from '../types/lead.types';
import { STATUS_ORDER } from '../constants/leadStatusTabs';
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
export default function LeadStatusTabs({
  statusCounts,
  totalRecords,
  selected,
  onSelect,
}: Props) {
  
const tabs = [
  {
    status: 'All',
    count: totalRecords,
  },
  ...[...(statusCounts ?? [])].sort(
    (a, b) =>
      STATUS_ORDER.indexOf(a.status) -
      STATUS_ORDER.indexOf(b.status),
  ),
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
            {item.status} ({item.count})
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
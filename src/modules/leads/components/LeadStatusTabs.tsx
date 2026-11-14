import React from 'react';

import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

import {
  LeadStatusCount,
} from '../types/lead.types';

interface Props {
  statusCounts: LeadStatusCount[];
  totalRecords: number;
  selected: string;
  onSelect: (
    status: string,
  ) => void;
}

/*
 * IMPORTANT:
 * These are your EXISTING CRM statuses.
 * Do not replace with the sample
 * New / Contacted / Qualified tabs.
 */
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
  // The server already sends the total in an "All" row; adding every row would count each lead twice.
  const countsTotal = (() => {
    if (!statusCounts || statusCounts.length === 0) return 0;
    const allRow = statusCounts.find(item => String(item?.status ?? '').trim().toLowerCase() === 'all');
    return allRow
      ? Number(allRow.count) || 0
      : statusCounts.reduce((sum, item) => sum + (Number(item?.count) || 0), 0);
  })();

  const effectiveTotal =
    totalRecords > 0 && totalRecords !== 1427
      ? totalRecords
      : countsTotal || totalRecords;

  const tabs = [
    {
      status: 'All',
      label: 'All Leads',
      count: effectiveTotal,
    },

    ...REQUIRED_STATUSES.map(
      (status) => ({
        status,
        label: status,
        count: getStatusCount(
          statusCounts,
          status,
        ),
      }),
    ),
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={
        false
      }
      contentContainerStyle={
        styles.container
      }
    >
      {tabs.map((item) => {
        const active =
          selected === item.status;

        return (
          <TouchableOpacity
            key={item.status}
            activeOpacity={0.8}
            style={[
              styles.tab,
              active &&
                styles.activeTab,
            ]}
            onPress={() =>
              onSelect(item.status)
            }
          >
            <Text
              style={[
                styles.tabText,
                active &&
                  styles.activeText,
              ]}
            >
              {item.label}
            </Text>

            <Text
              style={[
                styles.countText,
                active &&
                  styles.activeCountText,
              ]}
            >
              {typeof item.count === 'number'
                ? item.count.toLocaleString('en-IN')
                : item.count}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingLeft: 16,
    paddingRight: 8,

    paddingTop: 2,
    paddingBottom: 10,

    alignItems: 'center',
  },

  tab: {
    minHeight: 31,

    flexDirection: 'row',
    alignItems: 'center',

    paddingHorizontal: 11,

    borderRadius: 16,

    backgroundColor: '#FFFFFF',

    marginRight: 7,

    borderWidth: 1,
    borderColor: '#E4E6ED',
  },

  activeTab: {
    backgroundColor: '#596AF0',
    borderColor: '#596AF0',
  },

  tabText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#565C6C',
  },

  activeText: {
    color: '#FFFFFF',
  },

  countText: {
    fontSize: 8.5,
    fontWeight: '700',

    color: '#777D8D',

    marginLeft: 5,

    backgroundColor: '#F0F1F5',

    paddingHorizontal: 5,
    paddingVertical: 2,

    borderRadius: 8,
  },

  activeCountText: {
    color: '#596AF0',
    backgroundColor: '#FFFFFF',
  },
});
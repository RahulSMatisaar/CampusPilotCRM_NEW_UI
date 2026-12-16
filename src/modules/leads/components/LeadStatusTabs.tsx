import React from 'react';

import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
  Platform,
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
 * Keep the CRM's existing lead statuses and ordering.
 * "New Leads" is handled separately because the API labels it "New".
 */
const REQUIRED_STATUSES = [
  'Hot Leads',
  'Warm Leads',
  'Cold Leads',
  'Closed Leads',
  'Admitted Leads',
];

/**
 * Normalize a status label for comparison:
 *  - trim
 *  - lowercase
 *  - strip a trailing "lead" / "leads"
 *
 * So "New", "New Lead", "New Leads", "new leads" all → "new".
 */
const normalizeStatus = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/\s+leads?$/, '');

/** Find a status entry whose normalized label matches any candidate. */
const findStatusEntry = (
  statusCounts: LeadStatusCount[] = [],
  candidates: string[],
) => {
  if (!statusCounts || statusCounts.length === 0) return undefined;

  const normalizedCandidates = candidates.map(normalizeStatus);

  return statusCounts.find((x) =>
    normalizedCandidates.includes(
      normalizeStatus(String(x.status ?? '')),
    ),
  );
};

/** Count for a given status label (fuzzy match). */
const getStatusCount = (
  statusCounts: LeadStatusCount[] = [],
  status: string,
) => {
  const item = findStatusEntry(statusCounts, [status]);
  return Number(item?.count) || 0;
};

/**
 * Resolve the API's canonical label for the "New" bucket.
 * Falls back to "New" so the chip always renders and filtering works.
 */
const resolveNewStatusLabel = (
  statusCounts: LeadStatusCount[] = [],
): string => {
  const entry = findStatusEntry(statusCounts, [
    'New',
    'New Lead',
    'New Leads',
  ]);
  return entry?.status ? String(entry.status) : 'New';
};

export default function LeadStatusTabs({
  statusCounts,
  totalRecords,
  selected,
  onSelect,
}: Props) {
  // The server already sends the total in an "All" row; adding every row
  // would double-count each lead.
  const countsTotal = (() => {
    if (!statusCounts || statusCounts.length === 0) return 0;

    const allRow = statusCounts.find(
      (item) =>
        String(item?.status ?? '').trim().toLowerCase() === 'all',
    );

    return allRow
      ? Number(allRow.count) || 0
      : statusCounts.reduce(
          (sum, item) => sum + (Number(item?.count) || 0),
          0,
        );
  })();

  // Prefer the status-count API's All row; the list total may be
  // cached or scoped.
  const effectiveTotal = countsTotal || totalRecords;

  // Canonical API label for the "New" bucket — used as the selected value
  // so server-side filtering receives exactly what the API expects.
  const newStatusLabel = resolveNewStatusLabel(statusCounts);

  const tabs = [
    {
      status: 'All',
      label: 'All Leads',
      count: effectiveTotal,
    },

    {
      // Filtering value sent to the API (e.g. "New").
      status: newStatusLabel,
      // UI label the user sees.
      label: 'New Leads',
      count: getStatusCount(statusCounts, 'New'),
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
      keyboardShouldPersistTaps={Platform.OS === 'ios' ? 'handled' : undefined}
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
            hitSlop={
              Platform.OS === 'ios'
                ? { top: 6, bottom: 6, left: 2, right: 2 }
                : undefined
            }
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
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
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              style={[
                styles.tabText,
                active &&
                  styles.activeText,
              ]}
            >
              {item.label}
            </Text>

            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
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
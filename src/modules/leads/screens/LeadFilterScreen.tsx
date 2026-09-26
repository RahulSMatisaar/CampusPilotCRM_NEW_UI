import React, { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';

import {
  initialLeadFilterState,
  LeadFilterState,
} from '../types/leadFilter';

interface Props {
  onBack: () => void;
  onApply: (filters: LeadFilterState) => void;
}

export default function LeadFilterScreen({
  onBack,
  onApply,
}: Props) {
  const [filters, setFilters] = useState<LeadFilterState>(
    initialLeadFilterState,
  );

  const updateFilter = <K extends keyof LeadFilterState>(
    key: K,
    value: LeadFilterState[K],
  ) => {
    setFilters(previous => ({
      ...previous,
      [key]: value,
    }));
  };

  const resetFilters = () => {
    setFilters({
      ...initialLeadFilterState,
    });
  };

  const handleApply = () => {
    onApply(filters);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={onBack}
        >
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Lead Filters
        </Text>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Saved filters */}
        <View style={styles.savedFilterRow}>
          <TouchableOpacity
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>
              Load Saved Filter
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>
              Save Filter
            </Text>
          </TouchableOpacity>
        </View>

        {/* Basic Filters */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Basic Filters
          </Text>

          <Text style={styles.placeholderText}>
            Filter controls will be added here.
          </Text>
        </View>

        {/* Advanced Filters */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Advanced Filters
          </Text>

          <TouchableOpacity
            style={styles.advancedButton}
          >
            <Text style={styles.advancedButtonText}>
              Open Advanced Filters
            </Text>

            <Text style={styles.arrow}>
              ›
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Bottom actions */}
      <View style={styles.bottomActions}>
        <TouchableOpacity
          style={styles.resetButton}
          onPress={resetFilters}
        >
          <Text style={styles.resetText}>
            Reset
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.applyButton}
          onPress={handleApply}
        >
          <Text style={styles.applyText}>
            Apply Filters
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },

  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },

  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  backIcon: {
    fontSize: 34,
    lineHeight: 36,
    color: '#172126',
  },

  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: '#172126',
  },

  headerSpacer: {
    width: 40,
  },

  content: {
    padding: 16,
    paddingBottom: 120,
  },

  savedFilterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },

  secondaryButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D7DCE5',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },

  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#343B45',
  },

  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6E8ED',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#172126',
    marginBottom: 12,
  },

  placeholderText: {
    fontSize: 14,
    color: '#7A818C',
  },

  advancedButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    backgroundColor: '#F7F8FA',
    paddingHorizontal: 14,
  },

  advancedButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#343B45',
  },

  arrow: {
    fontSize: 24,
    color: '#596AF0',
  },

  bottomActions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  resetButton: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D7DCE5',
  },

  resetText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#343B45',
  },

  applyButton: {
    flex: 1.5,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#596AF0',
  },

  applyText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
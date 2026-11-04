import React, { useState } from 'react';
import {
  ScrollView,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

const tabs = [
  'All',
  'Pending',
  'Completed',
  'Overdue',
];

export default function ActivityFilterTabs() {
  const [selected, setSelected] =
    useState('All');

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {tabs.map((tab) => (
        <TouchableOpacity
          key={tab}
          style={[
            styles.tab,
            selected === tab &&
              styles.activeTab,
          ]}
          onPress={() => setSelected(tab)}
        >
          <Text
            style={[
              styles.text,
              selected === tab &&
                styles.activeText,
            ]}
          >
            {tab}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
  },

  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    marginRight: 8,
  },

  activeTab: {
    backgroundColor: '#FF8A3D',
  },

  text: {},

  activeText: {
    color: '#FFFFFF',
  },
});
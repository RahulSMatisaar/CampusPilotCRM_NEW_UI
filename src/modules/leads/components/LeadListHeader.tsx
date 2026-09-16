import React from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  navigation: any;
  totalRecords: number;
}

export default function LeadListHeader({
  navigation,
  totalRecords,
}: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        {/* EXISTING SIDEBAR */}
        <TouchableOpacity
          style={styles.menuButton}
          activeOpacity={0.8}
          onPress={() =>
            navigation.openDrawer()
          }
        >
          <MaterialIcons
            name="menu"
            size={21}
            color="#252A3A"
          />
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            Leads
          </Text>

          <Text style={styles.subtitle}>
            {totalRecords} Total Leads
          </Text>
        </View>
      </View>

      {/* EXISTING FILTER BUTTON */}
      <TouchableOpacity
        style={styles.filterButton}
        activeOpacity={0.8}
      >
        <MaterialIcons
          name="tune"
          size={19}
          color="#596AF0"
        />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 64,

    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',

    paddingHorizontal: 16,
    paddingVertical: 9,

    backgroundColor: '#F4F5FA',
  },

  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  menuButton: {
    width: 35,
    height: 35,

    borderRadius: 18,

    backgroundColor: '#ECEEF4',

    justifyContent: 'center',
    alignItems: 'center',
  },

  titleContainer: {
    marginLeft: 10,
  },

  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#222738',
  },

  subtitle: {
    fontSize: 9.5,
    color: '#7B8190',
    marginTop: 2,
  },

  filterButton: {
    width: 35,
    height: 35,

    borderRadius: 10,

    backgroundColor: '#FFFFFF',

    justifyContent: 'center',
    alignItems: 'center',

    borderWidth: 1,
    borderColor: '#E6E8EF',
  },
});
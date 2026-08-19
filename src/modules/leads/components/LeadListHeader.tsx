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
        <TouchableOpacity
          onPress={() => navigation.openDrawer()}
        >
          <MaterialIcons
            name="menu"
            size={24}
            color="#1F2937"
          />
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            Lead List
          </Text>

          <Text style={styles.subtitle}>
            {totalRecords} Total Leads
          </Text>
        </View>
      </View>

      <View style={styles.rightSection}>
        <TouchableOpacity>
          <MaterialIcons
            name="ios-share"
            size={22}
            color="#1F2937"
          />
        </TouchableOpacity>

        <TouchableOpacity>
          <MaterialIcons
            name="tune"
            size={24}
            color="#1F2937"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 60,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },

  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },

  titleContainer: {
    marginLeft: 12,
  },

  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },

  subtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
});
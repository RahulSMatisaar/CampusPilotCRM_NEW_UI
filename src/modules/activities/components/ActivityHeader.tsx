import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface ActivityHeaderProps {
  navigation?: any;
}

export default function ActivityHeader({ navigation }: ActivityHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        {navigation?.openDrawer && (
          <TouchableOpacity
            style={styles.menuButton}
            activeOpacity={0.8}
            onPress={() => navigation.openDrawer()}
          >
            <MaterialIcons
              name="menu"
              size={21}
              color="#252A3A"
            />
          </TouchableOpacity>
        )}

        <View style={styles.titleContainer}>
          <Text style={styles.title}>My Follow-ups</Text>
          <Text style={styles.subtitle}>Scheduled tasks & callbacks</Text>
        </View>
      </View>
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
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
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
    fontSize: 10,
    color: '#7B8190',
    marginTop: 2,
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

export default function WhatsAppHeader({
  navigation,
}: any) {
  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <TouchableOpacity
          onPress={() => navigation.openDrawer()}
          style={styles.iconButton}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="menu"
            size={23}
            color="#374151"
          />
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            WhatsApp
          </Text>

          <Text style={styles.subtitle}>
            Communication Center
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="search"
            size={22}
            color="#374151"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="tune"
            size={22}
            color="#374151"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 72,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
  },

  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F7F9',
  },

  titleContainer: {
    marginLeft: 12,
  },

  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.2,
  },

  subtitle: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '500',
    color: '#8A93A1',
  },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F7F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
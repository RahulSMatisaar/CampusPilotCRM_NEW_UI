import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

export default function DashboardHeader({
  navigation,
}: any) {
  return (
    <View style={styles.container}>
      {/* TOP HEADER */}
      <View style={styles.topRow}>

        {/* SIDEBAR / MENU TOGGLE */}
        <TouchableOpacity
          style={styles.menuButton}
          activeOpacity={0.8}
          onPress={() => navigation.openDrawer()}
        >
          <MaterialIcons
            name="menu"
            size={22}
            color="#252A3A"
          />
        </TouchableOpacity>

        {/* RIGHT SIDE ACTIONS */}
        <View style={styles.headerActions}>

          {/* THEME */}
          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="wb-sunny"
              size={17}
              color="#707687"
            />
          </TouchableOpacity>

          {/* NOTIFICATIONS */}
          <TouchableOpacity
            style={styles.iconButton}
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="notifications-none"
              size={19}
              color="#707687"
            />

            <View style={styles.notificationDot} />
          </TouchableOpacity>

          {/* PROFILE */}
          <View style={styles.profileButton}>
            <Text style={styles.profileText}>
              PK
            </Text>
          </View>

        </View>
      </View>

      {/* GREETING */}
      <View style={styles.greetingContainer}>
        <Text style={styles.greeting}>
          Good afternoon
        </Text>

        <Text style={styles.name}>
          Priya Kulkarni
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F4F5FA',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 9,
  },

  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  /* EXISTING SIDEBAR BUTTON */

  menuButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ECEEF4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* RIGHT HEADER BUTTONS */

  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },

  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#ECEEF4',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  notificationDot: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#EF4444',
    top: 6,
    right: 7,
  },

  profileButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#171D35',
    alignItems: 'center',
    justifyContent: 'center',
  },

  profileText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },

  /* GREETING */

  greetingContainer: {
    marginTop: 9,
  },

  greeting: {
    fontSize: 11,
    color: '#7B8190',
    marginBottom: 2,
  },

  name: {
    fontSize: 18,
    fontWeight: '700',
    color: '#202535',
  },
});
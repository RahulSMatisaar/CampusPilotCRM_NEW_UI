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
      <View style={styles.topRow}>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => navigation.openDrawer()}
        >
          <MaterialIcons
            name="menu"
            size={26}
            color="#111827"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.notificationButton}
        >
          <MaterialIcons
            name="notifications-none"
            size={26}
            color="#FF8A3D"
          />
        </TouchableOpacity>
      </View>

      <Text style={styles.smallTitle}>
        Welcome Back,
      </Text>

      <Text style={styles.welcome}>
        Rahul
      </Text>

      <Text style={styles.subtitle}>
        Admissions CRM Dashboard
      </Text>
      
    </View>
  );
}

const styles = StyleSheet.create({
  smallTitle: {
  fontSize: 14,
  color: '#6B7280',
  marginBottom: 4,
},

  container: {
  backgroundColor: '#FFFFFF',
  paddingHorizontal: 20,
  paddingTop: 12,
  paddingBottom: 16,
  borderBottomLeftRadius: 24,
  borderBottomRightRadius: 24,
},

  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },

  menuButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },

  notificationButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },

 welcome: {
  fontSize: 28,
  fontWeight: '700',
  color: '#111827',
},

 subtitle: {
  marginTop: 6,
  color: '#6B7280',
  fontSize: 15,
},
});
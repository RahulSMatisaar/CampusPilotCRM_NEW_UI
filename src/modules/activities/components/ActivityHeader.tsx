import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

export default function ActivityHeader({
  navigation,
}: any) {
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

        <Text style={styles.title}>
          My Activities
        </Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity>
          <MaterialIcons
            name="search"
            size={24}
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
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },

  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  title: {
    fontSize: 18,
    fontWeight: '700',
    marginLeft: 12,
  },

  actions: {
    flexDirection: 'row',
    gap: 16,
  },
});
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface Props {
  title: string;
  value: string;
  change: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
}

export default function StatCard({
  title,
  value,
  change,
  icon = 'people-outline',
}: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.iconBox}>
        <MaterialIcons
          name={icon}
          size={14}
          color="#6171F4"
        />
      </View>

      <Text style={styles.value}>
        {value}
      </Text>

      <Text style={styles.title}>
        {title}
      </Text>

      <View style={styles.changeRow}>
        <MaterialIcons
          name="arrow-upward"
          size={9}
          color="#159A68"
        />

        <Text style={styles.change}>
          {change}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#E9ECFF',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingTop: 10,
    paddingBottom: 9,
    marginHorizontal: 3,
    minHeight: 94,
  },

  iconBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#F5F6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },

  value: {
    fontSize: 22,
    lineHeight: 25,
    fontWeight: '700',
    color: '#20263A',
  },

  title: {
    marginTop: 1,
    fontSize: 10,
    color: '#73798A',
  },

  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },

  change: {
    marginLeft: 2,
    fontSize: 8.5,
    color: '#159A68',
    fontWeight: '500',
  },
});
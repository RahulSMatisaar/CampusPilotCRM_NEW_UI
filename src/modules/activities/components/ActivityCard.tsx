import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Activity } from '../types/activity.types';

interface Props {
  activity: Activity;
}

const getIcon = (type: string) => {
  const value = type.toLowerCase();
  if (value.includes('call')) return 'call';
  if (value.includes('visit') || value.includes('meeting')) return 'business-center';
  if (value.includes('whatsapp')) return 'chat';
  return 'description';
};

export default function ActivityCard({ activity }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.iconWrap}>
        <MaterialIcons name={getIcon(activity.activityType) as any} size={18} color="#FFFFFF" />
      </View>

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>{activity.leadName}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {activity.counselor} · {activity.dueDate}
        </Text>
      </View>

      <View style={styles.statusPill}>
        <Text style={styles.status}>{activity.status === 'Completed' ? 'Done' : 'Today'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 60,
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ECEEF4',
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    color: '#303542',
  },
  meta: {
    marginTop: 3,
    fontSize: 10,
    color: '#9297A3',
  },
  statusPill: {
    paddingLeft: 10,
  },
  status: {
    fontSize: 10,
    fontWeight: '700',
    color: '#596AF0',
  },
});

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface Props {
  phone: string;
  callType?: 'incoming' | 'outgoing';
  duration?: string;
}

export default function CallerInfo({
  phone,
  callType = 'incoming',
  duration = '00:00',
}: Props) {
  return (
    <View style={styles.container}>

      <View style={styles.row}>
        <MaterialIcons
          name={
            callType === 'incoming'
              ? 'call-received'
              : 'call-made'
          }
          size={18}
          color="#22C55E"
        />

        <Text style={styles.callType}>
          {callType === 'incoming'
            ? 'Incoming Call'
            : 'Outgoing Call'}
        </Text>
      </View>

      <Text style={styles.phone}>
        {phone}
      </Text>

      <View style={styles.row}>
        <MaterialIcons
          name="schedule"
          size={16}
          color="#64748B"
        />

        <Text style={styles.duration}>
          {duration}
        </Text>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  callType: {
    marginLeft: 6,
    fontSize: 14,
    color: '#22C55E',
    fontWeight: '600',
  },

  phone: {
    marginVertical: 12,
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
  },

  duration: {
    marginLeft: 6,
    fontSize: 13,
    color: '#64748B',
  },
});
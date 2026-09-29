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
          size={14}
          color="#596AF0"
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
          size={13}
          color="#858A98"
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
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F2',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  callType: {
    marginLeft: 5,
    fontSize: 10.5,
    color: '#596AF0',
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  phone: {
    marginVertical: 10,
    fontSize: 18,
    fontWeight: '700',
    color: '#252A3A',
  },

  duration: {
    marginLeft: 5,
    fontSize: 11,
    color: '#858A98',
    fontWeight: '600',
  },
});
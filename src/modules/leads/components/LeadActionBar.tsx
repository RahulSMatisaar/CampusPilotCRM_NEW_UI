import React from 'react';

import {
  View,
  StyleSheet,
  TouchableOpacity,
  Linking,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';

import { useNavigation } from '@react-navigation/native';

export default function LeadActionBar({
  lead,
}: any) {
  const navigation = useNavigation<any>();

  return (
    <View style={styles.container}>

      {/* SMS */}
      <TouchableOpacity
        style={styles.action}
        onPress={() =>
          Linking.openURL(
            `sms:${lead.studentMobile}`,
          )
        }
      >
        <MaterialIcons
          name="message"
          size={26}
          color="#FF8A3D"
        />
      </TouchableOpacity>

      <View style={styles.divider} />

      {/* EMAIL */}
      <TouchableOpacity
        style={styles.action}
        onPress={() =>
          Linking.openURL(
            `mailto:${lead.email}`,
          )
        }
      >
        <MaterialIcons
          name="email"
          size={26}
          color="#FF8A3D"
        />
      </TouchableOpacity>

      <View style={styles.divider} />

      {/* CALL */}
      <TouchableOpacity
        style={styles.action}
        onPress={() =>
          Linking.openURL(
            `tel:${lead.studentMobile}`,
          )
        }
      >
        <MaterialIcons
          name="call"
          size={26}
          color="#FF8A3D"
        />
      </TouchableOpacity>

      <View style={styles.divider} />

      {/* WHATSAPP */}
      <TouchableOpacity
        style={styles.action}
        onPress={() =>
          navigation.navigate(
            'WhatsAppSend',
            {
              leadId: lead.id,
            },
          )
        }
      >
        <FontAwesome
          name="whatsapp"
          size={28}
          color="#25D366"
        />
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    borderRadius: 14,
    paddingVertical: 10,
    elevation: 2,
  },

  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },

  divider: {
    width: 1,
    height: 28,
    backgroundColor: '#E5E7EB',
  },
});
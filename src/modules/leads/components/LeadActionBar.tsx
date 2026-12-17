import React from 'react';

import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Platform,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';

import { useNavigation } from '@react-navigation/native';
import { leadCallService } from '../../calling/services/leadCallService';
import { useSimCall } from '../../calling/hooks/useSimCall';
import { openManualCallDisposition } from '../../calling/services/openManualCallDisposition';

export default function LeadActionBar({
  lead,
}: any) {
  const navigation = useNavigation<any>();
  const { startCallWithSimCheck, SimPickerModalComponent } = useSimCall();

  return (
    <>
      <View style={styles.container}>

        {/* SMS */}
        <TouchableOpacity
          style={[styles.action, Platform.OS === 'ios' && styles.iosAction]}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Send SMS"
          onPress={() =>
            navigation.navigate('SmsSend', {
              leadId: lead.id,
              leadMobile: lead.studentMobile,
              leadName: lead.studentName,
            })
          }
        >
          <View style={[styles.iconCircle, styles.smsIcon]}>
            <MaterialIcons
              name="message"
              size={20}
              color="#596AF0"
            />
          </View>

          <Text
            style={styles.actionLabel}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            SMS
          </Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        {/* EMAIL */}
        <TouchableOpacity
          style={[styles.action, Platform.OS === 'ios' && styles.iosAction]}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Send Email"
          onPress={() =>
            navigation.navigate('Email', {
              leadId: lead.id,
              leadEmail: lead.email,
              leadName: lead.studentName,
            })
          }
        >
          <View style={[styles.iconCircle, styles.emailIcon]}>
            <MaterialIcons
              name="email"
              size={20}
              color="#596AF0"
            />
          </View>

          <Text
            style={styles.actionLabel}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            Email
          </Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        {/* CALL */}
        <TouchableOpacity
          style={[styles.action, Platform.OS === 'ios' && styles.iosAction]}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Call lead"
          onPress={() => {
            if (lead?.studentMobile) {
              void startCallWithSimCheck(lead);
            }
          }}
        >
          <View style={[styles.iconCircle, styles.callIcon]}>
            <MaterialIcons
              name="call"
              size={20}
              color="#18A66A"
            />
          </View>

          <Text
            style={styles.actionLabel}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            Call
          </Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        {/* WHATSAPP */}
        <TouchableOpacity
          style={[styles.action, Platform.OS === 'ios' && styles.iosAction]}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Send WhatsApp message"
          onPress={() =>
            navigation.navigate(
              'WhatsAppSend',
              {
                leadId: lead.id,
              },
            )
          }
        >
          <View style={[styles.iconCircle, styles.whatsappIcon]}>
            <FontAwesome
              name="whatsapp"
              size={21}
              color="#25D366"
            />
          </View>

          <Text
            style={styles.actionLabel}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            WhatsApp
          </Text>
        </TouchableOpacity>

        {Platform.OS === 'ios' ? (
          <>
            <View style={styles.divider} />

            {/* LOG CALL (iOS manual disposition) */}
            <TouchableOpacity
              style={[styles.action, styles.iosAction]}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Log Call"
              onPress={() => openManualCallDisposition(lead)}
            >
              <View style={[styles.iconCircle, styles.logCallIcon]}>
                <MaterialIcons
                  name="note-add"
                  size={20}
                  color="#596AF0"
                />
              </View>

              <Text
                style={styles.actionLabel}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                Log Call
              </Text>
            </TouchableOpacity>
          </>
        ) : null}

      </View>
      <SimPickerModalComponent />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',

    backgroundColor: '#FFFFFF',

    marginHorizontal: 16,
    marginTop: 10,

    borderRadius: 16,

    paddingVertical: 10,

    borderWidth: 1,
    borderColor: '#E8EAF1',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 6,

    elevation: 2,
  },

  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },

  iosAction: {
    minHeight: 44,
  },

  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,

    alignItems: 'center',
    justifyContent: 'center',
  },

  smsIcon: {
    backgroundColor: '#EEF0FF',
  },

  emailIcon: {
    backgroundColor: '#EEF0FF',
  },

  callIcon: {
    backgroundColor: '#E9F8F1',
  },

  whatsappIcon: {
    backgroundColor: '#EAF9F0',
  },

  logCallIcon: {
    backgroundColor: '#EEF0FF',
  },

  actionLabel: {
    marginTop: 5,

    fontSize: 9,
    fontWeight: '700',

    color: '#697080',
  },

  divider: {
    width: 1,
    height: 36,
    backgroundColor: '#E9EAF0',
  },
});
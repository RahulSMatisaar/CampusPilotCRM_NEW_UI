import React, {
  useEffect,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';

import { useNavigation } from '@react-navigation/native';

import { Lead } from '../types/lead.types';

import {
  leadCallService,
} from '../../calling/services/leadCallService';

import { useSimCall } from '../../calling/hooks/useSimCall';
import { useRole } from '../../../roles/useRole';

import {
  callSyncService,
} from '../../calling/services/callSyncService';

import type {
  CallSyncRecord,
} from '../../calling/types/callSync.types';

interface Props {
  lead?: Lead;
  onPress?: () => void;
}

export default function LeadCard({
  lead,
  onPress,
}: Props) {
  const navigation = useNavigation<any>();
  const { startCallWithSimCheck, SimPickerModalComponent } = useSimCall();
  const role = useRole();

  const [callSync, setCallSync] =
    useState<CallSyncRecord | null>(null);

  useEffect(() => {
    if (!lead?.id) {
      setCallSync(null);
      return;
    }

    const unsubscribe = callSyncService.subscribeLead(
      lead.id,
      (record) => {
        setCallSync(record);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [lead?.id]);

  if (!lead) {
    return null;
  }

  const getSyncStatusText = (): string | null => {
    if (!callSync) {
      return null;
    }

    switch (callSync.status) {
      case 'synced':
        return callSync.hasRecording
          ? '🎙 Recording synced'
          : '📞 Call log synced';

      case 'uploading':
        return (callSync.retryCount || 0) > 0
          ? '☁ Retrying sync...'
          : '☁ Syncing call...';

      case 'pending':
      case 'waiting-for-recording':
        return '⏳ Sync pending...';

      case 'not-connected':
        return '📞 Call not connected';

      case 'failed':
        return (callSync.retryCount || 0) < 3
          ? '☁ Retrying sync...'
          : '⚠ Sync failed';

      default:
        return null;
    }
  };

  const syncStatusText =
    getSyncStatusText();
  const programDetails = [
    ...(Array.isArray(lead.programs) ? lead.programs : []),
    lead.programName,
    ...(Array.isArray(lead.courseNames) ? lead.courseNames : []),
  ]
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(' • ');

  const initials = lead.studentName
    ? lead.studentName
        .trim()
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((item) =>
          item.charAt(0).toUpperCase(),
        )
        .join('')
    : '?';

  return (
    <>
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.92}
        onPress={onPress}
      >
      {/* TOP DETAILS */}
      <View style={styles.topRow}>
        <View style={styles.avatar}>
          <Text
            style={styles.avatarText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            {initials}
          </Text>
        </View>

        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text
              style={styles.name}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {lead.studentName ||
                'Unknown'}
            </Text>

            <View
              style={[
                styles.statusBadge,
                Platform.OS === 'ios' && styles.iosStatusBadge,
              ]}
            >
              <Text
                style={styles.statusText}
                numberOfLines={1}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
              >
                {lead.status || '-'}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <MaterialIcons
              name="mail-outline"
              size={13}
              color="#8B90A0"
            />

            <Text
              style={styles.detailText}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {lead.email || '-'}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <MaterialIcons
              name="phone"
              size={13}
              color="#8B90A0"
            />

            <Text
              style={styles.detailText}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {lead.studentMobile || '-'}
            </Text>
          </View>
        </View>
      </View>

      {/* PROGRAM */}
      <View style={styles.programContainer}>
        <View style={styles.programIcon}>
          <MaterialIcons
            name="school"
            size={14}
            color="#6171F4"
          />
        </View>

        <Text
          style={styles.program}
          numberOfLines={2}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {programDetails || 'No Program'}
        </Text>
      </View>

      {/* OWNER (reporting managers and admins only) */}
      {role !== 'counselor' && !!lead.leadOwner && (
        <View style={styles.ownerRow}>
          <MaterialIcons
            name="person-outline"
            size={13}
            color="#8B90A0"
          />

          <Text
            style={styles.detailText}
            numberOfLines={1}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Owner: {lead.leadOwner}
          </Text>
        </View>
      )}

      {/* EXISTING CALL SYNC */}
      {syncStatusText && (
        <View style={styles.syncStatus}>
          <Text
            style={styles.syncStatusText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            {syncStatusText}
          </Text>
        </View>
      )}

      {/* ACTIONS */}
      <View style={styles.actions}>
        {/* CALL */}
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={() => {
            void startCallWithSimCheck(lead);
          }}
        >
          <View
            style={[
              styles.actionIcon,
              styles.callIcon,
            ]}
          >
            <MaterialIcons
              name="call"
              size={16}
              color="#6171F4"
            />
          </View>

          <Text
            style={styles.actionText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            Call
          </Text>
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        {/* WHATSAPP */}
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={() =>
            navigation.navigate(
              'WhatsAppSend',
              {
                leadId: lead.id,
              },
            )
          }
        >
          <View
            style={[
              styles.actionIcon,
              styles.whatsappIcon,
            ]}
          >
            <FontAwesome
              name="whatsapp"
              size={16}
              color="#20A36B"
            />
          </View>

          <Text
            style={styles.actionText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            WhatsApp
          </Text>
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        {/* SMS */}
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={() =>
            navigation.navigate('SmsSend', {
              leadId: lead.id,
              leadMobile: lead.studentMobile,
              leadName: lead.studentName,
            })
          }
        >
          <View
            style={[
              styles.actionIcon,
              styles.smsIcon,
            ]}
          >
            <MaterialIcons
              name="message"
              size={16}
              color="#596AF0"
            />
          </View>

          <Text
            style={styles.actionText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            SMS
          </Text>
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        {/* EMAIL */}
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={() =>
            navigation.navigate('Email', {
              leadId: lead.id,
              leadEmail: lead.email,
              leadName: lead.studentName,
            })
          }
        >
          <View
            style={[
              styles.actionIcon,
              styles.emailIcon,
            ]}
          >
            <MaterialIcons
              name="email"
              size={16}
              color="#596AF0"
            />
          </View>

          <Text
            style={styles.actionText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          >
            Email
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
    <SimPickerModalComponent />
  </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 13,

    marginHorizontal: 16,
    marginBottom: 10,

    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 9,

    borderWidth: 1,
    borderColor: '#E8EAF0',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 5,

    elevation: 1,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,

    backgroundColor: '#EEF0FF',

    justifyContent: 'center',
    alignItems: 'center',

    marginRight: 11,
  },

  avatarText: {
    color: '#596AF0',
    fontSize: 13,
    fontWeight: '700',
  },

  info: {
    flex: 1,
  },

  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    marginBottom: 5,
  },

  name: {
    flex: 1,

    fontSize: 15,
    fontWeight: '700',
    color: '#242938',

    marginRight: 8,
  },

  statusBadge: {
    maxWidth: 105,

    backgroundColor: '#EEF0FF',

    borderRadius: 10,

    paddingHorizontal: 8,
    paddingVertical: 4,
  },

  iosStatusBadge: {
    flexShrink: 0,
  },

  statusText: {
    color: '#596AF0',

    fontSize: 9,
    fontWeight: '600',
  },

  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',

    marginTop: 2,
  },

  detailText: {
    flex: 1,

    marginLeft: 5,

    color: '#7A7F8E',
    fontSize: 10.5,
  },

  programContainer: {
    flexDirection: 'row',
    alignItems: 'center',

    backgroundColor: '#F8F9FC',

    borderRadius: 8,

    marginTop: 11,

    paddingHorizontal: 9,
    paddingVertical: 7,
  },

  programIcon: {
    width: 23,
    height: 23,
    borderRadius: 6,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginRight: 7,
  },

  program: {
    flex: 1,

    color: '#555B6B',

    fontSize: 10,
    fontWeight: '500',

    lineHeight: 14,
  },

  ownerRow: {
    flexDirection: 'row',
    alignItems: 'center',

    marginTop: 8,
    paddingHorizontal: 2,
  },

  syncStatus: {
    marginTop: 8,

    backgroundColor: '#F8F9FC',

    borderRadius: 7,

    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  syncStatusText: {
    fontSize: 9,
    fontWeight: '500',
    color: '#73798A',
  },

  actions: {
    flexDirection: 'row',
    alignItems: 'center',

    marginTop: 10,

    borderTopWidth: 1,
    borderTopColor: '#EFF0F4',

    paddingTop: 8,
  },

  actionButton: {
    flex: 1,

    justifyContent: 'center',
    alignItems: 'center',

    minHeight: 46,
  },

  actionIcon: {
    width: 24,
    height: 24,

    borderRadius: 7,

    alignItems: 'center',
    justifyContent: 'center',

    marginBottom: 3,
  },

  callIcon: {
    backgroundColor: '#EEF0FF',
  },

  whatsappIcon: {
    backgroundColor: '#EAF8F1',
  },

  smsIcon: {
    backgroundColor: '#EEF0FF',
  },

  emailIcon: {
    backgroundColor: '#EEF0FF',
  },

  editIcon: {
    backgroundColor: '#F3EDFF',
  },

  actionText: {
    color: '#4E5463',

    fontSize: 9.5,
    fontWeight: '600',
  },

  actionDivider: {
    width: 1,
    height: 30,

    backgroundColor: '#ECEEF3',
  },
});
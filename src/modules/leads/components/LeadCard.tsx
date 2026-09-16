import React, {
  useEffect,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import FontAwesome from 'react-native-vector-icons/FontAwesome';

import { useNavigation } from '@react-navigation/native';

import { Lead } from '../types/lead.types';

import {
  leadCallService,
} from '../../calling/services/leadCallService';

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

  const [callSync, setCallSync] =
    useState<CallSyncRecord | null>(null);

  const [remainingSeconds, setRemainingSeconds] =
    useState<number | null>(null);

  useEffect(() => {
    if (!lead) {
      setCallSync(null);
      setRemainingSeconds(null);
      return;
    }

    const updateCallSync = () => {
      const record =
        callSyncService.getByLeadId(
          lead.id,
        );

      setCallSync(record);

      if (record) {
        setRemainingSeconds(
          callSyncService
            .getRecordingWaitRemainingSeconds(
              record.id,
            ),
        );
      } else {
        setRemainingSeconds(null);
      }
    };

    updateCallSync();

    const unsubscribe =
      callSyncService.subscribe(
        updateCallSync,
      );

    const countdownTimer =
      setInterval(() => {
        if (!lead?.id) {
          return;
        }

        const record =
          callSyncService.getByLeadId(
            lead.id,
          );

        if (
          record?.status ===
          'waiting-for-recording'
        ) {
          setRemainingSeconds(
            callSyncService
              .getRecordingWaitRemainingSeconds(
                record.id,
              ),
          );
        } else {
          setRemainingSeconds(null);
        }
      }, 1000);

    return () => {
      unsubscribe();
      clearInterval(countdownTimer);
    };
  }, [lead?.id]);

  if (!lead) {
    return null;
  }

  const getSyncStatusText = ():
    | string
    | null => {
    if (!callSync) {
      return null;
    }

    switch (callSync.status) {
      case 'waiting-for-recording':
        return `🎙 Waiting for recording... ${
          remainingSeconds ?? 0
        }s`;

      case 'not-connected':
        return '📞 Call not connected';

      case 'pending':
        return '🎙 Recording stored • Pending sync';

      case 'uploading':
        return '☁ Uploading...';

      case 'synced':
        return '✅ Recording synced';

      case 'failed':
        return '⚠ Sync failed';

      default:
        return null;
    }
  };

  const syncStatusText =
    getSyncStatusText();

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
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.92}
      onPress={onPress}
    >
      {/* TOP DETAILS */}
      <View style={styles.topRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {initials}
          </Text>
        </View>

        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {lead.studentName ||
                'Unknown'}
            </Text>

            <View style={styles.statusBadge}>
              <Text
                style={styles.statusText}
                numberOfLines={1}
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
        >
          {lead.programs?.length
            ? lead.programs.join(' • ')
            : 'No Program'}
        </Text>
      </View>

      {/* EXISTING CALL SYNC */}
      {syncStatusText && (
        <View style={styles.syncStatus}>
          <Text
            style={styles.syncStatusText}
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
            void leadCallService
              .startCall(lead)
              .catch((error) => {
                console.warn(
                  '[LeadCard] Failed to start call:',
                  error,
                );
              });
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

          <Text style={styles.actionText}>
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

          <Text style={styles.actionText}>
            WhatsApp
          </Text>
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        {/* EDIT */}
        <TouchableOpacity
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={() => {
            // Existing Edit functionality
            // intentionally left exactly as
            // it currently exists in your app.
            //
            // navigation.navigate(
            //   'LeadEdit',
            //   {
            //     id: lead.id,
            //   },
            // );
          }}
        >
          <View
            style={[
              styles.actionIcon,
              styles.editIcon,
            ]}
          >
            <MaterialIcons
              name="edit"
              size={15}
              color="#8B62D9"
            />
          </View>

          <Text style={styles.actionText}>
            Edit
          </Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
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

    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',

    minHeight: 31,
  },

  actionIcon: {
    width: 24,
    height: 24,

    borderRadius: 7,

    alignItems: 'center',
    justifyContent: 'center',

    marginRight: 5,
  },

  callIcon: {
    backgroundColor: '#EEF0FF',
  },

  whatsappIcon: {
    backgroundColor: '#EAF8F1',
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
    height: 22,

    backgroundColor: '#ECEEF3',
  },
});
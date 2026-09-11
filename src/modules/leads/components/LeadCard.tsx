import React, {
  useEffect,
  useState,
} from 'react';

import {
  leadCallService,
} from '../../calling/services/leadCallService';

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

    const countdownTimer = setInterval(() => {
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

  const getSyncStatusText = (): string | null => {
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

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={onPress}
    >
      <View style={styles.topRow}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {lead.studentName?.charAt(0) ?? '?'}
          </Text>
        </View>

        <View style={styles.info}>
          <Text style={styles.name}>
            {lead.studentName || 'Unknown'}
          </Text>

          <Text style={styles.email}>
            {lead.email || '-'}
          </Text>

          <Text style={styles.phone}>
            {lead.studentMobile || '-'}
          </Text>

          <Text style={styles.program}>
            {lead.programs?.length
              ? lead.programs.join(', ')
              : 'No Program'}
          </Text>

          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>
              {lead.status}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.actions}>

        {/* CALL */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => {
            void leadCallService
              .startCall(lead)
              .catch(error => {
                console.warn(
                  '[LeadCard] Failed to start call:',
                  error,
                );
              });
          }}
        >
          <MaterialIcons
            name="call"
            size={18}
            color="#FF8A3D"
          />

          <Text style={styles.actionText}>
            Call
          </Text>
        </TouchableOpacity>

        {/* WHATSAPP */}
        <TouchableOpacity
          style={styles.actionButton}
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
            size={18}
            color="#25D366"
          />

          <Text style={styles.actionText}>
            WhatsApp
          </Text>
        </TouchableOpacity>

        {/* EDIT */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => {
            // later:
            // navigation.navigate(
            //   'LeadEdit',
            //   {
            //     id: lead.id,
            //   },
            // );
          }}
        >
          <MaterialIcons
            name="edit"
            size={18}
            color="#3B82F6"
          />

          <Text style={styles.actionText}>
            Edit
          </Text>
        </TouchableOpacity>
      </View>

      {syncStatusText && (
        <View style={styles.syncStatus}>
          <Text style={styles.syncStatusText}>
            {syncStatusText}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginHorizontal: 12,
    marginBottom: 12,
    elevation: 3,
  },

  topRow: {
    flexDirection: 'row',
  },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FF8A3D',
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },

  info: {
    flex: 1,
    marginLeft: 12,
  },

  name: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },

  email: {
    marginTop: 1,
    color: '#64748B',
    fontSize: 13,
  },

  phone: {
    marginTop: 1,
    color: '#64748B',
    fontSize: 13,
  },

  program: {
    marginTop: 4,
    color: '#64748B',
    fontSize: 13,
  },

  statusBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF4E8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
  },

  statusText: {
    color: '#FF8A3D',
    fontSize: 12,
    fontWeight: '600',
  },

  createdOn: {
    marginTop: 6,
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '500',
  },

  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },

  actionButton: {
    flex: 1,
    height: 50,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
  },

  actionText: {
    fontSize: 11,
    marginTop: 3,
    fontWeight: '600',
    color: '#475569',
  },

  syncStatus: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },

  syncStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
});
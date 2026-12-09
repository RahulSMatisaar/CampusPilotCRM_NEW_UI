import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { FollowUp } from '../../followup/types/followUp.types';
import { useSimCall } from '../../calling/hooks/useSimCall';

interface Props {
  item: FollowUp;
  overdue?: boolean;
  onLeadPress: (item: FollowUp) => void;
}

const formatTime = (value?: string) => {
  if (!value) return '—';
  const [hourText, minuteText] = value.split(':');
  const hour = Number(hourText);
  if (!Number.isFinite(hour)) return value;
  const date = new Date();
  date.setHours(hour, Number(minuteText) || 0, 0, 0);
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};

export default function DashboardFollowUpItem({ item, overdue = false, onLeadPress }: Props) {
  const { startCallWithSimCheck, SimPickerModalComponent } = useSimCall();
  const name = item.lead?.studentName?.trim() || `Lead #${item.leadId}`;
  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={styles.leadInfo}
        onPress={() => onLeadPress(item)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Open lead details for ${name}`}
      >
        <Text style={styles.time}>{overdue ? 'Overdue' : formatTime(item.scheduledTime)}</Text>
        <View style={styles.details}>
          <Text numberOfLines={1} style={styles.name}>{name}</Text>
          <Text numberOfLines={1} style={styles.remark}>{item.lead?.status || item.remark || 'Follow-up'}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Call ${name}`}
        disabled={!item.lead?.studentMobile}
        onPress={() => item.lead?.studentMobile && void startCallWithSimCheck({
          id: String(item.leadId),
          studentName: name,
          studentMobile: item.lead.studentMobile,
        })}
        style={[styles.callButton, !item.lead?.studentMobile && styles.callButtonDisabled]}
        activeOpacity={0.75}
      >
        <MaterialIcons name="call" size={19} color={item.lead?.studentMobile ? '#596AF0' : '#AAB2C2'} />
      </TouchableOpacity>
      <SimPickerModalComponent />
    </View>
  );
}


const styles = StyleSheet.create({
  row: {
    minHeight: 76,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
    gap: 12,
    backgroundColor: '#FFFFFF',
  },

  leadInfo: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  time: {
    width: 58,
    fontSize: 12,
    fontWeight: '600',
    color: '#344DB5',
  },

  details: {
    flex: 1,
    minWidth: 0,
  },

  name: {
    color: '#182238',
    fontSize: 14,
    fontWeight: '700',
  },

  remark: {
    color: '#65738B',
    fontSize: 12,
    marginTop: 4,
  },

  callButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#DCE4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callButtonDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E7EAF0',
  },
});
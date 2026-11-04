import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { FollowUp } from '../../followup/types/followUp.types';
import { isFollowUpDone } from '../../followup/services/followUpApi';

interface Props {
  item: FollowUp;
  busy?: boolean;
  overdue?: boolean;
  onToggle: (item: FollowUp) => void;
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

export default function DashboardFollowUpItem({ item, busy = false, overdue = false, onToggle, onLeadPress }: Props) {
  const done = isFollowUpDone(item);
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
          <Text numberOfLines={1} style={[styles.name, done && styles.doneText]}>{name}</Text>
          <Text numberOfLines={1} style={[styles.remark, done && styles.doneText]}>{item.remark || 'Follow-up'}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: done, disabled: busy }} disabled={busy} onPress={() => onToggle(item)} style={styles.check} activeOpacity={0.7}>
        {busy ? <ActivityIndicator size="small" color="#596AF0" /> : done ? <MaterialIcons name="check-circle" size={27} color="#596AF0" /> : <View style={styles.circle} />}
      </TouchableOpacity>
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

  doneText: {
    color: '#98A2B3',
  },

  check: {
    width: 36,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },

  circle: {
    width: 27,
    height: 27,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    borderRadius: 14,
  },
});
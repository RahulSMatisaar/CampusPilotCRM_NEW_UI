import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View, type TextStyle } from 'react-native';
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
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const getSubtitle = (item: FollowUp): string => {
  const course = item.lead?.preferredCourse?.trim() || item.lead?.programs?.[0]?.trim();
  const status = item.lead?.status?.trim();
  if (course && status) return `${course} · ${status}`;
  if (course) return course;
  return status || item.remark?.trim() || 'Follow-up';
};

const iosTimeStyle: TextStyle | undefined =
  Platform.OS === 'ios' ? { width: 72, fontVariant: ['tabular-nums'] } : undefined;

export default function DashboardFollowUpItem({
  item,
  overdue = false,
  onLeadPress,
}: Props) {
  const { startCallWithSimCheck, SimPickerModalComponent } = useSimCall();
  const name = item.lead?.studentName?.trim() || `Lead #${item.leadId}`;
  const hasPhone = Boolean(item.lead?.studentMobile);

  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={styles.leadInfo}
        onPress={() => onLeadPress(item)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Open lead details for ${name}`}
      >
        <Text
          style={[styles.time, iosTimeStyle, overdue && styles.overdueTime]}
          numberOfLines={1}
          adjustsFontSizeToFit={Platform.OS === 'ios'}
          minimumFontScale={Platform.OS === 'ios' ? 0.85 : undefined}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
        >
          {overdue ? 'Overdue' : formatTime(item.scheduledTime)}
        </Text>
        <View style={styles.details}>
          <Text
            numberOfLines={1}
            style={styles.name}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {name}
          </Text>
          <Text
            numberOfLines={1}
            style={styles.subtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {getSubtitle(item)}
          </Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Call ${name}`}
        disabled={!hasPhone}
        hitSlop={Platform.OS === 'ios' ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined}
        onPress={() =>
          item.lead?.studentMobile &&
          void startCallWithSimCheck({
            id: String(item.leadId),
            studentName: name,
            studentMobile: item.lead.studentMobile,
          })
        }
        style={[styles.callButton, !hasPhone && styles.callButtonDisabled]}
        activeOpacity={0.75}
      >
        <MaterialIcons
          name="call"
          size={19}
          color={hasPhone ? '#16A34A' : '#94A3B8'}
        />
      </TouchableOpacity>
      <SimPickerModalComponent />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 72,
    paddingHorizontal: 14,
    paddingVertical: 11,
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
    width: 64,
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4AA6',
  },
  overdueTime: {
    color: '#DC2626',
  },
  details: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  subtitle: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
  },
  callButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  callButtonDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
});

import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View, type TextStyle } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { TeamMember } from '../../../roles/shared/teamApi';
import { getInitials } from '../../../utils/getInitials';

interface Props {
  members: TeamMember[];
  onSeeTeam: () => void;
  onMemberPress?: (member: TeamMember) => void;
}

const iosMetaStyle: TextStyle | undefined =
  Platform.OS === 'ios' ? { fontVariant: ['tabular-nums'] } : undefined;

export default function TeamTodayCard({
  members,
  onSeeTeam,
  onMemberPress,
}: Props) {
  const preview = members.slice(0, 3);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text
          style={[styles.title, Platform.OS === 'ios' && styles.iosTitle]}
          numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Team today
        </Text>
        <TouchableOpacity
          onPress={onSeeTeam}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
        >
          <Text
            style={styles.link}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            See team
          </Text>
        </TouchableOpacity>
      </View>

      {preview.length ? (
        preview.map(member => (
          <TouchableOpacity
            key={String(member.personId || member.loginId)}
            style={styles.row}
            activeOpacity={0.75}
            disabled={!onMemberPress}
            onPress={() => onMemberPress?.(member)}
          >
            <View style={styles.avatar}>
              <Text
                style={styles.avatarText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
              >
                {getInitials(member.name, '?')}
              </Text>
            </View>
            <View style={styles.info}>
              <Text
                style={styles.name}
                numberOfLines={1}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {member.name}
              </Text>
              <Text
                style={[styles.meta, iosMetaStyle]}
                numberOfLines={1}
                adjustsFontSizeToFit={Platform.OS === 'ios'}
                minimumFontScale={Platform.OS === 'ios' ? 0.85 : undefined}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {member.totalLeads} leads · {member.today} due · {member.overdue} overdue
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color="#94A3B8" />
          </TouchableOpacity>
        ))
      ) : (
        <Text style={styles.empty}>No counsellor activity recorded yet today.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    overflow: 'hidden',
  },
  header: {
    minHeight: 50,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  iosTitle: {
    flex: 1,
    marginRight: 8,
  },
  link: {
    color: '#2F4AA6',
    fontSize: 12.5,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
    gap: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#2F4AA6',
    fontSize: 12,
    fontWeight: '800',
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: '#0F172A',
    fontSize: 13.5,
    fontWeight: '700',
  },
  meta: {
    color: '#64748B',
    fontSize: 11.5,
    marginTop: 2,
  },
  empty: {
    paddingHorizontal: 15,
    paddingBottom: 14,
    color: '#64748B',
    fontSize: 12,
  },
});

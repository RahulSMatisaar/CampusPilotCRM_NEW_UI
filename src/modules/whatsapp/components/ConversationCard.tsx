import React from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import { Lead } from '../../leads/types/lead.types';

interface Props {
  lead: Lead;
  onPress?: () => void;
}

export default function ConversationCard({
  lead,
  onPress,
}: Props) {
  const initial =
    lead.studentName?.charAt(0)?.toUpperCase() || '?';

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={onPress}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {initial}
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {lead.studentName || 'Unknown'}
          </Text>

          {lead.status ? (
            <View style={styles.statusBadge}>
              <Text
                style={styles.statusText}
                numberOfLines={1}
              >
                {lead.status}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.bottomRow}>
          <Text
            style={styles.message}
            numberOfLines={1}
          >
            {lead.studentMobile || '-'}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginBottom: 8,
    minHeight: 68,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEF0F3',
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#16865A',
  },

  content: {
    flex: 1,
    marginLeft: 10,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  name: {
    flex: 1,
    marginRight: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },

  statusBadge: {
    maxWidth: 110,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: '#EEF0FF',
  },

  statusText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#596AF0',
  },

  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },

  message: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    color: '#7B8492',
  },
});
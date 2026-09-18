import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import { WhatsAppConversation } from '../types/whatsapp.types';

interface Props {
  conversation: WhatsAppConversation;
}

export default function ConversationCard({
  conversation,
}: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {conversation.leadName?.charAt(0)?.toUpperCase() || '?'}
        </Text>
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {conversation.leadName}
          </Text>

          <Text style={styles.time}>
            {conversation.time}
          </Text>
        </View>

        <View style={styles.bottomRow}>
          <Text
            style={styles.message}
            numberOfLines={1}
          >
            {conversation.lastMessage}
          </Text>

          {conversation.unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {conversation.unreadCount}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 10,
    minHeight: 76,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEF0F3',
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#16865A',
  },

  content: {
    flex: 1,
    marginLeft: 13,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  name: {
    flex: 1,
    marginRight: 10,
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },

  time: {
    fontSize: 11,
    fontWeight: '500',
    color: '#9CA3AF',
  },

  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
  },

  message: {
    flex: 1,
    marginRight: 8,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#7B8492',
  },

  badge: {
    minWidth: 23,
    height: 23,
    paddingHorizontal: 6,
    borderRadius: 12,
    backgroundColor: '#25D366',
    alignItems: 'center',
    justifyContent: 'center',
  },

  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
});
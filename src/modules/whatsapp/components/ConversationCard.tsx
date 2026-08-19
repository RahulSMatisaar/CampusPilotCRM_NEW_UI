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
      <View style={styles.row}>
        <Text style={styles.name}>
          {conversation.leadName}
        </Text>

        <Text style={styles.time}>
          {conversation.time}
        </Text>
      </View>

      <Text style={styles.message}>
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
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginBottom: 10,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  name: {
    fontWeight: '700',
  },

  time: {
    color: '#6B7280',
  },

  message: {
    marginTop: 8,
    color: '#6B7280',
  },

  badge: {
    alignSelf: 'flex-end',
    marginTop: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#25D366',
    justifyContent: 'center',
    alignItems: 'center',
  },

  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
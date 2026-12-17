
import React from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { NotificationItemData } from '../types/notification.types';

type Props = {
  item: NotificationItemData;
};

const ICONS: Record<
  NotificationItemData['kind'],
  keyof typeof MaterialIcons.glyphMap
> = {
  followUp: 'calendar-today',
  whatsapp: 'chat-bubble-outline',
  lead: 'person-add-alt',
  other: 'notifications-none',
};

const ICON_BACKGROUNDS: Record<
  NotificationItemData['kind'],
  string
> = {
  followUp: '#EEF2FF',
  whatsapp: '#EEF2FF',
  lead: '#F0F2F7',
  other: '#F0F2F7',
};

export default function NotificationItem({ item }: Props) {
  const isIos = Platform.OS === 'ios';
  const iosMaxFont = isIos ? 1.25 : undefined;
  const iosSmallMaxFont = isIos ? 1.2 : undefined;

  return (
    <View
      style={[
        styles.card,
        !item.isRead && styles.unreadCard,
      ]}
    >
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: ICON_BACKGROUNDS[item.kind] },
        ]}
      >
        <MaterialIcons
          name={ICONS[item.kind]}
          size={17}
          color="#5268C9"
        />
      </View>

      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            style={[
              styles.title,
              !item.isRead && styles.unreadTitle,
            ]}
            numberOfLines={2}
            maxFontSizeMultiplier={iosMaxFont}
          >
            {item.title}
          </Text>

          <Text
            style={[styles.time, isIos && styles.iosTabular]}
            maxFontSizeMultiplier={iosSmallMaxFont}
          >
            {item.timeLabel}
          </Text>
        </View>

        <Text
          style={styles.message}
          numberOfLines={2}
          maxFontSizeMultiplier={iosMaxFont}
        >
          {item.message}
        </Text>
      </View>

      {!item.isRead && (
        <View style={styles.unreadDot} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6EAF2',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 9,
    marginBottom: 7,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.05,
          shadowRadius: 3,
        }
      : null),
  },

  unreadCard: {
    borderColor: '#E0E6F5',
  },

  iconContainer: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  content: {
    flex: 1,
    minWidth: 0,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
  },

  title: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
    color: '#344054',
  },

  unreadTitle: {
    fontWeight: '700',
    color: '#202B40',
  },

  time: {
    fontSize: 10,
    color: '#8A93A5',
    marginTop: 3,
  },

  iosTabular: {
    fontVariant: ['tabular-nums'],
  },

  message: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 15,
    color: '#667085',
  },

  unreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#344DB5',
    marginLeft: 5,
    marginTop: 6,
  },
});

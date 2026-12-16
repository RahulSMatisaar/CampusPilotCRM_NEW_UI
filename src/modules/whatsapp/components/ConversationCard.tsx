import React from 'react';

import {
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { Lead } from '../../leads/types/lead.types';

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;
const iosEditHitSlop = isIos ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined;

interface Props {
  lead: Lead;
  onPress?: () => void;
  onEdit?: () => void;
}

export default function ConversationCard({
  lead,
  onPress,
  onEdit,
}: Props) {
  const initial =
    lead.studentName?.charAt(0)?.toUpperCase() || '?';

  return (
    <View style={[styles.card, isIos && styles.iosCardShadow]}>
      <TouchableOpacity
        style={styles.mainAction}
        activeOpacity={0.85}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Send WhatsApp message to ${lead.studentName || 'lead'}`}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText} maxFontSizeMultiplier={iosMaxFont}>
            {initial}
          </Text>
        </View>

        <View style={styles.content}>
          <View style={styles.topRow}>
            <Text
              style={[styles.name, isIos && styles.minWidthZero]}
              numberOfLines={1}
              maxFontSizeMultiplier={iosMaxFont}
            >
              {lead.studentName || 'Unknown'}
            </Text>

            {lead.status ? (
              <View style={[styles.statusBadge, isIos && styles.flexShrinkZero]}>
                <Text
                  style={styles.statusText}
                  numberOfLines={1}
                  maxFontSizeMultiplier={iosSmallMaxFont}
                >
                  {lead.status}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.bottomRow}>
            <Text
              style={[styles.message, isIos && styles.tabularNums]}
              numberOfLines={1}
              maxFontSizeMultiplier={iosMaxFont}
            >
              {lead.studentMobile || '-'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>

      {onEdit ? (
        <TouchableOpacity
          style={styles.editButton}
          activeOpacity={0.75}
          hitSlop={iosEditHitSlop}
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={`Edit ${lead.studentName || 'lead'} details and saved phone number`}
        >
          <MaterialIcons
            name="edit"
            size={18}
            color="#596AF0"
          />
        </TouchableOpacity>
      ) : null}
    </View>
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

  mainAction: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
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
    minWidth: 0,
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

  editButton: {
    width: 38,
    height: 38,
    marginLeft: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F3FF',
  },

  minWidthZero: {
    minWidth: 0,
  },

  flexShrinkZero: {
    flexShrink: 0,
  },

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },

  iosCardShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
});

import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

interface Props {
  onQuickAdd: () => void;
  onFullEnquiry: () => void;
  bottomOffset?: number;
}

export default function AddLeadFabMenu({
  onQuickAdd,
  onFullEnquiry,
  bottomOffset = 16,
}: Props) {
  const [open, setOpen] = useState(false);

  const handleAction = (cb: () => void) => {
    setOpen(false);
    cb();
  };

  return (
    <>
      {open ? (
        <Pressable
          style={styles.backdrop}
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close add lead menu"
        />
      ) : null}

      <View style={[styles.container, { bottom: bottomOffset }]} pointerEvents="box-none">
        {open ? (
          <View style={styles.optionsList}>
            <TouchableOpacity
              style={styles.optionRow}
              activeOpacity={0.85}
              onPress={() => handleAction(onFullEnquiry)}
              accessibilityRole="button"
              accessibilityLabel="Add lead Full enquiry form"
            >
              <View style={styles.labelCard}>
                <Text
                  style={styles.optionTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Add lead
                </Text>
                <Text
                  style={styles.optionSubtitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Full enquiry form
                </Text>
              </View>
              <View style={styles.iconTile}>
                <MaterialCommunityIcons
                  name="clipboard-text-outline"
                  size={22}
                  color="#2F4AA6"
                />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.optionRow}
              activeOpacity={0.85}
              onPress={() => handleAction(onQuickAdd)}
              accessibilityRole="button"
              accessibilityLabel="Quick add Name, mobile, course"
            >
              <View style={styles.labelCard}>
                <Text
                  style={styles.optionTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Quick add
                </Text>
                <Text
                  style={styles.optionSubtitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Name, mobile, course
                </Text>
              </View>
              <View style={styles.iconTile}>
                <Ionicons name="flash-outline" size={22} color="#2F4AA6" />
              </View>
            </TouchableOpacity>
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          onPress={() => setOpen(prev => !prev)}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Close add lead options' : 'Open add lead options'}
        >
          <Ionicons name={open ? 'close' : 'add'} size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.24)',
    zIndex: 10,
  },
  container: {
    position: 'absolute',
    right: 16,
    alignItems: 'flex-end',
    gap: 12,
    zIndex: 20,
  },
  optionsList: {
    alignItems: 'flex-end',
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  labelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 6,
  },
  optionTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  optionSubtitle: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 1,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 6,
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#2F4AA6',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
});

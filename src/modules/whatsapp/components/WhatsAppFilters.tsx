import React from 'react';
import {
  Platform,
  View,
  Text,
  StyleSheet,
} from 'react-native';

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;

export default function WhatsAppFilters() {
  return (
    <View style={styles.container}>
      <View style={[styles.filterCard, isIos && styles.iosCardShadow]}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText} maxFontSizeMultiplier={iosMaxFont}>✓</Text>
        </View>

        <View style={[styles.textContainer, isIos && styles.minWidthZero]}>
          <Text style={styles.title} maxFontSizeMultiplier={iosMaxFont}>
            All Conversations
          </Text>

          <Text style={styles.subtitle} maxFontSizeMultiplier={iosSmallMaxFont}>
            View all WhatsApp conversations
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F5F6FA',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 4,
  },

  filterCard: {
    backgroundColor: '#FFFFFF',
    minHeight: 50,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EEF0F3',
  },

  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  iconText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16865A',
  },

  textContainer: {
    marginLeft: 9,
    flex: 1,
  },

  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937',
  },

  subtitle: {
    marginTop: 1,
    fontSize: 10,
    color: '#8A93A1',
  },

  minWidthZero: {
    minWidth: 0,
  },

  iosCardShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
});
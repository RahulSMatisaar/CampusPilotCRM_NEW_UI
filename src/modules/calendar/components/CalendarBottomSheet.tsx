import React, { memo } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import CalendarGrid from './CalendarGrid';
import CalendarHeader from './CalendarHeader';
import QuickDateRanges from './QuickDateRanges';
import { CalendarBottomSheetProps } from '../types/calendar.types';

const CalendarBottomSheet = ({
  visible,
  currentMonth,
  selectedDate,
  selectedRange,
  selectedRangeId,
  events = [],
  onClose,
  onApply,
  onSelectDate,
  onSelectRange,
  onPreviousMonth,
  onNextMonth,
  onToday,
}: CalendarBottomSheetProps) => {
  const insets = useSafeAreaInsets();
  const isIos = Platform.OS === 'ios';
  const iosMaxFont = isIos ? 1.25 : undefined;
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      presentationStyle={isIos ? 'overFullScreen' : undefined}
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
      />

      <SafeAreaView
        edges={['bottom']}
        style={[
          styles.sheet,
          isIos
            ? styles.iosSheet
            : { paddingBottom: Math.max(insets.bottom, 16) + 16 },
        ]}
      >
<View style={styles.handle} />

<ScrollView
  bounces={false}
  showsVerticalScrollIndicator={false}
  contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
  keyboardShouldPersistTaps={isIos ? 'handled' : undefined}
  contentContainerStyle={styles.content}
>
  <CalendarHeader
    currentMonth={currentMonth}
    onPreviousMonth={onPreviousMonth}
    onNextMonth={onNextMonth}
    onToday={onToday}
  />

  <QuickDateRanges
    selectedRangeId={selectedRangeId}
    onSelectRange={onSelectRange}
  />

  <CalendarGrid
    currentMonth={currentMonth}
    selectedDate={selectedDate}
    selectedRange={selectedRange}
    events={events}
    onSelectDate={onSelectDate}
  />

  <View style={styles.footer}>
    <Pressable
      style={styles.cancelButton}
      accessibilityRole={isIos ? 'button' : undefined}
      onPress={onClose}
    >
      <Text
        style={styles.cancelText}
        maxFontSizeMultiplier={iosMaxFont}
      >
        Cancel
      </Text>
    </Pressable>

    <Pressable
      style={styles.applyButton}
      accessibilityRole={isIos ? 'button' : undefined}
      onPress={onApply}
    >
      <Text
        style={styles.applyText}
        maxFontSizeMultiplier={iosMaxFont}
      >
        Apply
      </Text>
    </Pressable>
  </View>
</ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

export default memo(CalendarBottomSheet);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },

  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  iosSheet: {
    paddingBottom: 16,
    maxHeight: '88%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
  },
  content: {
  paddingBottom: 8,
},

  handle: {
    width: 48,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 12,
  },

  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
    marginTop: 12,
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    marginRight: 8,
  },

  applyButton: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#2563EB',
    marginLeft: 8,
  },

  cancelText: {
    color: '#374151',
    fontWeight: '600',
    fontSize: 15,
  },

  applyText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
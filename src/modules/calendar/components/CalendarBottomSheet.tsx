import React, { memo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import CalendarGrid from './CalendarGrid';
import CalendarHeader from './CalendarHeader';
import QuickDateRanges from './QuickDateRanges';
import { ScrollView } from 'react-native';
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
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
      />

      <SafeAreaView
        edges={['bottom']}
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
      >
<View style={styles.handle} />

<ScrollView
  bounces={false}
  showsVerticalScrollIndicator={false}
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
      onPress={onClose}
    >
      <Text style={styles.cancelText}>
        Cancel
      </Text>
    </Pressable>

    <Pressable
      style={styles.applyButton}
      onPress={onApply}
    >
      <Text style={styles.applyText}>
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
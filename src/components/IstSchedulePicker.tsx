import React, { useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomBarInset } from '../navigation/useBottomBarInset';
import {
  formatIstDateKey,
  formatIstTime,
  getCurrentIstSelection,
  type IstDateTimeSelection,
} from '../utils/istSchedulingTime';

type Props = {
  visible: boolean;
  initialDateKey: string;
  initialTime: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (selection: IstDateTimeSelection) => void;
};

type CalendarDay = { key: string; day: number; inMonth: boolean };
const BLUE = '#344DB5';
const isIos = Platform.OS === 'ios';
const iosTabularStyle: TextStyle | undefined = isIos
  ? { fontVariant: ['tabular-nums'] }
  : undefined;
const iosCloseHitSlop = isIos ? { top: 11, bottom: 11, left: 11, right: 11 } : undefined;
const iosNavHitSlop = isIos ? { top: 10, bottom: 10, left: 10, right: 10 } : undefined;
const pad2 = (value: number) => String(value).padStart(2, '0');

const getMonthKey = (dateKey: string) => `${dateKey.slice(0, 7)}-01`;
const shiftMonth = (monthKey: string, delta: number) => {
  const [year, month] = monthKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-01`;
};
const buildCalendarDays = (monthKey: string): CalendarDay[] => {
  const [year, month] = monthKey.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const mondayOffset = (first.getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => {
    const dayDate = new Date(Date.UTC(year, month - 1, 1 - mondayOffset + index));
    return {
      key: `${dayDate.getUTCFullYear()}-${pad2(dayDate.getUTCMonth() + 1)}-${pad2(dayDate.getUTCDate())}`,
      day: dayDate.getUTCDate(),
      inMonth: dayDate.getUTCMonth() === month - 1,
    };
  });
};

export default function IstSchedulePicker({
  visible,
  initialDateKey,
  initialTime,
  busy = false,
  onCancel,
  onConfirm,
}: Props) {
  const insets = useSafeAreaInsets();
  const bottomInset = useBottomBarInset();
  const sheetBottomPadding = Math.max(bottomInset, 12) + 16;
  const iosSheetBackdropPadding = isIos
    ? { paddingTop: Math.max(insets.top, 12) }
    : undefined;
  const iosPickerBackdropPadding = isIos
    ? {
        paddingTop: Math.max(insets.top, 18),
        paddingBottom: Math.max(insets.bottom, 18),
      }
    : { paddingBottom: Math.max(bottomInset, 18) };
  const iosMaxFont = isIos ? 1.25 : undefined;
  const fallback = getCurrentIstSelection();
  const [dateKey, setDateKey] = useState(initialDateKey || fallback.dateKey);
  const [time, setTime] = useState(initialTime || fallback.time);
  const [monthKey, setMonthKey] = useState(getMonthKey(initialDateKey || fallback.dateKey));
  const [subPicker, setSubPicker] = useState<'date' | 'time' | null>(null);
  const [pickerHour, setPickerHour] = useState(11);
  const [pickerMinute, setPickerMinute] = useState(30);
  const [pickerPeriod, setPickerPeriod] = useState<'AM' | 'PM'>('AM');

  useEffect(() => {
    if (!visible) return;
    if (isIos) Keyboard.dismiss();
    const current = getCurrentIstSelection();
    const nextDate = initialDateKey || current.dateKey;
    const nextTime = initialTime || current.time;
    setDateKey(nextDate);
    setTime(nextTime);
    setMonthKey(getMonthKey(nextDate));
    setSubPicker(null);
  }, [visible, initialDateKey, initialTime]);

  const days = useMemo(() => buildCalendarDays(monthKey), [monthKey]);
  const monthLabel = formatIstDateKey(monthKey, { month: 'long', year: 'numeric' });
  const todayKey = getCurrentIstSelection().dateKey;

  const openDatePicker = () => {
    if (isIos) Keyboard.dismiss();
    setSubPicker('date');
  };

  const openTimePicker = () => {
    if (isIos) Keyboard.dismiss();
    const [hour24 = 11, minute = 30] = time.split(':').map(Number);
    setPickerHour(hour24 % 12 || 12);
    setPickerMinute(minute);
    setPickerPeriod(hour24 >= 12 ? 'PM' : 'AM');
    setSubPicker('time');
  };

  const confirmTime = () => {
    const hour24 = (pickerHour % 12) + (pickerPeriod === 'PM' ? 12 : 0);
    setTime(`${pad2(hour24)}:${pad2(pickerMinute)}`);
    setSubPicker(null);
  };

  const datePickerOverlay = (
    <View style={[styles.pickerBackdrop, iosPickerBackdropPadding, isIos && styles.inlineModalLayer]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setSubPicker(null)} />
      <View style={styles.pickerCard}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title} maxFontSizeMultiplier={iosMaxFont}>Select date</Text>
            <Text style={[styles.subtitle, iosTabularStyle]} maxFontSizeMultiplier={iosMaxFont}>{formatIstDateKey(dateKey)}</Text>
          </View>
          <TouchableOpacity
            onPress={() => setSubPicker(null)}
            hitSlop={iosCloseHitSlop}
            accessibilityRole={isIos ? 'button' : undefined}
            accessibilityLabel={isIos ? 'Close date picker' : undefined}
          >
            <MaterialIcons name="close" size={22} color="#667085" />
          </TouchableOpacity>
        </View>
        <View style={styles.monthHeader}>
          <TouchableOpacity
            onPress={() => setMonthKey(shiftMonth(monthKey, -1))}
            hitSlop={iosNavHitSlop}
            accessibilityRole={isIos ? 'button' : undefined}
            accessibilityLabel="Previous month"
          >
            <MaterialIcons name="chevron-left" size={24} color={BLUE} />
          </TouchableOpacity>
          <Text style={styles.monthText} maxFontSizeMultiplier={iosMaxFont}>{monthLabel}</Text>
          <TouchableOpacity
            onPress={() => setMonthKey(shiftMonth(monthKey, 1))}
            hitSlop={iosNavHitSlop}
            accessibilityRole={isIos ? 'button' : undefined}
            accessibilityLabel="Next month"
          >
            <MaterialIcons name="chevron-right" size={24} color={BLUE} />
          </TouchableOpacity>
        </View>
        <View style={styles.calendarGrid}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((weekday, index) => (
            <Text key={`${weekday}-${index}`} style={styles.weekday} maxFontSizeMultiplier={isIos ? 1.15 : undefined}>{weekday}</Text>
          ))}
          {days.map((day, index) => {
            const selected = day.key === dateKey;
            const past = day.key < todayKey;
            return (
              <TouchableOpacity
                key={`${day.key}-${index}`}
                accessibilityRole={isIos ? 'button' : undefined}
                accessibilityState={isIos ? { selected, disabled: past } : undefined}
                style={[styles.calendarDay, selected && styles.calendarDaySelected, past && styles.calendarDayDisabled]}
                disabled={past}
                onPress={() => {
                  setDateKey(day.key);
                  if (!day.inMonth) setMonthKey(getMonthKey(day.key));
                  setSubPicker(null);
                }}
              >
                <Text
                  style={[styles.calendarDayText, iosTabularStyle, !day.inMonth && styles.outsideDay, selected && styles.calendarDaySelectedText]}
                  maxFontSizeMultiplier={isIos ? 1.2 : undefined}
                >
                  {day.day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.confirmButton}
            accessibilityRole={isIos ? 'button' : undefined}
            onPress={() => setSubPicker(null)}
          >
            <Text style={styles.confirmText} maxFontSizeMultiplier={iosMaxFont}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const timePickerOverlay = (
    <View style={[styles.pickerBackdrop, iosPickerBackdropPadding, isIos && styles.inlineModalLayer]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setSubPicker(null)} />
      <View style={styles.pickerCard}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title} maxFontSizeMultiplier={iosMaxFont}>Select time</Text>
            <Text style={styles.subtitle} maxFontSizeMultiplier={iosMaxFont}>Choose hour, minute and period (IST)</Text>
          </View>
          <TouchableOpacity
            onPress={() => setSubPicker(null)}
            hitSlop={iosCloseHitSlop}
            accessibilityRole={isIos ? 'button' : undefined}
            accessibilityLabel={isIos ? 'Close time picker' : undefined}
          >
            <MaterialIcons name="close" size={22} color="#667085" />
          </TouchableOpacity>
        </View>
        <View style={styles.clockColumns}>
          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={isIos ? 1.2 : undefined}>HOUR</Text>
            <ScrollView
              style={styles.clockColumn}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map(hour => (
                <TouchableOpacity
                  key={hour}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={isIos ? { selected: pickerHour === hour } : undefined}
                  style={[styles.clockOption, pickerHour === hour && styles.clockOptionActive]}
                  onPress={() => setPickerHour(hour)}
                >
                  <Text
                    style={[styles.clockOptionText, iosTabularStyle, pickerHour === hour && styles.clockOptionTextActive]}
                    maxFontSizeMultiplier={isIos ? 1.2 : undefined}
                  >
                    {String(hour).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={isIos ? 1.2 : undefined}>MIN</Text>
            <ScrollView
              style={styles.clockColumn}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
            >
              {Array.from({ length: 60 }, (_, minute) => (
                <TouchableOpacity
                  key={minute}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={isIos ? { selected: pickerMinute === minute } : undefined}
                  style={[styles.clockOption, pickerMinute === minute && styles.clockOptionActive]}
                  onPress={() => setPickerMinute(minute)}
                >
                  <Text
                    style={[styles.clockOptionText, iosTabularStyle, pickerMinute === minute && styles.clockOptionTextActive]}
                    maxFontSizeMultiplier={isIos ? 1.2 : undefined}
                  >
                    {String(minute).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={isIos ? 1.2 : undefined}>PERIOD</Text>
            <View style={styles.periodOptions}>
              {(['AM', 'PM'] as const).map(period => (
                <TouchableOpacity
                  key={period}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={isIos ? { selected: pickerPeriod === period } : undefined}
                  style={[styles.clockOption, pickerPeriod === period && styles.clockOptionActive]}
                  onPress={() => setPickerPeriod(period)}
                >
                  <Text
                    style={[styles.clockOptionText, pickerPeriod === period && styles.clockOptionTextActive]}
                    maxFontSizeMultiplier={isIos ? 1.2 : undefined}
                  >
                    {period}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.cancelButton}
            accessibilityRole={isIos ? 'button' : undefined}
            onPress={() => setSubPicker(null)}
          >
            <Text style={styles.cancelText} maxFontSizeMultiplier={iosMaxFont}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.confirmButton}
            accessibilityRole={isIos ? 'button' : undefined}
            onPress={confirmTime}
          >
            <Text style={styles.confirmText} maxFontSizeMultiplier={iosMaxFont}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        presentationStyle={isIos ? 'overFullScreen' : undefined}
        onRequestClose={() => (isIos && subPicker ? setSubPicker(null) : onCancel())}
      >
        <View style={[styles.backdrop, iosSheetBackdropPadding]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
          <View style={[styles.sheet, { paddingBottom: sheetBottomPadding }]}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title} maxFontSizeMultiplier={iosMaxFont}>Schedule message</Text>
                <Text style={styles.subtitle} maxFontSizeMultiplier={iosMaxFont}>Date and time are shown in IST</Text>
              </View>
              <TouchableOpacity
                onPress={onCancel}
                hitSlop={iosCloseHitSlop}
                accessibilityRole={isIos ? 'button' : undefined}
                accessibilityLabel="Close schedule picker"
              >
                <MaterialIcons name="close" size={22} color="#667085" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel} maxFontSizeMultiplier={iosMaxFont}>Date</Text>
            <TouchableOpacity
              style={styles.selectField}
              onPress={openDatePicker}
              disabled={busy}
              accessibilityRole={isIos ? 'button' : undefined}
            >
              <Text
                style={[styles.selectText, isIos && styles.iosSelectText, iosTabularStyle]}
                numberOfLines={isIos ? 1 : undefined}
                maxFontSizeMultiplier={iosMaxFont}
              >
                {formatIstDateKey(dateKey)}
              </Text>
              <MaterialIcons name="calendar-today" size={18} color={BLUE} />
            </TouchableOpacity>

            <Text style={[styles.fieldLabel, styles.timeFieldLabel]} maxFontSizeMultiplier={iosMaxFont}>Time</Text>
            <TouchableOpacity
              style={styles.selectField}
              onPress={openTimePicker}
              disabled={busy}
              accessibilityRole={isIos ? 'button' : undefined}
            >
              <Text
                style={[styles.selectText, isIos && styles.iosSelectText, iosTabularStyle]}
                numberOfLines={isIos ? 1 : undefined}
                maxFontSizeMultiplier={iosMaxFont}
              >
                {formatIstTime(time)}
              </Text>
              <MaterialIcons name="schedule" size={18} color={BLUE} />
            </TouchableOpacity>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onCancel}
                disabled={busy}
                accessibilityRole={isIos ? 'button' : undefined}
              >
                <Text style={styles.cancelText} maxFontSizeMultiplier={iosMaxFont}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, busy && styles.disabledButton]}
                onPress={() => onConfirm({ dateKey, time })}
                disabled={busy}
                accessibilityRole={isIos ? 'button' : undefined}
                accessibilityState={isIos ? { disabled: busy } : undefined}
              >
                <Text style={styles.confirmText} maxFontSizeMultiplier={iosMaxFont}>{busy ? 'Scheduling…' : 'Schedule'}</Text>
              </TouchableOpacity>
            </View>
          </View>
          {isIos && subPicker === 'date' ? datePickerOverlay : null}
          {isIos && subPicker === 'time' ? timePickerOverlay : null}
        </View>
      </Modal>

      {!isIos && (
        <Modal visible={visible && subPicker === 'date'} transparent animationType="fade" onRequestClose={() => setSubPicker(null)}>
          {datePickerOverlay}
        </Modal>
      )}

      {!isIos && (
        <Modal visible={visible && subPicker === 'time'} transparent animationType="fade" onRequestClose={() => setSubPicker(null)}>
          {timePickerOverlay}
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(16,24,40,0.42)' },
  inlineModalLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 40 },
  pickerBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18, backgroundColor: 'rgba(16,24,40,0.42)' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 26,
    ...(isIos
      ? {
          maxHeight: '90%',
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.14,
          shadowRadius: 12,
        }
      : null),
  },
  pickerCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    elevation: 12,
    ...(isIos
      ? {
          maxHeight: '100%',
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.16,
          shadowRadius: 18,
        }
      : null),
  },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 3, backgroundColor: '#D0D5DD', marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  headerText: { flex: 1, marginRight: 12, ...(isIos ? { minWidth: 0 } : null) },
  title: { fontSize: 18, fontWeight: '800', color: '#172033' },
  subtitle: { marginTop: 3, fontSize: 12, color: '#7B8498' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#475467', marginBottom: 7 },
  timeFieldLabel: { marginTop: 16 },
  selectField: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D9E0F5', backgroundColor: '#F8FAFF', paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText: { fontSize: 14, color: '#253047', fontWeight: '700' },
  iosSelectText: { flex: 1, marginRight: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 20 },
  cancelButton: { minWidth: 92, height: 44, borderRadius: 11, borderWidth: 1, borderColor: '#D0D5DD', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  cancelText: { color: '#475467', fontSize: 13, fontWeight: '700' },
  confirmButton: { minWidth: 110, height: 44, borderRadius: 11, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  confirmText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  disabledButton: { opacity: 0.65 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 },
  monthText: { color: BLUE, fontSize: 14, fontWeight: '800' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: '14.285%', textAlign: 'center', color: BLUE, fontSize: 10, fontWeight: '800', paddingVertical: 6 },
  calendarDay: { width: '14.285%', height: isIos ? 44 : 38, alignItems: 'center', justifyContent: 'center', borderRadius: isIos ? 22 : 19, marginVertical: 1 },
  calendarDaySelected: { backgroundColor: BLUE },
  calendarDayDisabled: { opacity: 0.35 },
  calendarDayText: { color: '#344054', fontSize: 12 },
  outsideDay: { color: '#B8C3DF' },
  calendarDaySelectedText: { color: '#FFFFFF', fontWeight: '800' },
  clockColumns: { flexDirection: 'row', gap: 10, justifyContent: 'center', marginTop: 6 },
  clockColumnWrap: { flex: 1, alignItems: 'center' },
  clockColumnLabel: { color: '#7B8498', fontSize: 9, fontWeight: '800', marginBottom: 6 },
  clockColumn: { height: isIos ? 200 : 190, width: '100%' },
  clockOption: { height: isIos ? 44 : 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 4, backgroundColor: '#F4F6FB' },
  clockOptionActive: { backgroundColor: BLUE },
  clockOptionText: { color: '#344054', fontSize: 13, fontWeight: '700' },
  clockOptionTextActive: { color: '#FFFFFF' },
  periodOptions: { width: '100%', gap: 8, paddingTop: 18 },
});

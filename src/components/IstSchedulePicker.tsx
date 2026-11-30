import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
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
  const bottomInset = useBottomBarInset();
  const sheetBottomPadding = Math.max(bottomInset, 12) + 16;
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

  const openTimePicker = () => {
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

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
          <View style={[styles.sheet, { paddingBottom: sheetBottomPadding }]}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>Schedule message</Text>
                <Text style={styles.subtitle}>Date and time are shown in IST</Text>
              </View>
              <TouchableOpacity onPress={onCancel} accessibilityLabel="Close schedule picker">
                <MaterialIcons name="close" size={22} color="#667085" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Date</Text>
            <TouchableOpacity style={styles.selectField} onPress={() => setSubPicker('date')} disabled={busy}>
              <Text style={styles.selectText}>{formatIstDateKey(dateKey)}</Text>
              <MaterialIcons name="calendar-today" size={18} color={BLUE} />
            </TouchableOpacity>

            <Text style={[styles.fieldLabel, styles.timeFieldLabel]}>Time</Text>
            <TouchableOpacity style={styles.selectField} onPress={openTimePicker} disabled={busy}>
              <Text style={styles.selectText}>{formatIstTime(time)}</Text>
              <MaterialIcons name="schedule" size={18} color={BLUE} />
            </TouchableOpacity>

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={onCancel} disabled={busy}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, busy && styles.disabledButton]}
                onPress={() => onConfirm({ dateKey, time })}
                disabled={busy}
              >
                <Text style={styles.confirmText}>{busy ? 'Scheduling…' : 'Schedule'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={visible && subPicker === 'date'} transparent animationType="fade" onRequestClose={() => setSubPicker(null)}>
        <View style={[styles.pickerBackdrop, { paddingBottom: Math.max(bottomInset, 18) }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSubPicker(null)} />
          <View style={styles.pickerCard}>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>Select date</Text>
                <Text style={styles.subtitle}>{formatIstDateKey(dateKey)}</Text>
              </View>
              <TouchableOpacity onPress={() => setSubPicker(null)}>
                <MaterialIcons name="close" size={22} color="#667085" />
              </TouchableOpacity>
            </View>
            <View style={styles.monthHeader}>
              <TouchableOpacity onPress={() => setMonthKey(shiftMonth(monthKey, -1))} accessibilityLabel="Previous month">
                <MaterialIcons name="chevron-left" size={24} color={BLUE} />
              </TouchableOpacity>
              <Text style={styles.monthText}>{monthLabel}</Text>
              <TouchableOpacity onPress={() => setMonthKey(shiftMonth(monthKey, 1))} accessibilityLabel="Next month">
                <MaterialIcons name="chevron-right" size={24} color={BLUE} />
              </TouchableOpacity>
            </View>
            <View style={styles.calendarGrid}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((weekday, index) => (
                <Text key={`${weekday}-${index}`} style={styles.weekday}>{weekday}</Text>
              ))}
              {days.map((day, index) => {
                const selected = day.key === dateKey;
                const past = day.key < todayKey;
                return (
                  <TouchableOpacity
                    key={`${day.key}-${index}`}
                    style={[styles.calendarDay, selected && styles.calendarDaySelected, past && styles.calendarDayDisabled]}
                    disabled={past}
                    onPress={() => {
                      setDateKey(day.key);
                      if (!day.inMonth) setMonthKey(getMonthKey(day.key));
                      setSubPicker(null);
                    }}
                  >
                    <Text style={[styles.calendarDayText, !day.inMonth && styles.outsideDay, selected && styles.calendarDaySelectedText]}>
                      {day.day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.confirmButton} onPress={() => setSubPicker(null)}>
                <Text style={styles.confirmText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={visible && subPicker === 'time'} transparent animationType="fade" onRequestClose={() => setSubPicker(null)}>
        <View style={[styles.pickerBackdrop, { paddingBottom: Math.max(bottomInset, 18) }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSubPicker(null)} />
          <View style={styles.pickerCard}>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>Select time</Text>
                <Text style={styles.subtitle}>Choose hour, minute and period (IST)</Text>
              </View>
              <TouchableOpacity onPress={() => setSubPicker(null)}>
                <MaterialIcons name="close" size={22} color="#667085" />
              </TouchableOpacity>
            </View>
            <View style={styles.clockColumns}>
              <View style={styles.clockColumnWrap}>
                <Text style={styles.clockColumnLabel}>HOUR</Text>
                <ScrollView style={styles.clockColumn} showsVerticalScrollIndicator={false}>
                  {Array.from({ length: 12 }, (_, index) => index + 1).map(hour => (
                    <TouchableOpacity key={hour} style={[styles.clockOption, pickerHour === hour && styles.clockOptionActive]} onPress={() => setPickerHour(hour)}>
                      <Text style={[styles.clockOptionText, pickerHour === hour && styles.clockOptionTextActive]}>{String(hour).padStart(2, '0')}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
              <View style={styles.clockColumnWrap}>
                <Text style={styles.clockColumnLabel}>MIN</Text>
                <ScrollView style={styles.clockColumn} showsVerticalScrollIndicator={false}>
                  {Array.from({ length: 60 }, (_, minute) => (
                    <TouchableOpacity key={minute} style={[styles.clockOption, pickerMinute === minute && styles.clockOptionActive]} onPress={() => setPickerMinute(minute)}>
                      <Text style={[styles.clockOptionText, pickerMinute === minute && styles.clockOptionTextActive]}>{String(minute).padStart(2, '0')}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
              <View style={styles.clockColumnWrap}>
                <Text style={styles.clockColumnLabel}>PERIOD</Text>
                <View style={styles.periodOptions}>
                  {(['AM', 'PM'] as const).map(period => (
                    <TouchableOpacity key={period} style={[styles.clockOption, pickerPeriod === period && styles.clockOptionActive]} onPress={() => setPickerPeriod(period)}>
                      <Text style={[styles.clockOptionText, pickerPeriod === period && styles.clockOptionTextActive]}>{period}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setSubPicker(null)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmButton} onPress={confirmTime}>
                <Text style={styles.confirmText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(16,24,40,0.42)' },
  pickerBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18, backgroundColor: 'rgba(16,24,40,0.42)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 26 },
  pickerCard: { width: '100%', maxWidth: 420, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, elevation: 12 },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 3, backgroundColor: '#D0D5DD', marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  headerText: { flex: 1, marginRight: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#172033' },
  subtitle: { marginTop: 3, fontSize: 12, color: '#7B8498' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#475467', marginBottom: 7 },
  timeFieldLabel: { marginTop: 16 },
  selectField: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: '#D9E0F5', backgroundColor: '#F8FAFF', paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectText: { fontSize: 14, color: '#253047', fontWeight: '700' },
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
  calendarDay: { width: '14.285%', height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, marginVertical: 1 },
  calendarDaySelected: { backgroundColor: BLUE },
  calendarDayDisabled: { opacity: 0.35 },
  calendarDayText: { color: '#344054', fontSize: 12 },
  outsideDay: { color: '#B8C3DF' },
  calendarDaySelectedText: { color: '#FFFFFF', fontWeight: '800' },
  clockColumns: { flexDirection: 'row', gap: 10, justifyContent: 'center', marginTop: 6 },
  clockColumnWrap: { flex: 1, alignItems: 'center' },
  clockColumnLabel: { color: '#7B8498', fontSize: 9, fontWeight: '800', marginBottom: 6 },
  clockColumn: { height: 190, width: '100%' },
  clockOption: { height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginBottom: 4, backgroundColor: '#F4F6FB' },
  clockOptionActive: { backgroundColor: BLUE },
  clockOptionText: { color: '#344054', fontSize: 13, fontWeight: '700' },
  clockOptionTextActive: { color: '#FFFFFF' },
  periodOptions: { width: '100%', gap: 8, paddingTop: 18 },
});

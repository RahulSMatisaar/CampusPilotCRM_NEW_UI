import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Modal, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { getAssignedLeads } from '../../../api/leadApi';
import { FollowUp } from '../types/followUp.types';
import FollowUpHeader from '../components/FollowUpHeader';
import FollowUpCard from '../components/FollowUpCard';
import { showToast } from '../../../components/Toast';
import { createFollowUp, getFollowUps, isFollowUpDone, isOverdueFollowUp, markFollowUpDone, reopenFollowUp, rescheduleFollowUp } from '../services/followUpApi';

type LeadOption = { id: number | string; studentName: string; studentMobile?: string; preferredCourse?: string; leadOwner?: string };
type CommOption = { id: number; label: string; icon: string };
const COMMUNICATIONS: CommOption[] = [
  { id: 4, label: 'Call', icon: 'call' },
  { id: 3, label: 'WhatsApp', icon: 'chat' },
  { id: 2, label: 'SMS', icon: 'sms' },
  { id: 1, label: 'Email', icon: 'email' },
];
type ListTab = 'overdue' | 'today' | 'upcoming';
const LIST_TABS: Array<{ key: ListTab; label: string }> = [
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
];
const BLUE = '#344DB5';
const todayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dateFromKey = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const normalizeDateKey = (value?: string | null) => {
  if (!value) return '';
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : todayKey(parsed);
};
const formatDate = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-IN', options);
const formatTime = (time?: string) => {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  const d = new Date(); d.setHours(h || 0, m || 0, 0, 0);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};
const responseLeads = (response: any): LeadOption[] => {
  const raw = response?.data?.data?.data ?? response?.data?.data?.items ?? response?.data?.data ?? response?.data?.items ?? response?.data ?? [];
  return (Array.isArray(raw) ? raw : []).map((l: any) => ({
    id: l.id ?? l.leadId, studentName: l.studentName ?? l.name ?? `Lead ${l.id}`,
    studentMobile: l.studentMobile, preferredCourse: l.preferredCourse, leadOwner: l.leadOwner,
  }));
};

export default function FollowUpsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [items, setItems] = useState<FollowUp[]>([]);
  const [dateCounts, setDateCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState(todayKey(new Date()));
  const [monthDate, setMonthDate] = useState(new Date());
  const goToToday = () => {
    const now = new Date();
    setSelectedDate(todayKey(now));
    setMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [listTab, setListTab] = useState<ListTab>('today');
  const [sheetVisible, setSheetVisible] = useState(false);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [selectedLead, setSelectedLead] = useState<LeadOption | null>(null);
  const [leadPickerVisible, setLeadPickerVisible] = useState(false);
  const [communicationType, setCommunicationType] = useState<CommOption>(COMMUNICATIONS[0]);
  const [scheduledDate, setScheduledDate] = useState(new Date());
  const [scheduledTime, setScheduledTime] = useState(() => { const d = new Date(); d.setHours(11, 30, 0, 0); return d; });
  const [note, setNote] = useState('');
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | number | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUp | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(new Date());
  const [rescheduleTime, setRescheduleTime] = useState(new Date());
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [reschedulePicker, setReschedulePicker] = useState<'date' | 'time' | null>(null);

  const notify = useCallback((message: string) => {
    showToast(message);
  }, []);

  const load = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const page = await getFollowUps(1, 100);
      setItems(page.data);
      const counts: Record<string, number> = {};
      (page.meta?.dateCounts ?? []).forEach(entry => { const key = normalizeDateKey(entry.date); if (key) counts[key] = entry.count; });
      if (!page.meta?.dateCounts?.length) page.data.forEach(item => { const key = normalizeDateKey(item.scheduledDate); if (key) counts[key] = (counts[key] ?? 0) + 1; });
      setDateCounts(counts);
    } catch (error: any) {
      notify(error?.response?.data?.message ?? 'Could not load follow-ups');
    } finally { setLoading(false); setRefreshing(false); }
  }, [notify]);

  useFocusEffect(useCallback(() => { load(true); }, [load]));

  // The dashboard's Overdue card opens this screen with { tab: 'overdue' }.
  useFocusEffect(useCallback(() => {
    const requested = route.params?.tab as ListTab | undefined;
    if (requested && LIST_TABS.some(tab => tab.key === requested)) {
      setViewMode('list');
      setListTab(requested);
      navigation.setParams({ tab: undefined });
    }
  }, [route.params?.tab, navigation]));

  const openSchedule = async () => {
    setScheduledDate(dateFromKey(selectedDate));
    setNote(''); setSelectedLead(null); setCommunicationType(COMMUNICATIONS[0]);
    setSheetVisible(true);
    try {
      const response = await getAssignedLeads({ pageNumber: 1, pageSize: 100 });
      setLeads(responseLeads(response));
    } catch { notify('Could not load leads. Please try again.'); }
  };

  const saveFollowUp = async () => {
    if (!selectedLead) { notify('Please select a lead'); return; }
    if (!note.trim()) { notify('Please enter a remark'); return; }
    try {
      await createFollowUp({
        leadId: selectedLead.id, communicationTypeId: communicationType.id,
        scheduledDate: todayKey(scheduledDate),
        scheduledTime: `${String(scheduledTime.getHours()).padStart(2, '0')}:${String(scheduledTime.getMinutes()).padStart(2, '0')}:00`,
        assignedTo: 0, remark: note.trim(),
      });
      setSheetVisible(false); setSelectedDate(todayKey(scheduledDate)); setMonthDate(scheduledDate);
      notify('Follow-up saved'); await load(true);
    } catch (error: any) { notify(error?.response?.data?.message ?? 'Could not save follow-up'); }
  };

  const doDone = async (item: FollowUp) => {
    setActionBusyId(item.id);
    try { await markFollowUpDone(item.id, item.remark ?? ''); notify('Follow-up done'); await load(true); }
    catch (error: any) { notify(error?.response?.data?.message ?? 'Could not mark follow-up done'); }
    finally { setActionBusyId(null); }
  };
  const doReopen = async (item: FollowUp) => {
    setActionBusyId(item.id);
    try { await reopenFollowUp(item.id); notify('Follow-up reopened'); await load(true); }
    catch (error: any) { notify(error?.response?.data?.message ?? 'Could not reopen follow-up'); }
    finally { setActionBusyId(null); }
  };

  const beginReschedule = (item: FollowUp) => {
    const parsed = item.scheduledDate ? new Date(item.scheduledDate) : new Date();
    const base = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());

    const t = new Date();
    const [h, m] = (item.scheduledTime || '11:30').split(':').map(Number);
    t.setHours(Number.isFinite(h) ? h : 11, Number.isFinite(m) ? m : 30, 0, 0);

    setRescheduleTarget(item);
    setRescheduleDate(d);
    setRescheduleTime(t);
    setRescheduleReason('');
  };

  const saveReschedule = async () => {
    if (!rescheduleTarget) return;
    if (Number.isNaN(rescheduleDate.getTime()) || Number.isNaN(rescheduleTime.getTime())) {
      notify('Please pick a valid date and time');
      return;
    }
    const chosen = new Date(rescheduleDate);
    chosen.setHours(rescheduleTime.getHours(), rescheduleTime.getMinutes(), 0, 0);
    if (chosen.getTime() < Date.now()) {
      notify('Please choose a future date and time');
      return;
    }

    setActionBusyId(rescheduleTarget.id);
    try {
      const nextActionDate =
        `${todayKey(rescheduleDate)}T` +
        `${String(rescheduleTime.getHours()).padStart(2, '0')}:` +
        `${String(rescheduleTime.getMinutes()).padStart(2, '0')}:00`;
      await rescheduleFollowUp(rescheduleTarget.id, nextActionDate, rescheduleReason.trim());
      setRescheduleTarget(null);
      notify('Follow-up rescheduled');
      await load(true);
    } catch (error: any) {
      notify(error?.response?.data?.message ?? 'Could not reschedule follow-up');
    } finally {
      setActionBusyId(null);
    }
  };

  // List view: Overdue / Today / Upcoming tabs. Overdue follows the API status (same rule as the
  // dashboard card); Today and Upcoming go by date. Nothing is listed in two tabs.
  const tabGroups = useMemo(() => {
    const today = todayKey(new Date());
    const timeKey = (item: FollowUp) => `${normalizeDateKey(item.scheduledDate)} ${item.scheduledTime ?? ''}`;
    const byTime = (a: FollowUp, b: FollowUp) => timeKey(a).localeCompare(timeKey(b));
    const rest = items.filter(item => !isOverdueFollowUp(item));
    return {
      overdue: items.filter(isOverdueFollowUp).sort(byTime),
      today: rest.filter(item => normalizeDateKey(item.scheduledDate) === today).sort(byTime),
      upcoming: rest.filter(item => normalizeDateKey(item.scheduledDate) > today).sort(byTime),
    } as Record<ListTab, FollowUp[]>;
  }, [items]);

  // Calendar view: only the selected day's follow-ups (today by default).
  const visibleItems = useMemo(() => viewMode === 'list'
    ? tabGroups[listTab]
    : items
        .filter(item => normalizeDateKey(item.scheduledDate) === selectedDate)
        .sort((a, b) => `${a.scheduledTime ?? ''}`.localeCompare(`${b.scheduledTime ?? ''}`)),
    [viewMode, tabGroups, listTab, items, selectedDate]);

  const monthDays = useMemo(() => {
    const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const start = new Date(first); start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [monthDate]);

  const renderCard = (item: FollowUp) => <FollowUpCard key={String(item.id)} item={item} busy={actionBusyId === item.id} onDone={doDone} onReopen={doReopen} onReschedule={beginReschedule} onOpenLead={followUp => navigation.navigate('LeadDetails', { leadId: followUp.leadId })} />;

  // Overdue and Upcoming span several dates, so each date gets a small heading above its cards.
  const renderList = () => {
    if (viewMode === 'calendar' || listTab === 'today') return visibleItems.map(renderCard);
    let lastKey = '';
    return visibleItems.map(item => {
      const key = normalizeDateKey(item.scheduledDate);
      const heading = key !== lastKey
        ? <Text style={styles.groupTitle}>{formatDate(dateFromKey(key), { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</Text>
        : null;
      lastKey = key;
      return <React.Fragment key={String(item.id)}>{heading}{renderCard(item)}</React.Fragment>;
    });
  };

  const emptyTitle = viewMode === 'calendar' ? 'No follow-ups for this day'
    : listTab === 'overdue' ? 'No overdue follow-ups'
    : listTab === 'today' ? 'No follow-ups for today'
    : 'No upcoming follow-ups';
  const emptyBody = viewMode === 'list' && listTab === 'overdue'
    ? 'You are all caught up.'
    : 'Plan ahead by scheduling a call, meeting or message.';
  const currentDate = new Date();
  const isViewingToday = selectedDate === todayKey(currentDate)
    && monthDate.getMonth() === currentDate.getMonth()
    && monthDate.getFullYear() === currentDate.getFullYear();

  return <View style={styles.screen}>
    <FollowUpHeader navigation={navigation} viewMode={viewMode} onChangeView={setViewMode} />
    <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />} contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
      {viewMode === 'calendar' && (
        <View style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1))}>
              <MaterialIcons name="chevron-left" size={24} color="#475569" />
            </TouchableOpacity>
            <Text style={styles.monthTitle}>{formatDate(monthDate, { month: 'long', year: 'numeric' })}</Text>
            <View style={styles.monthActions}>
              {!isViewingToday && (
                <TouchableOpacity accessibilityRole="button" onPress={goToToday} style={styles.todayButton}>
                  <Text style={styles.todayButtonText}>Today</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1))}>
                <MaterialIcons name="chevron-right" size={24} color="#475569" />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.weekLabels}>
            {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(day => <Text key={day} style={styles.weekLabel}>{day}</Text>)}
          </View>
          <View style={styles.monthGrid}>
            {monthDays.map((day, i) => {
              const key = todayKey(day);
              const active = key === selectedDate;
              const inMonth = day.getMonth() === monthDate.getMonth();
              return <TouchableOpacity key={`${key}-${i}`} onPress={() => { setSelectedDate(key); setMonthDate(day); }} style={[styles.monthCell, active && styles.monthCellActive, !inMonth && styles.monthCellOutside]}>
                <Text style={[styles.monthCellText, active && styles.monthCellTextActive, !inMonth && styles.outsideText]}>{day.getDate()}</Text>
                {!!dateCounts[key] && <View style={[styles.countDot, active && styles.countDotActive]} />}
              </TouchableOpacity>;
            })}
          </View>
        </View>
      )}

      {viewMode === 'list' && (
        <View style={styles.listTabs}>
          {LIST_TABS.map(tab => {
            const active = tab.key === listTab;
            return (
              <TouchableOpacity
                key={tab.key}
                accessibilityRole="button"
                onPress={() => setListTab(tab.key)}
                style={[styles.listTab, active && styles.toggleActive]}
              >
                <Text style={[styles.listTabText, active && styles.toggleTextActive]}>{`${tab.label} ${tabGroups[tab.key].length}`}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <View style={styles.dayHeader}>
        <View>
          <Text style={styles.dayTitle}>{viewMode === 'list' ? LIST_TABS.find(tab => tab.key === listTab)?.label : `${selectedDate === todayKey(new Date()) ? 'Today' : formatDate(dateFromKey(selectedDate), { weekday: 'short', day: '2-digit', month: 'short' })} · ${formatDate(dateFromKey(selectedDate), { day: '2-digit', month: 'short', year: 'numeric' })}`}</Text>
          <Text style={styles.daySubtitle}>{visibleItems.length} follow-up{visibleItems.length === 1 ? '' : 's'} · {visibleItems.filter(isFollowUpDone).length} done</Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={openSchedule}>
          <MaterialIcons name="add" size={17} color="#fff" /><Text style={styles.addButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      {loading && items.length === 0 ? <ActivityIndicator color={BLUE} style={{ marginTop: 36 }} /> : visibleItems.length ? renderList() : (
        <View style={styles.empty}>
          <MaterialIcons name="event-available" size={32} color="#9AA8D5" />
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          <Text style={styles.emptyText}>{emptyBody}</Text>
          <TouchableOpacity onPress={openSchedule} style={styles.emptyAdd}><Text style={styles.emptyAddText}>+ Add follow-up</Text></TouchableOpacity>
        </View>
      )}
    </ScrollView>

    <Modal visible={sheetVisible} transparent animationType="slide" onRequestClose={() => setSheetVisible(false)}>
      <View style={styles.sheetBackdrop}><Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetVisible(false)} /><View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}>
        <View style={styles.sheetHandle} /><View style={styles.sheetHeader}><View><Text style={styles.sheetTitle}>Add follow-up</Text><Text style={styles.sheetSubtitle}>Pick a lead and schedule</Text></View><TouchableOpacity onPress={() => setSheetVisible(false)} style={styles.closeButton}><MaterialIcons name="close" size={20} color="#667085" /></TouchableOpacity></View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.fieldLabel}>Lead</Text><TouchableOpacity style={styles.selectField} onPress={() => setLeadPickerVisible(true)}><Text style={[styles.selectText, !selectedLead && styles.placeholder]} numberOfLines={1}>{selectedLead?.studentName ?? 'Select a lead'}</Text><MaterialIcons name="keyboard-arrow-down" size={22} color="#475569" /></TouchableOpacity>
          <Text style={styles.fieldLabel}>Type</Text><View style={styles.chipsRow}>{COMMUNICATIONS.map(type => <TouchableOpacity key={type.id} onPress={() => setCommunicationType(type)} style={[styles.choiceChip, communicationType.id === type.id && styles.choiceChipActive]}><Text style={[styles.choiceText, communicationType.id === type.id && styles.choiceTextActive]}>{type.label}</Text></TouchableOpacity>)}</View>
          <Text style={styles.fieldLabel}>Day</Text><View style={styles.chipsRow}><TouchableOpacity style={styles.choiceChip} onPress={() => { setScheduledDate(new Date()); }}><Text style={styles.choiceText}>Today</Text></TouchableOpacity><TouchableOpacity style={styles.choiceChip} onPress={() => { const d = new Date(); d.setDate(d.getDate() + 1); setScheduledDate(d); }}><Text style={styles.choiceText}>Tomorrow</Text></TouchableOpacity><TouchableOpacity style={[styles.choiceChip, styles.choiceChipActive]} onPress={() => setPickerMode('date')}><Text style={styles.choiceTextActive}>{formatDate(scheduledDate, { day: 'numeric', month: 'short' })}</Text></TouchableOpacity><TouchableOpacity style={styles.choiceChip} onPress={() => setPickerMode('date')}><MaterialIcons name="calendar-today" size={14} color="#475569" /></TouchableOpacity></View>
          <Text style={styles.fieldLabel}>Time</Text><TouchableOpacity style={styles.selectField} onPress={() => setPickerMode('time')}><MaterialIcons name="schedule" size={17} color={BLUE} /><Text style={styles.selectText}>{formatTime(`${String(scheduledTime.getHours()).padStart(2, '0')}:${String(scheduledTime.getMinutes()).padStart(2, '0')}:00`)}</Text><MaterialIcons name="keyboard-arrow-down" size={22} color="#475569" /></TouchableOpacity>
          {pickerMode && <DateTimePicker value={pickerMode === 'date' ? scheduledDate : scheduledTime} mode={pickerMode} display={Platform.OS === 'ios' ? 'spinner' : 'default'} minimumDate={pickerMode === 'date' ? new Date(new Date().setHours(0,0,0,0)) : undefined} onChange={(event, value) => { if (Platform.OS !== 'ios') setPickerMode(null); if (value) pickerMode === 'date' ? setScheduledDate(value) : setScheduledTime(value); }} />}
          <Text style={styles.fieldLabel}>Remark</Text><TextInput value={note} onChangeText={setNote} placeholder="Enter remarks" placeholderTextColor="#98A2B3" style={styles.noteInput} multiline maxLength={500} />
          <TouchableOpacity style={styles.saveButton} onPress={saveFollowUp}><Text style={styles.saveButtonText}>Save follow-up</Text></TouchableOpacity>
          <View style={{ height: 20 }} />
        </ScrollView>
      </View></View>
    </Modal>

    <Modal visible={leadPickerVisible} transparent animationType="fade" onRequestClose={() => setLeadPickerVisible(false)}><View style={styles.pickerBackdrop}><View style={styles.leadPicker}><View style={styles.sheetHeader}><Text style={styles.sheetTitle}>Select lead</Text><TouchableOpacity onPress={() => setLeadPickerVisible(false)}><MaterialIcons name="close" size={22} color="#667085" /></TouchableOpacity></View>{leads.length === 0 ? <Text style={styles.emptyText}>No leads available</Text> : <FlatList data={leads} keyExtractor={item => String(item.id)} renderItem={({ item }) => <TouchableOpacity style={styles.leadOption} onPress={() => { setSelectedLead(item); setLeadPickerVisible(false); }}><Text style={styles.leadOptionName}>{item.studentName}</Text><Text style={styles.leadMeta}>{item.studentMobile ?? ''}</Text></TouchableOpacity>} />}</View></View></Modal>

    <Modal visible={!!rescheduleTarget} transparent animationType="slide" onRequestClose={() => setRescheduleTarget(null)}><View style={styles.sheetBackdrop}><Pressable style={StyleSheet.absoluteFill} onPress={() => setRescheduleTarget(null)} /><View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}><View style={styles.sheetHandle} /><View style={styles.sheetHeader}><View><Text style={styles.sheetTitle}>Reschedule follow-up</Text><Text style={styles.sheetSubtitle}>{rescheduleTarget?.lead?.studentName ?? 'Selected lead'}</Text></View><TouchableOpacity onPress={() => setRescheduleTarget(null)}><MaterialIcons name="close" size={22} color="#667085" /></TouchableOpacity></View><Text style={styles.fieldLabel}>New date</Text><TouchableOpacity style={styles.selectField} onPress={() => setReschedulePicker('date')}><Text style={styles.selectText}>{formatDate(rescheduleDate, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text><MaterialIcons name="calendar-today" size={18} color={BLUE} /></TouchableOpacity><Text style={styles.fieldLabel}>New time</Text><TouchableOpacity style={styles.selectField} onPress={() => setReschedulePicker('time')}><Text style={styles.selectText}>{formatTime(`${String(rescheduleTime.getHours()).padStart(2, '0')}:${String(rescheduleTime.getMinutes()).padStart(2, '0')}:00`)}</Text><MaterialIcons name="schedule" size={18} color={BLUE} /></TouchableOpacity>{reschedulePicker && <DateTimePicker value={reschedulePicker === 'date' ? rescheduleDate : rescheduleTime} mode={reschedulePicker} display={Platform.OS === 'ios' ? 'spinner' : 'default'} onChange={(event, value) => { if (Platform.OS !== 'ios') setReschedulePicker(null); if (value) reschedulePicker === 'date' ? setRescheduleDate(value) : setRescheduleTime(value); }} />}<Text style={styles.fieldLabel}>Reason</Text><TextInput value={rescheduleReason} onChangeText={setRescheduleReason} placeholder="Reason for rescheduling" placeholderTextColor="#98A2B3" style={styles.noteInput} /><TouchableOpacity style={styles.saveButton} onPress={saveReschedule}><Text style={styles.saveButtonText}>Save new schedule</Text></TouchableOpacity></View></View></Modal>

  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7FB' }, header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { fontSize: 21, fontWeight: '800', color: '#172033' }, subtitle: { fontSize: 11, color: '#7B8498', marginTop: 2 }, toggle: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10 }, toggleButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 7 }, toggleActive: { backgroundColor: '#fff', elevation: 1 }, toggleText: { color: '#7B8498', fontSize: 11, fontWeight: '600' }, toggleTextActive: { color: BLUE }, content: { paddingHorizontal: 12, paddingBottom: 24 },
  calendarCard: { backgroundColor: '#fff', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#E8ECF4', marginBottom: 12 }, monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }, monthTitle: { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '800', color: '#253047' }, monthActions: { flexDirection: 'row', alignItems: 'center' }, todayButton: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7, backgroundColor: '#EEF2FF', marginRight: 2 }, todayButtonText: { color: BLUE, fontSize: 11, fontWeight: '700' }, weekLabels: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 6 }, weekLabel: { width: '13.8%', textAlign: 'center', fontSize: 9, color: '#8992A5', fontWeight: '700' }, monthGrid: { flexDirection: 'row', flexWrap: 'wrap' }, monthCell: { width: '14.285%', height: 42, borderWidth: 1, borderColor: '#EDF0F6', borderRadius: 7, marginBottom: 3, alignItems: 'center', justifyContent: 'center' }, monthCellActive: { backgroundColor: '#EAF0FF', borderColor: BLUE }, monthCellOutside: { backgroundColor: '#FAFBFD' }, monthCellText: { fontSize: 11, color: '#344054' }, monthCellTextActive: { color: BLUE, fontWeight: '800' }, outsideText: { color: '#C1C7D2' }, countDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#F59E0B', marginTop: 2 }, countDotActive: { backgroundColor: BLUE },
  weekStrip: { flexDirection: 'row', gap: 5, marginBottom: 13 }, weekDay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7, borderRadius: 11, backgroundColor: '#fff', borderWidth: 1, borderColor: '#EDF0F6' }, weekDayActive: { backgroundColor: BLUE, borderColor: BLUE }, weekName: { fontSize: 9, color: '#737D91', fontWeight: '600' }, weekNameActive: { color: '#DDE5FF' }, weekNumber: { fontSize: 14, fontWeight: '800', color: '#263248', marginTop: 3 }, weekNumberActive: { color: '#fff' }, weekDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#F59E0B', marginTop: 3 }, weekDotActive: { backgroundColor: '#fff' },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }, dayTitle: { fontSize: 13, fontWeight: '800', color: '#253047' }, daySubtitle: { fontSize: 10, color: '#8992A5', marginTop: 2 }, addButton: { backgroundColor: BLUE, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 3 }, addButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  followCard: { backgroundColor: '#fff', borderRadius: 12, padding: 11, borderWidth: 1, borderColor: '#E8ECF4', marginBottom: 8, overflow: 'hidden' }, doneCard: { backgroundColor: '#FBFCFE' }, cardTop: { flexDirection: 'row', gap: 9 }, statusDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: '#D6DDEB', alignItems: 'center', justifyContent: 'center', marginTop: 1 }, statusDotDone: { backgroundColor: '#13A66A', borderColor: '#13A66A' }, cardBody: { flex: 1 }, timeLine: { flexDirection: 'row', alignItems: 'center', gap: 6 }, timeText: { fontSize: 11, fontWeight: '800', color: BLUE }, typeChip: { fontSize: 9, color: '#596579', backgroundColor: '#F0F3F9', borderRadius: 5, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 3 }, statusChip: { fontSize: 9, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' }, doneChip: { color: '#07865A', backgroundColor: '#DDF8EC' }, dueChip: { color: '#2449C4', backgroundColor: '#E8EEFF' }, upcomingChip: { color: '#8A5B00', backgroundColor: '#FFF3D7' }, leadName: { color: '#263248', fontSize: 12, fontWeight: '800', marginTop: 5 }, mutedText: { color: '#9AA3B2' }, leadMeta: { color: '#8992A5', fontSize: 10, marginTop: 2 }, remark: { color: '#657086', fontSize: 11, marginTop: 6, backgroundColor: '#F7F9FC', borderRadius: 7, padding: 8 }, cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, marginLeft: 27 }, actionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderColor: '#E0E5EF', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 7 }, actionPrimary: { backgroundColor: BLUE, borderColor: BLUE }, actionText: { fontSize: 10, color: '#475569', fontWeight: '600' }, actionTextPrimary: { color: '#fff' }, cardBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }, empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 22, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E8ECF4' }, emptyTitle: { fontSize: 13, fontWeight: '800', color: '#344054', marginTop: 10 }, emptyText: { fontSize: 11, color: '#8992A5', textAlign: 'center', lineHeight: 17, marginTop: 5 }, emptyAdd: { marginTop: 13, backgroundColor: '#EEF2FF', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 8 }, emptyAddText: { color: BLUE, fontWeight: '700', fontSize: 11 }, listHint: { fontSize: 10, color: '#8992A5', textAlign: 'center', marginTop: 10 },
  listTabs: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10, marginTop: 10, marginBottom: 13 }, listTab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 7 }, listTabText: { color: '#7B8498', fontSize: 11, fontWeight: '600' }, groupTitle: { fontSize: 11, fontWeight: '800', color: '#253047', marginTop: 4, marginBottom: 6 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.48)', justifyContent: 'flex-end' }, sheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 9, paddingBottom: Platform.OS === 'ios' ? 22 : 14, maxHeight: '88%' }, sheetHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#D0D5DD', alignSelf: 'center', marginBottom: 14 }, sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }, sheetTitle: { fontSize: 18, fontWeight: '800', color: '#1D2939' }, sheetSubtitle: { fontSize: 11, color: '#8992A5', marginTop: 3 }, closeButton: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#F2F4F7', alignItems: 'center', justifyContent: 'center' }, fieldLabel: { fontSize: 11, fontWeight: '800', color: '#344054', marginTop: 9, marginBottom: 6 }, selectField: { minHeight: 43, borderWidth: 1, borderColor: '#DDE3EF', borderRadius: 9, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 8 }, selectText: { flex: 1, fontSize: 12, color: '#344054' }, placeholder: { color: '#98A2B3' }, chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, choiceChip: { borderWidth: 1, borderColor: '#E0E5EF', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' }, choiceChipActive: { backgroundColor: '#EEF2FF', borderColor: BLUE }, choiceText: { fontSize: 11, color: '#475569', fontWeight: '600' }, choiceTextActive: { fontSize: 11, color: BLUE, fontWeight: '700' }, noteInput: { minHeight: 42, borderWidth: 1, borderColor: '#DDE3EF', borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, fontSize: 12, color: '#344054', textAlignVertical: 'top' }, saveButton: { backgroundColor: BLUE, borderRadius: 10, paddingVertical: 13, alignItems: 'center', justifyContent: 'center', marginTop: 14 }, saveButtonText: { color: '#fff', fontSize: 13, fontWeight: '800' }, pickerBackdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.48)', justifyContent: 'center', padding: 22 }, leadPicker: { backgroundColor: '#fff', borderRadius: 18, maxHeight: '75%', padding: 16 }, leadOption: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F0F2F7' }, leadOptionName: { color: '#263248', fontSize: 13, fontWeight: '700' }, toast: { position: 'absolute', bottom: 75, alignSelf: 'center', backgroundColor: '#1D2939', borderRadius: 9, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 8, maxWidth: '88%' }, toastText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, type TextStyle,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import {
  getAssignedLeads,
  searchLeadByPhone,
  searchLeads,
  searchLeadsFull,
} from '../../../api/leadApi';
import { FollowUp } from '../types/followUp.types';
import FollowUpHeader from '../components/FollowUpHeader';
import FollowUpCard from '../components/FollowUpCard';
import { showToast } from '../../../components/Toast';
import { createFollowUp, getFollowUps, isFollowUpDone, isOverdueFollowUp, markFollowUpDone, reopenFollowUp, rescheduleFollowUp } from '../services/followUpApi';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';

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
const iosTabularStyle: TextStyle | undefined =
  Platform.OS === 'ios' ? { fontVariant: ['tabular-nums'] } : undefined;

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
const CUSTOM_TIME_SLOTS = Array.from({ length: 18 }, (_, index) => {
  const totalMinutes = 10 * 60 + 30 + index * 30;
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const time = new Date();
  time.setHours(hour, minute, 0, 0);
  return { hour, minute, label: formatTime(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`).toUpperCase() };
});
const responseLeads = (response: any): LeadOption[] => {
  const raw = response?.data?.data?.data ?? response?.data?.data?.items ?? response?.data?.data ?? response?.data?.items ?? response?.data ?? [];
  return (Array.isArray(raw) ? raw : []).map((l: any) => ({
    id: l.id ?? l.leadId, studentName: l.studentName ?? l.name ?? `Lead ${l.id}`,
    studentMobile: l.studentMobile, preferredCourse: l.preferredCourse, leadOwner: l.leadOwner,
  }));
};
const mapLeadRows = (raw: any): LeadOption[] =>
  (Array.isArray(raw) ? raw : []).map((l: any) => ({
    id: l.id ?? l.leadId,
    studentName: l.studentName ?? l.name ?? `Lead ${l.id ?? l.leadId}`,
    studentMobile: l.studentMobile,
    preferredCourse: l.preferredCourse,
    leadOwner: l.leadOwner,
  }));

// Helper to resolve colors for the dots
const getDotColor = (status: string) => {
  switch (status.toLowerCase()) {
    case 'missed': return '#FF3B30';
    case 'escalated': return '#FF3B30';
    case 'overdue': return '#8E8E93';
    case 'done': return '#34C759';
    case 'duetoday': return '#007AFF';
    case 'upcoming': return '#FF9500';
    case 'planned': return '#FF9500';
    default: return '#FF9500';
  }
};

export default function FollowUpsScreen() {
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [items, setItems] = useState<FollowUp[]>([]);

  const [dateCounts, setDateCounts] = useState<Record<string, { total: number; statuses: Record<string, number> }>>({});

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

  // ---- search state ----
  const [leadSearch, setLeadSearch] = useState('');
  const [remoteLeads, setRemoteLeads] = useState<LeadOption[]>([]);
  const [remoteSearching, setRemoteSearching] = useState(false);
  const [remoteSearched, setRemoteSearched] = useState(false);

  const [communicationType, setCommunicationType] = useState<CommOption>(COMMUNICATIONS[0]);
  const [scheduledDate, setScheduledDate] = useState(new Date());
  const [scheduledTime, setScheduledTime] = useState(() => { const d = new Date(); d.setHours(11, 30, 0, 0); return d; });
  const [note, setNote] = useState('');
  const [timePickerTarget, setTimePickerTarget] = useState<'schedule' | 'reschedule' | null>(null);
  const [pickerHour, setPickerHour] = useState(11);
  const [pickerMinute, setPickerMinute] = useState(30);
  const [pickerPeriod, setPickerPeriod] = useState<'AM' | 'PM'>('AM');
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [datePickerValue, setDatePickerValue] = useState(new Date());
  const [datePickerMonth, setDatePickerMonth] = useState(new Date());
  const [timeMode, setTimeMode] = useState<'slots' | 'custom'>('custom');
  const [customSlotsVisible, setCustomSlotsVisible] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | number | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUp | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(new Date());
  const [rescheduleTime, setRescheduleTime] = useState(new Date());
  const [rescheduleTimeMode, setRescheduleTimeMode] = useState<'slots' | 'custom'>('custom');
  const [rescheduleSlotsVisible, setRescheduleSlotsVisible] = useState(false);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [doneTarget, setDoneTarget] = useState<FollowUp | null>(null);
  const [doneRemark, setDoneRemark] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scheduleScrollRef = useRef<ScrollView | null>(null);
  const rescheduleScrollRef = useRef<ScrollView | null>(null);
  const doneScrollRef = useRef<ScrollView | null>(null);
  const remarkFocusedRef = useRef<'schedule' | 'reschedule' | 'done' | null>(null);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, event => {
      const h = event.endCoordinates?.height ?? 0;
      setKeyboardHeight(h > 0 ? h : 0);
      if (remarkFocusedRef.current === 'schedule') {
        setTimeout(() => scheduleScrollRef.current?.scrollToEnd({ animated: true }), 80);
      } else if (remarkFocusedRef.current === 'reschedule') {
        setTimeout(() => rescheduleScrollRef.current?.scrollToEnd({ animated: true }), 80);
      } else if (remarkFocusedRef.current === 'done') {
        setTimeout(() => doneScrollRef.current?.scrollToEnd({ animated: true }), 80);
      }
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!sheetVisible && !rescheduleTarget && !doneTarget) {
      setKeyboardHeight(0);
      remarkFocusedRef.current = null;
    }
  }, [sheetVisible, rescheduleTarget, doneTarget]);

  const openCustomTimePicker = (target: 'schedule' | 'reschedule') => {
    if (Platform.OS === 'ios') Keyboard.dismiss();
    const selected = target === 'schedule' ? scheduledTime : rescheduleTime;
    const hour24 = selected.getHours();
    setPickerHour(hour24 % 12 || 12);
    setPickerMinute(selected.getMinutes());
    setPickerPeriod(hour24 >= 12 ? 'PM' : 'AM');
    setTimePickerTarget(target);
  };
  const saveCustomTime = () => {
    const next = new Date(timePickerTarget === 'schedule' ? scheduledTime : rescheduleTime);
    next.setHours((pickerHour % 12) + (pickerPeriod === 'PM' ? 12 : 0), pickerMinute, 0, 0);
    if (timePickerTarget === 'schedule') setScheduledTime(next);
    else if (timePickerTarget === 'reschedule') setRescheduleTime(next);
    setTimePickerTarget(null);
  };
  const openRescheduleDatePicker = () => {
    if (Platform.OS === 'ios') Keyboard.dismiss();
    const draft = new Date(rescheduleDate);
    setDatePickerValue(draft);
    setDatePickerMonth(new Date(draft.getFullYear(), draft.getMonth(), 1));
    setDatePickerVisible(true);
  };

  const saveRescheduleDate = () => {
    setRescheduleDate(new Date(datePickerValue.getFullYear(), datePickerValue.getMonth(), datePickerValue.getDate()));
    setDatePickerVisible(false);
  };
  const notify = useCallback((message: string) => {
    showToast(message);
  }, []);

  const load = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const page = await getFollowUps(1, 100);
      setItems(page.data);

      const counts: Record<string, { total: number; statuses: Record<string, number> }> = {};

      (page.meta?.dateCounts ?? []).forEach(entry => {
        const key = normalizeDateKey(entry.date);
        if (key) {
          const statuses: Record<string, number> = {};
          entry.statusCounts?.forEach(sc => {
            statuses[sc.status.toLowerCase()] = sc.count;
          });
          counts[key] = { total: entry.count, statuses };
        }
      });

      if (!page.meta?.dateCounts?.length) {
        page.data.forEach(item => {
          const key = normalizeDateKey(item.scheduledDate);
          if (key) {
            if (!counts[key]) counts[key] = { total: 0, statuses: {} };
            counts[key].total += 1;
            const statusKey = String(item.status ?? 'Upcoming').toLowerCase();
            counts[key].statuses[statusKey] = (counts[key].statuses[statusKey] ?? 0) + 1;
          }
        });
      }
      setDateCounts(counts);
    } catch (error: any) {
      notify(error?.response?.data?.message ?? 'Could not load follow-ups');
    } finally { setLoading(false); setRefreshing(false); }
  }, [notify]);

  useFocusEffect(useCallback(() => { load(true); }, [load]));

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
    setTimePickerTarget(null); setCustomSlotsVisible(false);
    setNote(''); setSelectedLead(null); setCommunicationType(COMMUNICATIONS[0]);

    setLeadSearch('');
    setRemoteLeads([]);
    setRemoteSearching(false);
    setRemoteSearched(false);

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
        scheduledDate: selectedDate,
        scheduledTime: `${String(scheduledTime.getHours()).padStart(2, '0')}:${String(scheduledTime.getMinutes()).padStart(2, '0')}:00`,
        assignedTo: 0, remark: note.trim(),
      });
      void trackAnalyticsEvent('Follow Up Created', { communication_type_id: communicationType.id });
      setSheetVisible(false); setCustomSlotsVisible(false);
      notify('Follow-up saved'); await load(true);
    } catch (error: any) { notify(error?.response?.data?.message ?? 'Could not save follow-up'); }
  };

  const beginDone = (item: FollowUp) => {
    setDoneTarget(item);
    setDoneRemark(item.completionRemark ?? item.doneRemark ?? '');
  };

  const doDone = async () => {
    if (!doneTarget) return;
    if (!doneRemark.trim()) { notify('Please enter a completion remark'); return; }
    const item = doneTarget;
    setActionBusyId(item.id);
    try {
      await markFollowUpDone(item.id, doneRemark.trim());
      void trackAnalyticsEvent('Follow Up Completed');
      setDoneTarget(null);
      setDoneRemark('');
      notify('Follow-up done');
      await load(true);
    } catch (error: any) { notify(error?.response?.data?.message ?? 'Could not mark follow-up done'); }
    finally { setActionBusyId(null); }
  };
  const doReopen = async (item: FollowUp) => {
    setActionBusyId(item.id);
    try { await reopenFollowUp(item.id); void trackAnalyticsEvent('Follow Up Reopened'); notify('Follow-up reopened'); await load(true); }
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
    setRescheduleTimeMode('custom');
    setRescheduleSlotsVisible(false);
    setDatePickerVisible(false); setTimePickerTarget(null);
    setRescheduleReason('');
  };

  const saveReschedule = async () => {
    if (!rescheduleTarget) return;
    if (!rescheduleReason.trim()) { notify('Please enter a reschedule remark'); return; }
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
      void trackAnalyticsEvent('Follow Up Rescheduled');
      setRescheduleTarget(null);
      notify('Follow-up rescheduled');
      await load(true);
    } catch (error: any) {
      notify(error?.response?.data?.message ?? 'Could not reschedule follow-up');
    } finally {
      setActionBusyId(null);
    }
  };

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

  const datePickerDays = useMemo(() => {
    const first = new Date(datePickerMonth.getFullYear(), datePickerMonth.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - ((first.getDay() + 6) % 7));
    return Array.from({ length: 42 }, (_, index) => { const day = new Date(start); day.setDate(start.getDate() + index); return day; });
  }, [datePickerMonth]);

  // ---- Debounced server search (name + phone, with full-table fallback) ----
  useEffect(() => {
    if (!leadPickerVisible) return;

    const trimmed = leadSearch.trim();

    if (trimmed.length < 2) {
      setRemoteLeads([]);
      setRemoteSearched(false);
      setRemoteSearching(false);
      return;
    }

    const q = trimmed.toLowerCase();
    const digits = q.replace(/\D/g, '');
    const localHit = leads.some((l) => {
      const name = (l.studentName ?? '').toLowerCase();
      const mobile = (l.studentMobile ?? '').replace(/\D/g, '');
      return name.includes(q) || (digits.length > 0 && mobile.includes(digits));
    });
    if (localHit) {
      setRemoteLeads([]);
      setRemoteSearched(false);
      setRemoteSearching(false);
      return;
    }

    let cancelled = false;
    setRemoteSearching(true);

    const handle = setTimeout(async () => {
      try {
        let mapped: LeadOption[] = [];

        // 1) Primary: assigned-leads search (name OR phone)
        const res = await searchLeads({
          search: trimmed,
          pageNumber: 1,
          pageSize: 20,
        });

        const rawList =
          res.data?.data?.data ??
          res.data?.data?.items ??
          res.data?.data ??
          res.data?.items ??
          res.data ??
          [];
        mapped = mapLeadRows(rawList);

        // 2) Fallback A: phone path — probes /Leads/GetLeads/filter via searchLeadByPhone
        if (mapped.length === 0 && digits.length >= 3) {
          const byPhone = await searchLeadByPhone(digits);
          if (byPhone) {
            mapped = [
              {
                id: byPhone.id ?? byPhone.leadId,
                studentName:
                  byPhone.studentName ?? byPhone.name ?? `Lead ${byPhone.id ?? byPhone.leadId}`,
                studentMobile: byPhone.studentMobile,
                preferredCourse: byPhone.preferredCourse,
                leadOwner: byPhone.leadOwner,
              },
            ];
          }
        }

        // 3) Fallback B: full-table search — makes NAME search span the whole pool too
        if (mapped.length === 0) {
          const fullList = await searchLeadsFull(trimmed, 20);
          if (fullList.length > 0) {
            mapped = mapLeadRows(fullList);
          }
        }

        if (cancelled) return;
        setRemoteLeads(mapped);
        setRemoteSearched(true);
      } catch {
        if (cancelled) return;
        setRemoteLeads([]);
        setRemoteSearched(true);
      } finally {
        if (!cancelled) setRemoteSearching(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [leadSearch, leadPickerVisible, leads]);

  // ---- Merged local + remote filter ----
  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    const map = new Map<string, LeadOption>();
    [...leads, ...remoteLeads].forEach((l) => map.set(String(l.id), l));
    const all = Array.from(map.values());

    if (!q) return all;

    return all.filter((l) => {
      const name = (l.studentName ?? '').toLowerCase();
      const mobile = (l.studentMobile ?? '').replace(/\D/g, '');
      return name.includes(q) || (qDigits.length > 0 && mobile.includes(qDigits));
    });
  }, [leads, remoteLeads, leadSearch]);

  const renderCard = (item: FollowUp) => <FollowUpCard key={String(item.id)} item={item} busy={actionBusyId === item.id} onDone={beginDone} onReopen={doReopen} onReschedule={beginReschedule} onOpenLead={followUp => navigation.navigate('LeadDetails', { leadId: followUp.leadId })} />;

  const renderList = () => {
    if (viewMode === 'calendar' || listTab === 'today') return visibleItems.map(renderCard);
    let lastKey = '';
    return visibleItems.map(item => {
      const key = normalizeDateKey(item.scheduledDate);
      const heading = key !== lastKey
        ? (
          <Text
            style={[styles.groupTitle, iosTabularStyle]}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {formatDate(dateFromKey(key), { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
          </Text>
        )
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

  const sheetKeyboardOffset = keyboardHeight > 0
    ? (Platform.OS === 'android' ? keyboardHeight + bottomInset : keyboardHeight)
    : 0;
  const sheetBottomPadding = keyboardHeight > 0 ? 14 : Math.max(bottomInset, 16) + 16;
  const iosSheetOverlayPadding = Platform.OS === 'ios'
    ? { paddingTop: Math.max(insets.top, 12) }
    : undefined;
  const iosPickerOverlayPadding = Platform.OS === 'ios'
    ? { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }
    : undefined;
  const iosIconHitSlop = Platform.OS === 'ios' ? { top: 10, bottom: 10, left: 10, right: 10 } : undefined;

  const leadPickerOverlay = (
    <KeyboardAvoidingView
      style={Platform.OS === 'ios' ? styles.inlineModalLayer : styles.flexFill}
      behavior="padding"
      enabled={Platform.OS === 'ios'}
    >
      <View style={[styles.pickerBackdrop, iosPickerOverlayPadding]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setLeadPickerVisible(false)} />
        <View style={styles.leadPicker}>
          <View style={styles.sheetHeader}>
            <Text
              style={styles.sheetTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Select lead
            </Text>
            <TouchableOpacity
              onPress={() => setLeadPickerVisible(false)}
              hitSlop={iosIconHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Close lead picker"
            >
              <MaterialIcons name="close" size={22} color="#667085" />
            </TouchableOpacity>
          </View>

          <View style={styles.leadSearchWrapper}>
            <MaterialIcons name="search" size={18} color="#98A2B3" />
            <TextInput
              value={leadSearch}
              onChangeText={setLeadSearch}
              placeholder="Search by name or mobile"
              placeholderTextColor="#98A2B3"
              style={styles.leadSearchInput}
              autoCorrect={false}
              autoCapitalize="none"
              spellCheck={Platform.OS === 'ios' ? false : undefined}
              returnKeyType="search"
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            />
            {remoteSearching ? (
              <ActivityIndicator size="small" color={BLUE} />
            ) : leadSearch.length > 0 ? (
              <TouchableOpacity
                onPress={() => setLeadSearch('')}
                hitSlop={Platform.OS === 'ios' ? { top: 10, bottom: 10, left: 10, right: 10 } : 6}
                accessibilityRole="button"
                accessibilityLabel="Clear lead search"
              >
                <MaterialIcons name="close" size={16} color="#98A2B3" />
              </TouchableOpacity>
            ) : null}
          </View>

          {leads.length === 0 ? (
            <Text
              style={styles.emptyText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              No leads available
            </Text>
          ) : filteredLeads.length === 0 ? (
            <View style={styles.leadEmpty}>
              <MaterialIcons
                name={remoteSearching ? 'hourglass-empty' : 'search-off'}
                size={26}
                color="#C7CEDB"
              />
              <Text
                style={styles.leadEmptyText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {remoteSearching
                  ? 'Searching all leads…'
                  : remoteSearched
                  ? `No lead found for "${leadSearch.trim()}"`
                  : `No leads match "${leadSearch.trim()}"`}
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredLeads}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
              contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.leadOption}
                  onPress={() => {
                    setSelectedLead(item);
                    setLeadPickerVisible(false);
                    setLeadSearch('');
                    setRemoteLeads([]);
                    setRemoteSearched(false);
                  }}
                >
                  <Text
                    style={styles.leadOptionName}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    {item.studentName}
                  </Text>
                  <Text
                    style={[styles.leadMeta, iosTabularStyle]}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    {item.studentMobile ?? ''}
                  </Text>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );

  const timePickerOverlay = (
    <View style={[styles.pickerBackdrop, iosPickerOverlayPadding, Platform.OS === 'ios' && styles.inlineModalLayer]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setTimePickerTarget(null)} />
      <View style={styles.themePickerCard}>
        <View style={styles.sheetHeader}>
          <View style={Platform.OS === 'ios' ? styles.sheetHeaderTextWrap : undefined}>
            <Text style={styles.sheetTitle} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Select time</Text>
            <Text style={styles.sheetSubtitle} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Choose hour, minute and period</Text>
          </View>
          <TouchableOpacity
            onPress={() => setTimePickerTarget(null)}
            hitSlop={iosIconHitSlop}
            accessibilityRole="button"
            accessibilityLabel="Close time picker"
          >
            <MaterialIcons name="close" size={22} color="#667085" />
          </TouchableOpacity>
        </View>
        <View style={styles.clockColumns}>
          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>HOUR</Text>
            <ScrollView
              style={styles.clockColumn}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map(hour => (
                <TouchableOpacity key={hour} style={[styles.clockOption, pickerHour === hour && styles.clockOptionActive]} onPress={() => setPickerHour(hour)}>
                  <Text style={[styles.clockOptionText, iosTabularStyle, pickerHour === hour && styles.clockOptionTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{String(hour).padStart(2, '0')}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>MIN</Text>
            <ScrollView
              style={styles.clockColumn}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            >
              {Array.from({ length: 60 }, (_, minute) => minute).map(minute => (
                <TouchableOpacity key={minute} style={[styles.clockOption, pickerMinute === minute && styles.clockOptionActive]} onPress={() => setPickerMinute(minute)}>
                  <Text style={[styles.clockOptionText, iosTabularStyle, pickerMinute === minute && styles.clockOptionTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{String(minute).padStart(2, '0')}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>PERIOD</Text>
            <View style={styles.periodOptions}>
              {(['AM', 'PM'] as const).map(period => (
                <TouchableOpacity key={period} style={[styles.clockOption, styles.periodOption, pickerPeriod === period && styles.clockOptionActive]} onPress={() => setPickerPeriod(period)}>
                  <Text style={[styles.clockOptionText, pickerPeriod === period && styles.clockOptionTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{period}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
        <View style={styles.pickerActions}>
          <TouchableOpacity style={styles.pickerCancelButton} onPress={() => setTimePickerTarget(null)} accessibilityRole="button">
            <Text style={styles.pickerCancelText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pickerConfirmButton} onPress={saveCustomTime} accessibilityRole="button">
            <Text style={styles.pickerConfirmText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const datePickerOverlay = (
    <View style={[styles.pickerBackdrop, iosPickerOverlayPadding, Platform.OS === 'ios' && styles.inlineModalLayer]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setDatePickerVisible(false)} />
      <View style={styles.themePickerCard}>
        <View style={styles.sheetHeader}>
          <View style={Platform.OS === 'ios' ? styles.sheetHeaderTextWrap : undefined}>
            <Text style={styles.sheetTitle} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Select date</Text>
            <Text style={[styles.sheetSubtitle, iosTabularStyle]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{formatDate(datePickerValue, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</Text>
          </View>
          <TouchableOpacity
            onPress={() => setDatePickerVisible(false)}
            hitSlop={iosIconHitSlop}
            accessibilityRole="button"
            accessibilityLabel="Close date picker"
          >
            <MaterialIcons name="close" size={22} color="#667085" />
          </TouchableOpacity>
        </View>
        <View style={styles.datePickerMonthHeader}>
          <TouchableOpacity
            onPress={() => setDatePickerMonth(new Date(datePickerMonth.getFullYear(), datePickerMonth.getMonth() - 1, 1))}
            hitSlop={iosIconHitSlop}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
          >
            <MaterialIcons name="chevron-left" size={24} color={BLUE} />
          </TouchableOpacity>
          <Text style={styles.datePickerMonthText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{formatDate(datePickerMonth, { month: 'long', year: 'numeric' })}</Text>
          <TouchableOpacity
            onPress={() => setDatePickerMonth(new Date(datePickerMonth.getFullYear(), datePickerMonth.getMonth() + 1, 1))}
            hitSlop={iosIconHitSlop}
            accessibilityRole="button"
            accessibilityLabel="Next month"
          >
            <MaterialIcons name="chevron-right" size={24} color={BLUE} />
          </TouchableOpacity>
        </View>
        <View style={styles.datePickerGrid}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
            <Text key={`${day}-${index}`} style={styles.datePickerWeekday} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}>{day}</Text>
          ))}
          {datePickerDays.map((day, index) => {
            const selected = todayKey(day) === todayKey(datePickerValue);
            const inMonth = day.getMonth() === datePickerMonth.getMonth();
            return (
              <TouchableOpacity
                key={`${todayKey(day)}-${index}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={[styles.datePickerDay, selected && styles.datePickerDaySelected]}
                onPress={() => setDatePickerValue(day)}
              >
                <Text style={[styles.datePickerDayText, iosTabularStyle, !inMonth && styles.datePickerOutsideDay, selected && styles.datePickerDaySelectedText]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{day.getDate()}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.pickerActions}>
          <TouchableOpacity style={styles.pickerCancelButton} onPress={() => setDatePickerVisible(false)} accessibilityRole="button">
            <Text style={styles.pickerCancelText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.pickerConfirmButton} onPress={saveRescheduleDate} accessibilityRole="button">
            <Text style={styles.pickerConfirmText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Done</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return <View style={styles.screen}>
    <FollowUpHeader navigation={navigation} viewMode={viewMode} onChangeView={setViewMode} />
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
      keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
      keyboardShouldPersistTaps={Platform.OS === 'ios' ? 'handled' : undefined}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); load(true); }}
          tintColor={Platform.OS === 'ios' ? BLUE : undefined}
        />
      }
      contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'ios' ? 24 : 24 + bottomInset }]}
    >
      {viewMode === 'calendar' && (
        <View style={styles.calendarCard}>
          <View style={styles.monthHeader}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              hitSlop={iosIconHitSlop}
              onPress={() => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() - 1, 1))}
            >
              <MaterialIcons name="chevron-left" size={24} color="#475569" />
            </TouchableOpacity>
            <Text
              style={styles.monthTitle}
              numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {formatDate(monthDate, { month: 'long', year: 'numeric' })}
            </Text>
            <View style={styles.monthActions}>
              {!isViewingToday && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Jump to today"
                  hitSlop={Platform.OS === 'ios' ? { top: 8, bottom: 8, left: 6, right: 6 } : undefined}
                  onPress={goToToday}
                  style={styles.todayButton}
                >
                  <Text
                    style={styles.todayButtonText}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                  >
                    Today
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Next month"
                hitSlop={iosIconHitSlop}
                onPress={() => setMonthDate(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1))}
              >
                <MaterialIcons name="chevron-right" size={24} color="#475569" />
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.weekLabels}>
            {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(day => (
              <Text
                key={day}
                style={styles.weekLabel}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
              >
                {day}
              </Text>
            ))}
          </View>
          <View style={styles.monthGrid}>
            {monthDays.map((day, i) => {
              const key = todayKey(day);
              const active = key === selectedDate;
              const isToday = key === todayKey(new Date());
              const inMonth = day.getMonth() === monthDate.getMonth();
              const dayData = dateCounts[key];

              let dotColor = null;
              if (dayData) {
                if (dayData.statuses['missed'] || dayData.statuses['escalated']) dotColor = getDotColor('missed');
                else if (dayData.statuses['overdue']) dotColor = getDotColor('overdue');
                else if (dayData.statuses['duetoday']) dotColor = getDotColor('duetoday');
                else if (dayData.statuses['upcoming'] || dayData.statuses['planned']) dotColor = getDotColor('upcoming');
                else if (dayData.statuses['done']) dotColor = getDotColor('done');
              }

              return (
                <TouchableOpacity
                  key={`${key}-${i}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => { setSelectedDate(key); setMonthDate(day); }}
                  style={[
                    styles.monthCell,
                    active && styles.monthCellActive,
                    isToday && !active && styles.monthCellToday,
                    !inMonth && styles.monthCellOutside
                  ]}
                >
                  <Text
                    style={[
                      styles.monthCellText,
                      iosTabularStyle,
                      active && styles.monthCellTextActive,
                      isToday && !active && styles.monthCellTextToday,
                      !inMonth && styles.outsideText
                    ]}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                  >
                    {day.getDate()}
                  </Text>

                  {!!dotColor && <View style={[styles.countDot, { backgroundColor: dotColor }]} />}
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.legendContainer}>
             <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#FF3B30' }]} /><Text style={styles.legendText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>Missed / Escalated</Text></View>
             <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#8E8E93' }]} /><Text style={styles.legendText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>Overdue</Text></View>
             <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#34C759' }]} /><Text style={styles.legendText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>Done</Text></View>
             <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#007AFF' }]} /><Text style={styles.legendText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>Due today</Text></View>
             <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#FF9500' }]} /><Text style={styles.legendText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>Planned / Upcoming</Text></View>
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
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setListTab(tab.key)}
                style={[styles.listTab, active && styles.toggleActive]}
              >
                <Text
                  style={[styles.listTabText, iosTabularStyle, active && styles.toggleTextActive]}
                  numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                >
                  {`${tab.label} ${tabGroups[tab.key].length}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <View style={styles.dayHeader}>
        <View style={Platform.OS === 'ios' ? styles.dayHeaderTextWrap : undefined}>
          <Text
            style={[styles.dayTitle, iosTabularStyle]}
            numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {viewMode === 'list' ? LIST_TABS.find(tab => tab.key === listTab)?.label : `${selectedDate === todayKey(new Date()) ? 'Today' : formatDate(dateFromKey(selectedDate), { weekday: 'short', day: '2-digit', month: 'short' })} · ${formatDate(dateFromKey(selectedDate), { day: '2-digit', month: 'short', year: 'numeric' })}`}
          </Text>
          <Text
            style={[styles.daySubtitle, iosTabularStyle]}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {visibleItems.length} follow-up{visibleItems.length === 1 ? '' : 's'} · {visibleItems.filter(isFollowUpDone).length} done
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={openSchedule}
          accessibilityRole="button"
          accessibilityLabel="Add follow-up"
          hitSlop={Platform.OS === 'ios' ? { top: 4, bottom: 4, left: 4, right: 4 } : undefined}
        >
          <MaterialIcons name="add" size={17} color="#fff" />
          <Text style={styles.addButtonText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>Add</Text>
        </TouchableOpacity>
      </View>

      {loading && items.length === 0 ? <ActivityIndicator color={BLUE} style={{ marginTop: 36 }} /> : visibleItems.length ? renderList() : (
        <View style={styles.empty}>
          <MaterialIcons name="event-available" size={32} color="#9AA8D5" />
          <Text style={styles.emptyTitle} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{emptyTitle}</Text>
          <Text style={styles.emptyText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{emptyBody}</Text>
          <TouchableOpacity onPress={openSchedule} style={styles.emptyAdd} accessibilityRole="button">
            <Text style={styles.emptyAddText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>+ Add follow-up</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>

    <Modal
      visible={sheetVisible}
      transparent
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={() => setSheetVisible(false)}
    >
      <KeyboardAvoidingView
        style={styles.flexFill}
        behavior="padding"
        enabled={Platform.OS === 'ios'}
      >
        <View style={[styles.sheetBackdrop, iosSheetOverlayPadding, { paddingBottom: Platform.OS === 'ios' ? 0 : sheetKeyboardOffset }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetVisible(false)} />
        <View style={[styles.sheet, { maxHeight: keyboardHeight > 0 ? '94%' : '88%', paddingBottom: sheetBottomPadding }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <View style={Platform.OS === 'ios' ? styles.sheetHeaderTextWrap : undefined}>
              <Text style={styles.sheetTitle} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Schedule follow-up</Text>
              <Text style={[styles.selectedScheduleDate, iosTabularStyle]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{formatDate(scheduledDate, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</Text>
            </View>
            <TouchableOpacity
              onPress={() => { setSheetVisible(false); setCustomSlotsVisible(false); setTimePickerTarget(null); }}
              style={styles.closeButton}
              hitSlop={Platform.OS === 'ios' ? { top: 8, bottom: 8, left: 8, right: 8 } : undefined}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <MaterialIcons name="close" size={20} color="#667085" />
            </TouchableOpacity>
          </View>
          <ScrollView
            ref={scheduleScrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
            contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Lead</Text>
            <TouchableOpacity
              style={styles.selectField}
              onPress={() => {
                if (Platform.OS === 'ios') Keyboard.dismiss();
                setLeadPickerVisible(true);
              }}
            >
              <Text style={[styles.selectText, !selectedLead && styles.placeholder]} numberOfLines={1} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{selectedLead?.studentName ?? 'Select a lead'}</Text>
              <MaterialIcons name="keyboard-arrow-down" size={22} color="#475569" />
            </TouchableOpacity>
            <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Type</Text>
            <View style={styles.chipsRow}>
              {COMMUNICATIONS.map(type => (
                <TouchableOpacity
                  key={type.id}
                  onPress={() => setCommunicationType(type)}
                  hitSlop={Platform.OS === 'ios' ? { top: 4, bottom: 4, left: 2, right: 2 } : undefined}
                  style={[styles.choiceChip, communicationType.id === type.id && styles.choiceChipActive]}
                >
                  <Text style={[styles.choiceText, communicationType.id === type.id && styles.choiceTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{type.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.timeLabelRow}>
              <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Time *</Text>
              <View style={styles.timeModeSwitch}>
                {(['slots', 'custom'] as const).map(mode => (
                  <TouchableOpacity
                    key={mode}
                    accessibilityRole="button"
                    accessibilityState={{ selected: timeMode === mode }}
                    hitSlop={Platform.OS === 'ios' ? { top: 8, bottom: 8, left: 6, right: 6 } : undefined}
                    onPress={() => { setTimeMode(mode); setTimePickerTarget(null); setCustomSlotsVisible(false); }}
                    style={[styles.timeModeButton, timeMode === mode && styles.timeModeButtonActive]}
                  >
                    <Text style={[styles.timeModeText, timeMode === mode && styles.timeModeTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{mode === 'slots' ? 'Slots' : 'Custom'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TouchableOpacity style={styles.selectField} onPress={() => timeMode === 'slots' ? setCustomSlotsVisible(value => !value) : openCustomTimePicker('schedule')}>
              <MaterialIcons name="schedule" size={17} color={BLUE} />
              <Text style={[styles.selectText, iosTabularStyle]} numberOfLines={1} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{formatTime(`${String(scheduledTime.getHours()).padStart(2, '0')}:${String(scheduledTime.getMinutes()).padStart(2, '0')}:00`).toUpperCase()}</Text>
              <MaterialIcons name="keyboard-arrow-down" size={22} color="#475569" />
            </TouchableOpacity>

            {timeMode === 'slots' && customSlotsVisible && (
              <ScrollView
                style={styles.customTimeList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
              >
                {CUSTOM_TIME_SLOTS.map(slot => {
                  const active = scheduledTime.getHours() === slot.hour && scheduledTime.getMinutes() === slot.minute;
                  return (
                    <TouchableOpacity key={slot.label} style={[styles.customTimeOption, active && styles.customTimeOptionActive]} onPress={() => { const next = new Date(scheduledTime); next.setHours(slot.hour, slot.minute, 0, 0); setScheduledTime(next); setCustomSlotsVisible(false); }}>
                      <Text style={[styles.customTimeOptionText, iosTabularStyle, active && styles.customTimeOptionTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{slot.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Remark</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              onFocus={() => {
                remarkFocusedRef.current = 'schedule';
                setTimeout(() => scheduleScrollRef.current?.scrollToEnd({ animated: true }), 120);
              }}
              onBlur={() => {
                if (remarkFocusedRef.current === 'schedule') remarkFocusedRef.current = null;
              }}
              placeholder="Enter remarks"
              placeholderTextColor="#98A2B3"
              style={styles.noteInput}
              multiline
              maxLength={500}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            />
            <TouchableOpacity style={styles.saveButton} onPress={saveFollowUp} accessibilityRole="button">
              <Text style={styles.saveButtonText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Save follow-up</Text>
            </TouchableOpacity>
            <View style={{ height: 20 }} />
          </ScrollView>
        </View>
      </View>
      </KeyboardAvoidingView>
      {Platform.OS === 'ios' && leadPickerVisible ? leadPickerOverlay : null}
      {Platform.OS === 'ios' && timePickerTarget === 'schedule' ? timePickerOverlay : null}
    </Modal>

    {/* ---- Searchable lead picker (modal with name + phone search) ---- */}
    {Platform.OS !== 'ios' && (
      <Modal visible={leadPickerVisible} transparent animationType="fade" onRequestClose={() => setLeadPickerVisible(false)}>
        {leadPickerOverlay}
      </Modal>
    )}

    <Modal
      visible={!!doneTarget}
      transparent
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={() => setDoneTarget(null)}
    >
      <KeyboardAvoidingView
        style={styles.flexFill}
        behavior="padding"
        enabled={Platform.OS === 'ios'}
      >
        <View style={[styles.sheetBackdrop, iosSheetOverlayPadding, { paddingBottom: Platform.OS === 'ios' ? 0 : sheetKeyboardOffset }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setDoneTarget(null)} />
        <View style={[styles.sheet, { maxHeight: keyboardHeight > 0 ? '94%' : '88%', paddingBottom: sheetBottomPadding }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <View style={Platform.OS === 'ios' ? styles.sheetHeaderTextWrap : undefined}>
              <Text style={styles.sheetTitle} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Mark follow-up as done</Text>
              <Text style={styles.sheetSubtitle} numberOfLines={Platform.OS === 'ios' ? 1 : undefined} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{doneTarget?.lead?.studentName ?? 'Selected lead'}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setDoneTarget(null)}
              hitSlop={iosIconHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <MaterialIcons name="close" size={22} color="#667085" />
            </TouchableOpacity>
          </View>
          <ScrollView
            ref={doneScrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
            contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Completion remark *</Text>
            <TextInput
              value={doneRemark}
              onChangeText={setDoneRemark}
              onFocus={() => {
                remarkFocusedRef.current = 'done';
                setTimeout(() => doneScrollRef.current?.scrollToEnd({ animated: true }), 120);
              }}
              onBlur={() => {
                if (remarkFocusedRef.current === 'done') remarkFocusedRef.current = null;
              }}
              placeholder="What happened during this follow-up?"
              placeholderTextColor="#98A2B3"
              style={styles.noteInput}
              multiline
              maxLength={500}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            />
            <TouchableOpacity style={styles.saveButton} onPress={doDone} accessibilityRole="button">
              <Text style={styles.saveButtonText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Save and mark done</Text>
            </TouchableOpacity>
            <View style={{ height: 12 }} />
          </ScrollView>
        </View>
      </View>
      </KeyboardAvoidingView>
    </Modal>

    <Modal
      visible={!!rescheduleTarget}
      transparent
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={() => setRescheduleTarget(null)}
    >
      <KeyboardAvoidingView
        style={styles.flexFill}
        behavior="padding"
        enabled={Platform.OS === 'ios'}
      >
        <View style={[styles.sheetBackdrop, iosSheetOverlayPadding, { paddingBottom: Platform.OS === 'ios' ? 0 : sheetKeyboardOffset }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setRescheduleTarget(null)} />
        <View style={[styles.sheet, { maxHeight: keyboardHeight > 0 ? '94%' : '88%', paddingBottom: sheetBottomPadding }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <View style={Platform.OS === 'ios' ? styles.sheetHeaderTextWrap : undefined}>
              <Text style={styles.sheetTitle} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Reschedule follow-up</Text>
              <Text style={styles.sheetSubtitle} numberOfLines={Platform.OS === 'ios' ? 1 : undefined} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{rescheduleTarget?.lead?.studentName ?? 'Selected lead'}</Text>
            </View>
            <TouchableOpacity
              onPress={() => setRescheduleTarget(null)}
              hitSlop={iosIconHitSlop}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <MaterialIcons name="close" size={22} color="#667085" />
            </TouchableOpacity>
          </View>
          <ScrollView
            ref={rescheduleScrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
            contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>New date</Text>
            <TouchableOpacity style={styles.selectField} onPress={openRescheduleDatePicker}>
              <Text style={[styles.selectText, iosTabularStyle]} numberOfLines={1} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{formatDate(rescheduleDate, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
              <MaterialIcons name="calendar-today" size={18} color={BLUE} />
            </TouchableOpacity>
            <View style={styles.timeLabelRow}>
              <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>New time</Text>
              <View style={styles.timeModeSwitch}>
                {(['slots', 'custom'] as const).map(mode => (
                  <TouchableOpacity
                    key={mode}
                    accessibilityRole="button"
                    accessibilityState={{ selected: rescheduleTimeMode === mode }}
                    hitSlop={Platform.OS === 'ios' ? { top: 8, bottom: 8, left: 6, right: 6 } : undefined}
                    onPress={() => { setRescheduleTimeMode(mode); setTimePickerTarget(null); setRescheduleSlotsVisible(false); }}
                    style={[styles.timeModeButton, rescheduleTimeMode === mode && styles.timeModeButtonActive]}
                  >
                    <Text style={[styles.timeModeText, rescheduleTimeMode === mode && styles.timeModeTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{mode === 'slots' ? 'Slots' : 'Custom'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TouchableOpacity style={styles.selectField} onPress={() => rescheduleTimeMode === 'slots' ? setRescheduleSlotsVisible(value => !value) : openCustomTimePicker('reschedule')}>
              <Text style={[styles.selectText, iosTabularStyle]} numberOfLines={1} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>{formatTime(`${String(rescheduleTime.getHours()).padStart(2, '0')}:${String(rescheduleTime.getMinutes()).padStart(2, '0')}:00`).toUpperCase()}</Text>
              <MaterialIcons name="schedule" size={18} color={BLUE} />
            </TouchableOpacity>
            {rescheduleTimeMode === 'slots' && rescheduleSlotsVisible && (
              <ScrollView
                style={styles.customTimeList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
              >
                {CUSTOM_TIME_SLOTS.map(slot => {
                  const active = rescheduleTime.getHours() === slot.hour && rescheduleTime.getMinutes() === slot.minute;
                  return (
                    <TouchableOpacity key={slot.label} style={[styles.customTimeOption, active && styles.customTimeOptionActive]} onPress={() => { const next = new Date(rescheduleTime); next.setHours(slot.hour, slot.minute, 0, 0); setRescheduleTime(next); setRescheduleSlotsVisible(false); }}>
                      <Text style={[styles.customTimeOptionText, iosTabularStyle, active && styles.customTimeOptionTextActive]} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}>{slot.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
            <Text style={styles.fieldLabel} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Reason</Text>
            <TextInput
              value={rescheduleReason}
              onChangeText={setRescheduleReason}
              onFocus={() => {
                remarkFocusedRef.current = 'reschedule';
                setTimeout(() => rescheduleScrollRef.current?.scrollToEnd({ animated: true }), 120);
              }}
              onBlur={() => {
                if (remarkFocusedRef.current === 'reschedule') remarkFocusedRef.current = null;
              }}
              placeholder="Reason for rescheduling"
              placeholderTextColor="#98A2B3"
              style={styles.noteInput}
              multiline
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            />
            <TouchableOpacity style={styles.saveButton} onPress={saveReschedule} accessibilityRole="button">
              <Text style={styles.saveButtonText} maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}>Save new schedule</Text>
            </TouchableOpacity>
            <View style={{ height: 12 }} />
          </ScrollView>
        </View>
      </View>
      </KeyboardAvoidingView>
      {Platform.OS === 'ios' && timePickerTarget === 'reschedule' ? timePickerOverlay : null}
      {Platform.OS === 'ios' && datePickerVisible ? datePickerOverlay : null}
    </Modal>

    {Platform.OS !== 'ios' && (
      <Modal visible={timePickerTarget !== null} transparent animationType="fade" onRequestClose={() => setTimePickerTarget(null)}>
        {timePickerOverlay}
      </Modal>
    )}

    {Platform.OS !== 'ios' && (
      <Modal visible={datePickerVisible} transparent animationType="fade" onRequestClose={() => setDatePickerVisible(false)}>
        {datePickerOverlay}
      </Modal>
    )}

  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F7FB' },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 21, fontWeight: '800', color: '#172033' },
  subtitle: { fontSize: 11, color: '#7B8498', marginTop: 2 },
  toggle: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10 },
  toggleButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 7 },
  toggleActive: {
    backgroundColor: '#fff',
    elevation: 1,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.08,
          shadowRadius: 2,
        }
      : null),
  },
  toggleText: { color: '#7B8498', fontSize: 11, fontWeight: '600' },
  toggleTextActive: { color: BLUE },
  content: { paddingHorizontal: 12, paddingBottom: 24 },

  calendarCard: { backgroundColor: '#fff', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#E8ECF4', marginBottom: 12 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  monthTitle: { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '800', color: '#253047' },
  monthActions: { flexDirection: 'row', alignItems: 'center' },
  todayButton: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 7, backgroundColor: '#EEF2FF', marginRight: 2 },
  todayButtonText: { color: BLUE, fontSize: 11, fontWeight: '700' },
  weekLabels: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 6 },
  weekLabel: { width: '13.8%', textAlign: 'center', fontSize: 9, color: '#8992A5', fontWeight: '700' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },

  monthCell: {
    width: '14.285%',
    height: Platform.OS === 'ios' ? 44 : 42,
    borderWidth: 1,
    borderColor: '#EDF0F6',
    borderRadius: 7,
    marginBottom: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthCellActive: { backgroundColor: '#EAF0FF', borderColor: BLUE },
  monthCellToday: { borderColor: BLUE, borderWidth: 1.5 },
  monthCellOutside: { backgroundColor: '#FAFBFD' },
  monthCellText: { fontSize: 11, color: '#344054' },
  monthCellTextActive: { color: BLUE, fontWeight: '800' },
  monthCellTextToday: { color: BLUE, fontWeight: '800' },
  outsideText: { color: '#C1C7D2' },
  countDot: { width: 4, height: 4, borderRadius: 2, marginTop: 2 },
  countDotActive: { backgroundColor: BLUE },

  legendContainer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginTop: 12, gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 9, color: '#667085', fontWeight: '500' },

  weekStrip: { flexDirection: 'row', gap: 5, marginBottom: 13 },
  weekDay: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7, borderRadius: 11, backgroundColor: '#fff', borderWidth: 1, borderColor: '#EDF0F6' },
  weekDayActive: { backgroundColor: BLUE, borderColor: BLUE },
  weekName: { fontSize: 9, color: '#737D91', fontWeight: '600' },
  weekNameActive: { color: '#DDE5FF' },
  weekNumber: { fontSize: 14, fontWeight: '800', color: '#263248', marginTop: 3 },
  weekNumberActive: { color: '#fff' },
  weekDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#F59E0B', marginTop: 3 },
  weekDotActive: { backgroundColor: '#fff' },

  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  dayHeaderTextWrap: { flex: 1, minWidth: 0, marginRight: 8 },
  dayTitle: { fontSize: 13, fontWeight: '800', color: '#253047' },
  daySubtitle: { fontSize: 10, color: '#8992A5', marginTop: 2 },
  addButton: {
    backgroundColor: BLUE,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    ...(Platform.OS === 'ios' ? { minHeight: 40, flexShrink: 0 } : null),
  },
  addButtonText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  followCard: { backgroundColor: '#fff', borderRadius: 12, padding: 11, borderWidth: 1, borderColor: '#E8ECF4', marginBottom: 8, overflow: 'hidden' },
  doneCard: { backgroundColor: '#FBFCFE' },
  cardTop: { flexDirection: 'row', gap: 9 },
  statusDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: '#D6DDEB', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  statusDotDone: { backgroundColor: '#13A66A', borderColor: '#13A66A' },
  cardBody: { flex: 1 },
  timeLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { fontSize: 11, fontWeight: '800', color: BLUE },
  typeChip: { fontSize: 9, color: '#596579', backgroundColor: '#F0F3F9', borderRadius: 5, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 3 },
  statusChip: { fontSize: 9, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' },
  doneChip: { color: '#07865A', backgroundColor: '#DDF8EC' },
  dueChip: { color: '#2449C4', backgroundColor: '#E8EEFF' },
  upcomingChip: { color: '#8A5B00', backgroundColor: '#FFF3D7' },
  leadName: { color: '#263248', fontSize: 12, fontWeight: '800', marginTop: 5 },
  mutedText: { color: '#9AA3B2' },
  leadMeta: { color: '#8992A5', fontSize: 10, marginTop: 2 },
  remark: { color: '#657086', fontSize: 11, marginTop: 6, backgroundColor: '#F7F9FC', borderRadius: 7, padding: 8 },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, marginLeft: 27 },
  actionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderColor: '#E0E5EF', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 7 },
  actionPrimary: { backgroundColor: BLUE, borderColor: BLUE },
  actionText: { fontSize: 10, color: '#475569', fontWeight: '600' },
  actionTextPrimary: { color: '#fff' },
  cardBusy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 22, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E8ECF4' },
  emptyTitle: { fontSize: 13, fontWeight: '800', color: '#344054', marginTop: 10 },
  emptyText: { fontSize: 11, color: '#8992A5', textAlign: 'center', lineHeight: 17, marginTop: 5 },
  emptyAdd: {
    marginTop: 13,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 8,
    ...(Platform.OS === 'ios' ? { minHeight: 44, justifyContent: 'center' } : null),
  },
  emptyAddText: { color: BLUE, fontWeight: '700', fontSize: 11 },
  listHint: { fontSize: 10, color: '#8992A5', textAlign: 'center', marginTop: 10 },

  listTabs: { flexDirection: 'row', backgroundColor: '#E9EDF6', padding: 3, borderRadius: 10, marginTop: 10, marginBottom: 13 },
  listTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 7,
    ...(Platform.OS === 'ios' ? { minHeight: 44 } : null),
  },
  listTabText: { color: '#7B8498', fontSize: 11, fontWeight: '600' },
  groupTitle: { fontSize: 11, fontWeight: '800', color: '#253047', marginTop: 4, marginBottom: 6 },

  themePickerCard: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#DCE5FF',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.16,
          shadowRadius: 18,
        }
      : null),
  },
  clockColumns: { flexDirection: 'row', gap: 8, marginTop: 6 },
  clockColumnWrap: { flex: 1, minWidth: 0 },
  clockColumnLabel: { color: BLUE, fontSize: 9, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  clockColumn: { height: 190, borderRadius: 10, backgroundColor: '#F5F7FF', padding: 4 },
  clockOption: {
    minHeight: Platform.OS === 'ios' ? 40 : 34,
    marginBottom: 3,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockOptionActive: { backgroundColor: BLUE },
  clockOptionText: { color: '#344054', fontSize: 13, fontWeight: '600' },
  clockOptionTextActive: { color: '#FFFFFF', fontWeight: '800' },
  periodOptions: { gap: 6 },
  periodOption: { minHeight: 44, backgroundColor: '#F5F7FF' },
  pickerActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 9, marginTop: 14 },
  pickerCancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#DCE5FF',
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'ios' ? { minHeight: 44, justifyContent: 'center' } : null),
  },
  pickerCancelText: { color: BLUE, fontWeight: '700', fontSize: 12 },
  pickerConfirmButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: BLUE,
    ...(Platform.OS === 'ios' ? { minHeight: 44, justifyContent: 'center' } : null),
  },
  pickerConfirmText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },

  datePickerMonthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 8 },
  datePickerMonthText: { color: BLUE, fontSize: 14, fontWeight: '800' },
  datePickerGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  datePickerWeekday: { width: '14.285%', textAlign: 'center', color: BLUE, fontSize: 10, fontWeight: '800', paddingVertical: 6 },
  datePickerDay: { width: '14.285%', height: Platform.OS === 'ios' ? 42 : 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19, marginVertical: 1 },
  datePickerDaySelected: { backgroundColor: BLUE },
  datePickerDayText: { color: '#344054', fontSize: 12 },
  datePickerOutsideDay: { color: '#B8C3DF' },
  datePickerDaySelectedText: { color: '#FFFFFF', fontWeight: '800' },

  selectedScheduleDate: { alignSelf: 'flex-start', color: '#253047', fontSize: 15, fontWeight: '800', marginTop: 3 },
  timeLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timeModeSwitch: { flexDirection: 'row', gap: 5, marginTop: 7 },
  timeModeButton: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  timeModeButtonActive: { backgroundColor: '#EEF2FF' },
  timeModeText: { color: BLUE, fontSize: 11, fontWeight: '600' },
  timeModeTextActive: { color: BLUE, fontWeight: '800' },
  customTimeList: { maxHeight: 170, borderWidth: 1, borderColor: '#DDE3EF', borderRadius: 9, marginTop: 5 },
  customTimeOption: {
    minHeight: Platform.OS === 'ios' ? 44 : 36,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2F7',
  },
  customTimeOptionActive: { backgroundColor: '#EEF2FF' },
  customTimeOptionText: { color: '#344054', fontSize: 12 },
  customTimeOptionTextActive: { color: BLUE, fontWeight: '800' },

  flexFill: { flex: 1 },
  inlineModalLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 20 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.48)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 9,
    paddingBottom: Platform.OS === 'ios' ? 22 : 14,
    maxHeight: '88%',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.12,
          shadowRadius: 12,
        }
      : null),
  },
  sheetHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#D0D5DD', alignSelf: 'center', marginBottom: 14 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetHeaderTextWrap: { flex: 1, minWidth: 0, marginRight: 8 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: '#1D2939' },
  sheetSubtitle: { fontSize: 11, color: '#8992A5', marginTop: 3 },
  closeButton: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#F2F4F7', alignItems: 'center', justifyContent: 'center' },
  fieldLabel: { fontSize: 11, fontWeight: '800', color: '#344054', marginTop: 9, marginBottom: 6 },
  selectField: {
    minHeight: Platform.OS === 'ios' ? 44 : 43,
    borderWidth: 1,
    borderColor: '#DDE3EF',
    borderRadius: 9,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectText: { flex: 1, fontSize: 12, color: '#344054', ...(Platform.OS === 'ios' ? { minWidth: 0 } : null) },
  placeholder: { color: '#98A2B3' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choiceChip: {
    borderWidth: 1,
    borderColor: '#E0E5EF',
    borderRadius: 18,
    paddingHorizontal: 11,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'ios' ? { minHeight: 38 } : null),
  },
  choiceChipActive: { backgroundColor: '#EEF2FF', borderColor: BLUE },
  choiceText: { fontSize: 11, color: '#475569', fontWeight: '600' },
  choiceTextActive: { fontSize: 11, color: BLUE, fontWeight: '700' },
  noteInput: {
    minHeight: Platform.OS === 'ios' ? 44 : 42,
    borderWidth: 1,
    borderColor: '#DDE3EF',
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 10,
    fontSize: 12,
    color: '#344054',
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    ...(Platform.OS === 'ios' ? { minHeight: 46 } : null),
  },
  saveButtonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  pickerBackdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.48)', justifyContent: 'center', alignItems: 'center', padding: 22 },
  leadPicker: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 18,
    maxHeight: '75%',
    padding: 16,
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.16,
          shadowRadius: 18,
        }
      : null),
  },
  leadOption: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F2F7',
    ...(Platform.OS === 'ios' ? { minHeight: 44, justifyContent: 'center' } : null),
  },
  leadOptionName: { color: '#263248', fontSize: 13, fontWeight: '700' },

  leadSearchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#DDE3EF',
    borderRadius: 10,
    paddingHorizontal: 11,
    marginBottom: 10,
    backgroundColor: '#F8FAFC',
  },
  leadSearchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#344054',
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
  },
  leadEmpty: { alignItems: 'center', paddingVertical: 26, gap: 8 },
  leadEmptyText: { color: '#8992A5', fontSize: 12, textAlign: 'center' },

  toast: {
    position: 'absolute',
    bottom: 75,
    alignSelf: 'center',
    backgroundColor: '#1D2939',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    elevation: 8,
    maxWidth: '88%',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.18,
          shadowRadius: 8,
        }
      : null),
  },
  toastText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
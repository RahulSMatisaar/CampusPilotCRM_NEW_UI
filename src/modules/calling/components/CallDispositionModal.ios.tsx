import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextStyle,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showToast } from '../../../components/Toast';
import {
  formatIstDateKey,
  formatIstTime,
  getCurrentIstSelection,
  istSelectionToUtcIso,
  isUtcScheduleInFuture,
  type IstDateTimeSelection,
} from '../../../utils/istSchedulingTime';
import {
  ManualCallDispositionError,
  submitManualCallDisposition,
  type ManualCallOutcome,
  type SubmitManualCallDispositionResult,
} from '../services/iosCallLogService.ios';
import type { PendingIosCall } from '../services/iosCallSession.ios';

export interface CallDispositionModalProps {
  visible: boolean;
  session: PendingIosCall | null;
  onClose: () => void;
  onSubmitted?: (result: SubmitManualCallDispositionResult) => void;
}

type CalendarDay = { key: string; day: number; inMonth: boolean };

interface SavedProgress {
  callId: number;
  callDetailsSaved: boolean;
  noteSaved: boolean;
  followUpSaved: boolean;
}

const BLUE = '#596AF0';
const BLUE_DARK = '#344DB5';
const IST_OFFSET_MS = 330 * 60_000;
const TABULAR_NUMS: TextStyle = { fontVariant: ['tabular-nums'] };
const CLOSE_HIT_SLOP = { top: 11, bottom: 11, left: 11, right: 11 };
const NAV_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const pad2 = (value: number) => String(value).padStart(2, '0');

const getNextDefaultIstSlot = (): IstDateTimeSelection => {
  const nowIstMs = Date.now() + IST_OFFSET_MS;
  const thirtyMinMs = 30 * 60_000;
  const targetIstMs = Math.ceil((nowIstMs + 15 * 60_000) / thirtyMinMs) * thirtyMinMs;
  const shifted = new Date(targetIstMs);
  return {
    dateKey: shifted.toISOString().slice(0, 10),
    time: `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`,
  };
};

const getOffsetIstSlot = (offsetMinutes: number): IstDateTimeSelection => {
  const target = new Date(Date.now() + IST_OFFSET_MS + offsetMinutes * 60_000);
  return {
    dateKey: target.toISOString().slice(0, 10),
    time: `${pad2(target.getUTCHours())}:${pad2(target.getUTCMinutes())}`,
  };
};

const getTomorrowMorningIstSlot = (): IstDateTimeSelection => {
  const current = getCurrentIstSelection();
  const [year, month, day] = current.dateKey.split('-').map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1));
  return {
    dateKey: `${tomorrow.getUTCFullYear()}-${pad2(tomorrow.getUTCMonth() + 1)}-${pad2(tomorrow.getUTCDate())}`,
    time: '11:00',
  };
};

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

const OUTCOME_OPTIONS: Array<{
  value: ManualCallOutcome;
  label: string;
  subtitle: string;
  icon: string;
  accentColor: string;
  accentBg: string;
}> = [
  {
    value: 'answered',
    label: 'Answered',
    subtitle: 'Connected and spoke with the lead',
    icon: 'call',
    accentColor: '#18A66A',
    accentBg: '#E9F8F1',
  },
  {
    value: 'not_answered',
    label: 'Not Answered',
    subtitle: 'No answer, busy, or unreachable',
    icon: 'call-missed-outgoing',
    accentColor: '#D97706',
    accentBg: '#FEF3C7',
  },
  {
    value: 'follow_up_required',
    label: 'Follow-up Required',
    subtitle: 'Answered and needs a scheduled follow-up',
    icon: 'event',
    accentColor: BLUE,
    accentBg: '#EEF0FF',
  },
];

export default function CallDispositionModal({
  visible,
  session,
  onClose,
  onSubmitted,
}: CallDispositionModalProps) {
  const insets = useSafeAreaInsets();
  const initialSlot = useMemo(() => getNextDefaultIstSlot(), []);

  const [outcome, setOutcome] = useState<ManualCallOutcome | null>(null);
  const [notes, setNotes] = useState('');
  const [followUpDateKey, setFollowUpDateKey] = useState(initialSlot.dateKey);
  const [followUpTime, setFollowUpTime] = useState(initialSlot.time);
  const [monthKey, setMonthKey] = useState(getMonthKey(initialSlot.dateKey));
  const [inlinePicker, setInlinePicker] = useState<'date' | 'time' | null>(null);
  const [pickerHour, setPickerHour] = useState(11);
  const [pickerMinute, setPickerMinute] = useState(30);
  const [pickerPeriod, setPickerPeriod] = useState<'AM' | 'PM'>('AM');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [savedProgress, setSavedProgress] = useState<SavedProgress | null>(null);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollViewRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!visible || !session) {
      return;
    }

    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    const nextSlot = getNextDefaultIstSlot();
    setOutcome(null);
    setNotes('');
    setFollowUpDateKey(nextSlot.dateKey);
    setFollowUpTime(nextSlot.time);
    setMonthKey(getMonthKey(nextSlot.dateKey));
    setInlinePicker(null);
    setSubmitting(false);
    setErrorMessage(null);
    setSuccessMessage(null);
    setSavedProgress(null);
  }, [visible, session?.callId]);

  const calendarDays = useMemo(() => buildCalendarDays(monthKey), [monthKey]);
  const monthLabel = formatIstDateKey(monthKey, { month: 'long', year: 'numeric' });
  const todayKey = getCurrentIstSelection().dateKey;

  const isCallDetailsLocked = Boolean(
    session &&
      savedProgress &&
      savedProgress.callId === session.callId &&
      savedProgress.callDetailsSaved,
  );

  const isScheduleValidFuture = useMemo(() => {
    try {
      const utcIso = istSelectionToUtcIso(followUpDateKey, followUpTime);
      return isUtcScheduleInFuture(utcIso);
    } catch {
      return false;
    }
  }, [followUpDateKey, followUpTime]);

  const handleDismiss = () => {
    if (submitting) {
      return;
    }
    if (inlinePicker) {
      setInlinePicker(null);
      return;
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    onClose();
  };

  const openDatePicker = () => {
    Keyboard.dismiss();
    setMonthKey(getMonthKey(followUpDateKey));
    setInlinePicker('date');
  };

  const openTimePicker = () => {
    Keyboard.dismiss();
    const [hour24 = 11, minute = 30] = followUpTime.split(':').map(Number);
    setPickerHour(hour24 % 12 || 12);
    setPickerMinute(minute);
    setPickerPeriod(hour24 >= 12 ? 'PM' : 'AM');
    setInlinePicker('time');
  };

  const confirmTime = () => {
    const hour24 = (pickerHour % 12) + (pickerPeriod === 'PM' ? 12 : 0);
    setFollowUpTime(`${pad2(hour24)}:${pad2(pickerMinute)}`);
    setInlinePicker(null);
    setErrorMessage(null);
  };

  const applyPresetSlot = (slot: IstDateTimeSelection) => {
    setFollowUpDateKey(slot.dateKey);
    setFollowUpTime(slot.time);
    setMonthKey(getMonthKey(slot.dateKey));
    setErrorMessage(null);
  };

  const handleSave = async () => {
    if (!session || submitting || successMessage) {
      return;
    }

    if (!outcome) {
      setErrorMessage('Please select a call outcome before saving.');
      return;
    }

    if (outcome === 'follow_up_required') {
      try {
        const utcIso = istSelectionToUtcIso(followUpDateKey, followUpTime);
        if (!isUtcScheduleInFuture(utcIso)) {
          setErrorMessage('Please choose a future IST date and time for the follow-up.');
          return;
        }
      } catch (err: any) {
        setErrorMessage(err?.message || 'Please choose a valid IST date and time.');
        return;
      }
    }

    Keyboard.dismiss();
    setSubmitting(true);
    setErrorMessage(null);

    const activeProgress =
      savedProgress && savedProgress.callId === session.callId
        ? savedProgress
        : null;

    try {
      const result = await submitManualCallDisposition({
        callId: session.callId,
        leadId: session.leadId,
        phoneNumber: session.phoneNumber,
        callStartedAt: session.callStartedAt,
        source: session.source,
        outcome,
        notes,
        followUpDateKey: outcome === 'follow_up_required' ? followUpDateKey : undefined,
        followUpTime: outcome === 'follow_up_required' ? followUpTime : undefined,
        callDetailsAlreadySaved: activeProgress?.callDetailsSaved ?? false,
        noteAlreadySaved: activeProgress?.noteSaved ?? false,
        followUpAlreadySaved: activeProgress?.followUpSaved ?? false,
      });

      const confirmation =
        outcome === 'follow_up_required'
          ? 'Call logged and follow-up scheduled.'
          : 'Call logged successfully.';

      setSuccessMessage(confirmation);
      showToast(confirmation);
      onSubmitted?.(result);

      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        onClose();
      }, 650);
    } catch (error: any) {
      if (error instanceof ManualCallDispositionError) {
        setSavedProgress({
          callId: session.callId,
          callDetailsSaved: error.callDetailsSaved,
          noteSaved: error.noteSaved,
          followUpSaved: error.followUpSaved,
        });
        setErrorMessage(error.message);
      } else {
        setErrorMessage(error?.message || 'Unable to log call. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!visible || !session) {
    return null;
  }

  const displayLeadName = session.leadName || `Lead #${session.leadId}`;
  const isRetry = Boolean(errorMessage && isCallDetailsLocked);

  const datePickerOverlay = (
    <View
      style={[
        styles.inlineModalLayer,
        styles.pickerBackdrop,
        {
          paddingTop: Math.max(insets.top, 18),
          paddingBottom: Math.max(insets.bottom, 18),
        },
      ]}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setInlinePicker(null)} />
      <View style={styles.pickerCard}>
        <View style={styles.pickerHeader}>
          <View style={styles.pickerHeaderText}>
            <Text style={styles.pickerTitle} maxFontSizeMultiplier={1.25}>
              Select Follow-up Date
            </Text>
            <Text style={[styles.pickerSubtitle, TABULAR_NUMS]} maxFontSizeMultiplier={1.2}>
              {formatIstDateKey(followUpDateKey)}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => setInlinePicker(null)}
            hitSlop={CLOSE_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Close date picker"
          >
            <MaterialIcons name="close" size={22} color="#667085" />
          </TouchableOpacity>
        </View>

        <View style={styles.monthHeader}>
          <TouchableOpacity
            style={styles.monthNavButton}
            onPress={() => setMonthKey(shiftMonth(monthKey, -1))}
            hitSlop={NAV_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Previous month"
          >
            <MaterialIcons name="chevron-left" size={24} color={BLUE_DARK} />
          </TouchableOpacity>
          <Text style={styles.monthText} maxFontSizeMultiplier={1.2}>
            {monthLabel}
          </Text>
          <TouchableOpacity
            style={styles.monthNavButton}
            onPress={() => setMonthKey(shiftMonth(monthKey, 1))}
            hitSlop={NAV_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Next month"
          >
            <MaterialIcons name="chevron-right" size={24} color={BLUE_DARK} />
          </TouchableOpacity>
        </View>

        <View style={styles.calendarGrid}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((weekday, index) => (
            <Text
              key={`${weekday}-${index}`}
              style={styles.weekday}
              maxFontSizeMultiplier={1.15}
            >
              {weekday}
            </Text>
          ))}
          {calendarDays.map((day, index) => {
            const selected = day.key === followUpDateKey;
            const past = day.key < todayKey;
            return (
              <TouchableOpacity
                key={`${day.key}-${index}`}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: past }}
                style={[
                  styles.calendarDay,
                  selected && styles.calendarDaySelected,
                  past && styles.calendarDayDisabled,
                ]}
                disabled={past}
                onPress={() => {
                  setFollowUpDateKey(day.key);
                  if (!day.inMonth) {
                    setMonthKey(getMonthKey(day.key));
                  }
                  setErrorMessage(null);
                  setInlinePicker(null);
                }}
              >
                <Text
                  style={[
                    styles.calendarDayText,
                    TABULAR_NUMS,
                    !day.inMonth && styles.outsideDay,
                    selected && styles.calendarDaySelectedText,
                  ]}
                  maxFontSizeMultiplier={1.2}
                >
                  {day.day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.pickerActions}>
          <TouchableOpacity
            style={styles.pickerConfirmButton}
            accessibilityRole="button"
            onPress={() => setInlinePicker(null)}
          >
            <Text style={styles.pickerConfirmText} maxFontSizeMultiplier={1.2}>
              Done
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const timePickerOverlay = (
    <View
      style={[
        styles.inlineModalLayer,
        styles.pickerBackdrop,
        {
          paddingTop: Math.max(insets.top, 18),
          paddingBottom: Math.max(insets.bottom, 18),
        },
      ]}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setInlinePicker(null)} />
      <View style={styles.pickerCard}>
        <View style={styles.pickerHeader}>
          <View style={styles.pickerHeaderText}>
            <Text style={styles.pickerTitle} maxFontSizeMultiplier={1.25}>
              Select Follow-up Time
            </Text>
            <Text style={styles.pickerSubtitle} maxFontSizeMultiplier={1.2}>
              Choose hour, minute, and period (IST)
            </Text>
          </View>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => setInlinePicker(null)}
            hitSlop={CLOSE_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Close time picker"
          >
            <MaterialIcons name="close" size={22} color="#667085" />
          </TouchableOpacity>
        </View>

        <View style={styles.clockColumns}>
          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={1.15}>
              HOUR
            </Text>
            <ScrollView
              style={styles.clockColumn}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior="never"
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map(hour => (
                <TouchableOpacity
                  key={hour}
                  accessibilityRole="button"
                  accessibilityState={{ selected: pickerHour === hour }}
                  style={[
                    styles.clockOption,
                    pickerHour === hour && styles.clockOptionActive,
                  ]}
                  onPress={() => setPickerHour(hour)}
                >
                  <Text
                    style={[
                      styles.clockOptionText,
                      TABULAR_NUMS,
                      pickerHour === hour && styles.clockOptionTextActive,
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {pad2(hour)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={1.15}>
              MIN
            </Text>
            <ScrollView
              style={styles.clockColumn}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior="never"
            >
              {Array.from({ length: 60 }, (_, minute) => (
                <TouchableOpacity
                  key={minute}
                  accessibilityRole="button"
                  accessibilityState={{ selected: pickerMinute === minute }}
                  style={[
                    styles.clockOption,
                    pickerMinute === minute && styles.clockOptionActive,
                  ]}
                  onPress={() => setPickerMinute(minute)}
                >
                  <Text
                    style={[
                      styles.clockOptionText,
                      TABULAR_NUMS,
                      pickerMinute === minute && styles.clockOptionTextActive,
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {pad2(minute)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          <View style={styles.clockColumnWrap}>
            <Text style={styles.clockColumnLabel} maxFontSizeMultiplier={1.15}>
              PERIOD
            </Text>
            <View style={styles.periodOptions}>
              {(['AM', 'PM'] as const).map(period => (
                <TouchableOpacity
                  key={period}
                  accessibilityRole="button"
                  accessibilityState={{ selected: pickerPeriod === period }}
                  style={[
                    styles.clockOption,
                    pickerPeriod === period && styles.clockOptionActive,
                  ]}
                  onPress={() => setPickerPeriod(period)}
                >
                  <Text
                    style={[
                      styles.clockOptionText,
                      pickerPeriod === period && styles.clockOptionTextActive,
                    ]}
                    maxFontSizeMultiplier={1.2}
                  >
                    {period}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.pickerActions}>
          <TouchableOpacity
            style={styles.pickerCancelButton}
            accessibilityRole="button"
            onPress={() => setInlinePicker(null)}
          >
            <Text style={styles.pickerCancelText} maxFontSizeMultiplier={1.2}>
              Cancel
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.pickerConfirmButton}
            accessibilityRole="button"
            onPress={confirmTime}
          >
            <Text style={styles.pickerConfirmText} maxFontSizeMultiplier={1.2}>
              Done
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      onRequestClose={handleDismiss}
    >
      <KeyboardAvoidingView style={styles.flexFill} behavior="padding">
        <View
          style={[
            styles.backdrop,
            { paddingTop: Math.max(insets.top, 16) },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleDismiss}
            disabled={submitting}
          />

          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <View style={styles.handle} />

            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTitleWrap}>
                <Text
                  style={styles.title}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.25}
                >
                  {session.source === 'manual' ? 'Log Call Outcome' : 'How did the call go?'}
                </Text>
                <Text
                  style={[styles.subtitle, TABULAR_NUMS]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  {session.phoneNumber
                    ? `${displayLeadName} • ${session.phoneNumber}`
                    : displayLeadName}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.iconButton}
                onPress={handleDismiss}
                disabled={submitting}
                hitSlop={CLOSE_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel="Close call disposition modal"
              >
                <MaterialIcons name="close" size={22} color="#667085" />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={scrollViewRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentInsetAdjustmentBehavior="never"
              contentContainerStyle={styles.scrollContent}
            >
              {/* Inline Error Banner */}
              {errorMessage ? (
                <View style={styles.errorBanner} accessibilityRole="alert">
                  <MaterialIcons name="error-outline" size={18} color="#DC2626" />
                  <Text style={styles.errorText} maxFontSizeMultiplier={1.2}>
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {/* Inline Confirmation Banner */}
              {successMessage ? (
                <View style={styles.successBanner} accessibilityRole="alert">
                  <MaterialIcons name="check-circle" size={18} color="#15803D" />
                  <Text style={styles.successText} maxFontSizeMultiplier={1.2}>
                    {successMessage}
                  </Text>
                </View>
              ) : null}

              {/* Outcome Selector */}
              <Text style={styles.sectionLabel} maxFontSizeMultiplier={1.2}>
                Call Outcome
              </Text>

              <View style={styles.outcomesList}>
                {OUTCOME_OPTIONS.map(option => {
                  const selected = outcome === option.value;
                  const disabled = submitting || Boolean(successMessage) || isCallDetailsLocked;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[
                        styles.outcomeCard,
                        selected && {
                          borderColor: option.accentColor,
                          backgroundColor: '#F8FAFF',
                        },
                        disabled && !selected && styles.outcomeDisabled,
                      ]}
                      activeOpacity={0.8}
                      disabled={disabled}
                      onPress={() => {
                        setOutcome(option.value);
                        setErrorMessage(null);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected, disabled }}
                    >
                      <View
                        style={[
                          styles.outcomeIconWrap,
                          { backgroundColor: option.accentBg },
                        ]}
                      >
                        <MaterialIcons
                          name={option.icon}
                          size={20}
                          color={option.accentColor}
                        />
                      </View>

                      <View style={styles.outcomeTextWrap}>
                        <Text
                          style={styles.outcomeLabel}
                          maxFontSizeMultiplier={1.25}
                        >
                          {option.label}
                        </Text>
                        <Text
                          style={styles.outcomeSubtitle}
                          maxFontSizeMultiplier={1.2}
                        >
                          {option.subtitle}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.radioOuter,
                          selected && { borderColor: option.accentColor },
                        ]}
                      >
                        {selected ? (
                          <View
                            style={[
                              styles.radioInner,
                              { backgroundColor: option.accentColor },
                            ]}
                          />
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Conditional Follow-up IST Scheduler */}
              {outcome === 'follow_up_required' ? (
                <View style={styles.followUpCard}>
                  <View style={styles.followUpHeaderRow}>
                    <Text style={styles.sectionLabel} maxFontSizeMultiplier={1.2}>
                      Schedule Follow-up (IST)
                    </Text>
                    <Text style={styles.istHint} maxFontSizeMultiplier={1.15}>
                      Asia/Kolkata
                    </Text>
                  </View>

                  <View style={styles.presetRow}>
                    <TouchableOpacity
                      style={styles.presetChip}
                      disabled={submitting || Boolean(successMessage)}
                      onPress={() => applyPresetSlot(getOffsetIstSlot(30))}
                      accessibilityRole="button"
                    >
                      <Text style={styles.presetChipText} maxFontSizeMultiplier={1.15}>
                        +30 min
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.presetChip}
                      disabled={submitting || Boolean(successMessage)}
                      onPress={() => applyPresetSlot(getOffsetIstSlot(120))}
                      accessibilityRole="button"
                    >
                      <Text style={styles.presetChipText} maxFontSizeMultiplier={1.15}>
                        In 2 hrs
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.presetChip}
                      disabled={submitting || Boolean(successMessage)}
                      onPress={() => applyPresetSlot(getTomorrowMorningIstSlot())}
                      accessibilityRole="button"
                    >
                      <Text style={styles.presetChipText} maxFontSizeMultiplier={1.15}>
                        Tomorrow 11 AM
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.dateTimeRow}>
                    <TouchableOpacity
                      style={[styles.selectField, styles.dateField]}
                      onPress={openDatePicker}
                      disabled={submitting || Boolean(successMessage)}
                      accessibilityRole="button"
                      accessibilityLabel="Select follow-up date"
                    >
                      <View style={styles.selectTextGroup}>
                        <Text style={styles.selectTinyLabel} maxFontSizeMultiplier={1.15}>
                          Date
                        </Text>
                        <Text
                          style={[styles.selectValueText, TABULAR_NUMS]}
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.2}
                        >
                          {formatIstDateKey(followUpDateKey, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </Text>
                      </View>
                      <MaterialIcons name="calendar-today" size={18} color={BLUE} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.selectField, styles.timeField]}
                      onPress={openTimePicker}
                      disabled={submitting || Boolean(successMessage)}
                      accessibilityRole="button"
                      accessibilityLabel="Select follow-up time"
                    >
                      <View style={styles.selectTextGroup}>
                        <Text style={styles.selectTinyLabel} maxFontSizeMultiplier={1.15}>
                          Time (IST)
                        </Text>
                        <Text
                          style={[styles.selectValueText, TABULAR_NUMS]}
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.2}
                        >
                          {formatIstTime(followUpTime)}
                        </Text>
                      </View>
                      <MaterialIcons name="schedule" size={18} color={BLUE} />
                    </TouchableOpacity>
                  </View>

                  {!isScheduleValidFuture ? (
                    <Text style={styles.scheduleWarning} maxFontSizeMultiplier={1.2}>
                      Please choose a future IST date and time.
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {/* Optional Notes */}
              <View style={styles.notesHeaderRow}>
                <Text style={styles.sectionLabel} maxFontSizeMultiplier={1.2}>
                  Optional Notes
                </Text>
                <Text
                  style={[styles.charCount, TABULAR_NUMS]}
                  maxFontSizeMultiplier={1.15}
                >
                  {notes.length}/500
                </Text>
              </View>

              <TextInput
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                onFocus={() => {
                  setTimeout(() => {
                    scrollViewRef.current?.scrollToEnd({ animated: true });
                  }, 140);
                }}
                placeholder="Add call summary, remarks, or next steps..."
                placeholderTextColor="#98A2B3"
                multiline
                maxLength={500}
                editable={!submitting && !successMessage}
                textAlignVertical="top"
                maxFontSizeMultiplier={1.25}
              />
            </ScrollView>

            {/* Footer Actions */}
            <View style={styles.footerActions}>
              <TouchableOpacity
                style={styles.dismissButton}
                onPress={handleDismiss}
                disabled={submitting}
                accessibilityRole="button"
              >
                <Text
                  style={styles.dismissButtonText}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.2}
                >
                  Didn't Call / Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.saveButton,
                  (!outcome || submitting || Boolean(successMessage)) &&
                    styles.saveButtonDisabled,
                ]}
                onPress={handleSave}
                disabled={!outcome || submitting || Boolean(successMessage)}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: !outcome || submitting || Boolean(successMessage),
                }}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text
                    style={styles.saveButtonText}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {isRetry ? 'Retry Save' : 'Save Call Log'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {inlinePicker === 'date' ? datePickerOverlay : null}
          {inlinePicker === 'time' ? timePickerOverlay : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flexFill: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(16, 24, 40, 0.48)',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '90%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 3,
    backgroundColor: '#D0D5DD',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172033',
  },
  subtitle: {
    marginTop: 3,
    fontSize: 13,
    fontWeight: '600',
    color: '#667085',
  },
  iconButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 12,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#B91C1C',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  successText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#15803D',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475467',
    marginBottom: 8,
  },
  outcomesList: {
    gap: 8,
    marginBottom: 16,
  },
  outcomeCard: {
    minHeight: 58,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E4E7EC',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  outcomeDisabled: {
    opacity: 0.55,
  },
  outcomeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  outcomeTextWrap: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  outcomeLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#172033',
  },
  outcomeSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: '#667085',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  followUpCard: {
    backgroundColor: '#F8FAFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE3F9',
    padding: 12,
    marginBottom: 16,
  },
  followUpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  istHint: {
    fontSize: 11,
    fontWeight: '600',
    color: BLUE_DARK,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9E0F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: BLUE_DARK,
  },
  dateTimeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  selectField: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D9E0F5',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateField: {
    flex: 1.2,
  },
  timeField: {
    flex: 1,
  },
  selectTextGroup: {
    flex: 1,
    minWidth: 0,
    marginRight: 6,
  },
  selectTinyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#667085',
  },
  selectValueText: {
    marginTop: 2,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#172033',
  },
  scheduleWarning: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: '#B45309',
  },
  notesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  charCount: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#667085',
    marginBottom: 8,
  },
  notesInput: {
    minHeight: 88,
    maxHeight: 140,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0D5DD',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#172033',
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F2F7',
  },
  dismissButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0D5DD',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  dismissButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475467',
  },
  saveButton: {
    flex: 1.15,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  saveButtonDisabled: {
    opacity: 0.55,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  inlineModalLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 40,
  },
  pickerBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(16, 24, 40, 0.45)',
  },
  pickerCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  pickerHeaderText: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#172033',
  },
  pickerSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: '#667085',
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  monthNavButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: {
    color: BLUE_DARK,
    fontSize: 14,
    fontWeight: '800',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  weekday: {
    width: '14.285%',
    textAlign: 'center',
    color: BLUE_DARK,
    fontSize: 10,
    fontWeight: '800',
    paddingVertical: 6,
  },
  calendarDay: {
    width: '14.285%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    marginVertical: 1,
  },
  calendarDaySelected: {
    backgroundColor: BLUE_DARK,
  },
  calendarDayDisabled: {
    opacity: 0.35,
  },
  calendarDayText: {
    color: '#344054',
    fontSize: 12.5,
    fontWeight: '600',
  },
  outsideDay: {
    color: '#B8C3DF',
  },
  calendarDaySelectedText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  clockColumns: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    marginTop: 6,
  },
  clockColumnWrap: {
    flex: 1,
    alignItems: 'center',
  },
  clockColumnLabel: {
    color: '#7B8498',
    fontSize: 9.5,
    fontWeight: '800',
    marginBottom: 6,
  },
  clockColumn: {
    height: 200,
    width: '100%',
  },
  clockOption: {
    height: 44,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    backgroundColor: '#F4F6FB',
  },
  clockOptionActive: {
    backgroundColor: BLUE_DARK,
  },
  clockOptionText: {
    color: '#344054',
    fontSize: 13.5,
    fontWeight: '700',
  },
  clockOptionTextActive: {
    color: '#FFFFFF',
  },
  periodOptions: {
    width: '100%',
    gap: 8,
    paddingTop: 18,
  },
  pickerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  pickerCancelButton: {
    minWidth: 92,
    minHeight: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#D0D5DD',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pickerCancelText: {
    color: '#475467',
    fontSize: 13,
    fontWeight: '700',
  },
  pickerConfirmButton: {
    minWidth: 110,
    minHeight: 44,
    borderRadius: 11,
    backgroundColor: BLUE_DARK,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  pickerConfirmText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

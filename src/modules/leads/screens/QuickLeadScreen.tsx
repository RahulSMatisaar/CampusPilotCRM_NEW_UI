import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  checkDuplicateLead,
  createLead,
  DropdownOption,
  DropdownResponse,
  getLeadDropdowns,
  getLookupDropdown,
  getSubStatusesForStatus,
  sendWelcomeEmail,
  sendWelcomeSms,
} from '../../../api/leadApi';
import { showToast } from '../../../components/Toast';
import { store } from '../../../store';
import {
  formatLeadApiError,
  getLeadEmailError,
  getStudentMobileError,
  getStudentNameError,
  isAdmittedLeadStatus,
  isQuickAddFormDirty,
  normalizeStudentMobileInput,
  sanitizeQuickAddNameInput,
  validateQuickAddForm,
  type QuickAddFormDataInput,
} from '../utils/leadValidation';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';
import { useIosKeyboardInputScroll } from '../../../utils/useIosKeyboardInputScroll';

type QuickFormState = Omit<
  Required<QuickAddFormDataInput>,
  'channelId' | 'sourceId' | 'programId' | 'courseId' | 'statusId' | 'subStatusId'
> & {
  channelId: number;
  sourceId: number;
  programId: number;
  courseId: number;
  statusId: number;
  subStatusId: number;
  channelName: string;
  sourceName: string;
  programName: string;
  courseName: string;
  statusName: string;
  subStatusName: string;
};

const INITIAL_FORM_STATE: QuickFormState = {
  studentName: '',
  email: '',
  studentMobile: '',
  channelName: '',
  sourceName: '',
  programName: '',
  courseName: '',
  statusName: '',
  subStatusName: '',
  channelId: 0,
  sourceId: 0,
  programId: 0,
  courseId: 0,
  statusId: 0,
  subStatusId: 0,
  sendWelcomeEmail: false,
  sendWelcomeSms: false,
};

export default function QuickLeadScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();

  const [formData, setFormData] = useState<QuickFormState>(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveActionType, setSaveActionType] = useState<'close' | 'addMore' | null>(null);

  const [dropdowns, setDropdowns] = useState<DropdownResponse>({});
  const [loadingDropdowns, setLoadingDropdowns] = useState(true);
  const [statusOptions, setStatusOptions] = useState<DropdownOption[]>([]);
  const [defaultStatusId, setDefaultStatusId] = useState<number>(0);
  const [defaultSubStatusId, setDefaultSubStatusId] = useState<number>(0);

  const [courses, setCourses] = useState<DropdownOption[]>([]);
  const [sources, setSources] = useState<DropdownOption[]>([]);
  const [subStatuses, setSubStatuses] = useState<DropdownOption[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingSources, setLoadingSources] = useState(false);
  const [loadingSubStatuses, setLoadingSubStatuses] = useState(false);

  const [duplicateWarning, setDuplicateWarning] = useState('');
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [allowLeave, setAllowLeave] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollViewRef = useRef<ScrollView | null>(null);
  const studentNameInputRef = useRef<TextInput | null>(null);
  const emailInputRef = useRef<TextInput | null>(null);
  const mobileInputRef = useRef<TextInput | null>(null);
  const { ensureInputVisible, handleIosScroll } = useIosKeyboardInputScroll(
    scrollViewRef,
    insets.top + 76,
  );
  const cardOffsetsRef = useRef<{ student?: number; attribution?: number }>({});
  const fieldOffsetsRef = useRef<Record<string, number>>({});
  const pendingLeaveActionRef = useRef<any>(null);

  const [pickerConfig, setPickerConfig] = useState<{
    visible: boolean;
    title: string;
    data: DropdownOption[];
    onSelect: (option: DropdownOption) => void;
    onClear?: () => void;
    selectedId: number;
  }>({ visible: false, title: '', data: [], onSelect: () => {}, selectedId: 0 });

  useEffect(() => {
    loadInitialDropdowns();
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const loadInitialDropdowns = async () => {
    try {
      setLoadingDropdowns(true);
      const res = await getLeadDropdowns({ forceRefresh: true });
      setDropdowns(res);

      const rawStatuses = res?.LeadStatus?.data ?? [];
      const availableStatuses = rawStatuses.filter((st) => !isAdmittedLeadStatus(st));
      setStatusOptions(availableStatuses);

      const newStatus =
        availableStatuses.find(
          (st) => String(st.name || '').trim().toLowerCase() === 'new',
        ) || availableStatuses[0];

      if (newStatus?.id) {
        const sid = Number(newStatus.id);
        setDefaultStatusId(sid);
        try {
          const resolvedSubs = await getSubStatusesForStatus(sid);
          const defaultSub =
            resolvedSubs.find((ss) =>
              String(ss.name || '').trim().toLowerCase().includes('not call'),
            ) || resolvedSubs[0];
          if (defaultSub?.id) {
            setDefaultSubStatusId(Number(defaultSub.id));
          }
        } catch (err) {
          console.warn('[QuickLeadScreen] Failed to resolve default sub-statuses:', err);
        }
      }
    } catch {
      showToast('Unable to load dropdown data.');
    } finally {
      setLoadingDropdowns(false);
    }
  };

  /* Program -> Course */
  useEffect(() => {
    let cancelled = false;
    if (formData.programId > 0) {
      setLoadingCourses(true);
      getLookupDropdown('Course', formData.programId)
        .then((res) => {
          if (!cancelled) setCourses(res || []);
        })
        .catch(() => {
          if (!cancelled) setCourses([]);
        })
        .finally(() => {
          if (!cancelled) setLoadingCourses(false);
        });
    } else {
      setCourses([]);
    }
    return () => {
      cancelled = true;
    };
  }, [formData.programId]);

  /* Channel -> Source (strictly dependent on Channel, matching web) */
  useEffect(() => {
    let cancelled = false;
    if (formData.channelId > 0) {
      setLoadingSources(true);
      getLookupDropdown('Source', formData.channelId)
        .then((res) => {
          if (!cancelled) setSources(res || []);
        })
        .catch(() => {
          if (!cancelled) setSources([]);
        })
        .finally(() => {
          if (!cancelled) setLoadingSources(false);
        });
    } else {
      setSources([]);
    }
    return () => {
      cancelled = true;
    };
  }, [formData.channelId]);

  /* Status -> SubStatus */
  useEffect(() => {
    let cancelled = false;
    if (formData.statusId > 0) {
      setLoadingSubStatuses(true);
      getSubStatusesForStatus(formData.statusId)
        .then((res) => {
          if (!cancelled) setSubStatuses(res || []);
        })
        .catch(() => {
          if (!cancelled) setSubStatuses([]);
        })
        .finally(() => {
          if (!cancelled) setLoadingSubStatuses(false);
        });
    } else {
      setSubStatuses([]);
    }
    return () => {
      cancelled = true;
    };
  }, [formData.statusId]);

  /* Duplicate lead check debounced 600ms */
  const triggerDuplicateCheck = useCallback((mobile: string, email: string) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const cleanMobile = (mobile || '').trim();
    const cleanEmail = (email || '').trim();

    if (!cleanMobile && !cleanEmail) {
      setDuplicateWarning('');
      return;
    }

    debounceTimerRef.current = setTimeout(async () => {
      try {
        setCheckingDuplicate(true);
        const dup = await checkDuplicateLead({ mobile: cleanMobile, email: cleanEmail });
        if (dup?.isDuplicate) {
          const idStr = dup.duplicateLeadId ? ` (${dup.duplicateLeadId})` : '';
          setDuplicateWarning(
            dup.message ||
              `A lead with this ${cleanMobile ? 'mobile number' : 'email'} already exists in the system${idStr}.`,
          );
        } else {
          setDuplicateWarning('');
        }
      } catch {
        // non-blocking
      } finally {
        setCheckingDuplicate(false);
      }
    }, 600);
  }, []);

  const resetForm = useCallback(() => {
    setFormData(INITIAL_FORM_STATE);
    setErrors({});
    setSources([]);
    setCourses([]);
    setSubStatuses([]);
    setDuplicateWarning('');
    setShowDiscardConfirm(false);
  }, []);

  const handleRequestClose = useCallback(() => {
    if (isQuickAddFormDirty(formData)) {
      if (Platform.OS === 'ios') Keyboard.dismiss();
      pendingLeaveActionRef.current = null;
      setShowDiscardConfirm(true);
    } else {
      resetForm();
      navigation.goBack();
    }
  }, [formData, navigation, resetForm]);

  const shouldPreventIosRemove =
    Platform.OS === 'ios' &&
    !loadingDropdowns &&
    isQuickAddFormDirty(formData) &&
    !allowLeave;

  usePreventRemove(shouldPreventIosRemove, ({ data }) => {
    Keyboard.dismiss();
    pendingLeaveActionRef.current = data.action;
    setShowDiscardConfirm(true);
  });

  useEffect(() => {
    if (Platform.OS !== 'ios' || !allowLeave) return;
    const pendingAction = pendingLeaveActionRef.current;
    pendingLeaveActionRef.current = null;
    if (pendingAction) {
      navigation.dispatch(pendingAction);
    } else {
      navigation.goBack();
    }
  }, [allowLeave, navigation]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleRequestClose();
      return true;
    });
    return () => sub.remove();
  }, [handleRequestClose]);

  const clearFieldError = (field: string) => {
    if (!errors[field]) return;
    setErrors((prev) => {
      const updated = { ...prev };
      delete updated[field];
      return updated;
    });
  };

  const handleInputChange = (field: keyof QuickFormState, value: string | boolean) => {
    let cleanValue = value;
    if (field === 'studentMobile' && typeof value === 'string') {
      cleanValue = normalizeStudentMobileInput(value);
      if (cleanValue && !/^[6-9]/.test(cleanValue)) {
        setErrors((prev) => ({
          ...prev,
          studentMobile: 'Mobile number must start with 6, 7, 8, or 9',
        }));
      } else {
        clearFieldError('studentMobile');
      }
    } else if (field === 'studentName' && typeof value === 'string') {
      cleanValue = sanitizeQuickAddNameInput(value);
      clearFieldError('studentName');
    } else {
      clearFieldError(field);
    }

    setFormData((prev) => ({ ...prev, [field]: cleanValue }));

    if (field === 'studentMobile' && typeof cleanValue === 'string') {
      triggerDuplicateCheck(cleanValue, formData.email);
    } else if (field === 'email' && typeof value === 'string') {
      triggerDuplicateCheck(formData.studentMobile, value);
    }
  };

  const openPicker = (
    title: string,
    data: DropdownOption[] | null | undefined,
    selectedId: number,
    onSelect: (option: DropdownOption) => void,
    onClear?: () => void,
  ) => {
    if (!data || data.length === 0) {
      showToast('No options available for this field.');
      return;
    }
    if (Platform.OS === 'ios') Keyboard.dismiss();
    setPickerConfig({ visible: true, title, data, selectedId, onSelect, onClear });
  };

  const handleSubmit = async (actionType: 'close' | 'addMore') => {
    const { isValid, errors: nextErrors } = validateQuickAddForm(formData);
    setErrors(nextErrors);
    if (!isValid) {
      if (Platform.OS === 'ios') {
        Keyboard.dismiss();
        const firstErrorField = ['studentName', 'email', 'studentMobile', 'programId'].find(
          (key) => Boolean(nextErrors[key]),
        );
        const cardBase =
          firstErrorField === 'programId'
            ? (cardOffsetsRef.current.attribution ?? 0)
            : (cardOffsetsRef.current.student ?? 0);
        const relOffset = firstErrorField ? fieldOffsetsRef.current[firstErrorField] : undefined;
        if (typeof relOffset === 'number') {
          requestAnimationFrame(() => {
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, cardBase + relOffset - 12),
              animated: true,
            });
          });
        }
      }
      showToast('Please complete all mandatory fields correctly.');
      return;
    }

    const leadOwnerId = Number(store.getState().auth.user?.loginId) || 0;
    if (!leadOwnerId) {
      showToast('Unable to identify the signed-in counselor. Please sign in again.');
      return;
    }

    setSaveActionType(actionType);
    setSaving(true);

    try {
      const resolvedStatusId = formData.statusId || defaultStatusId || 0;
      let resolvedSubStatusId = formData.subStatusId || defaultSubStatusId || 0;

      if (!resolvedSubStatusId && resolvedStatusId > 0) {
        try {
          const subList = await getSubStatusesForStatus(resolvedStatusId);
          if (Array.isArray(subList) && subList.length > 0) {
            const defaultSub =
              subList.find((s) =>
                String(s.name || '').trim().toLowerCase().includes('not call'),
              ) || subList[0];
            if (defaultSub?.id) {
              resolvedSubStatusId = Number(defaultSub.id);
            }
          }
        } catch (err) {
          console.warn('[QuickLeadScreen] Failed to resolve substatus on submit:', err);
        }
      }

      const studentName = formData.studentName.trim();
      const studentMobile = normalizeStudentMobileInput(formData.studentMobile);
      const email = formData.email.trim();

      const payload: any = {
        studentName,
        studentMobile,
        parentMobile: '',
        email,
        stateId: null,
        cityId: null,
        districtId: null,
        talukaId: null,
        casteId: null,
        gender: null,
        remarks: '',
        academic: {
          tenthPercentage: null,
          twelthPercentage: null,
          diplomaPercentage: null,
          graduationPercentage: null,
          hscPcmTotal: null,
          hscPmsTotal: null,
          jeeScore: null,
          cetPcmScore: null,
          diplomaStreamId: null,
          entranceExamId: null,
          entranceExamPercentile: null,
          lastInstitute: '',
          comment: '',
        },
        preferences: [
          {
            preferenceId: null,
            programId: formData.programId,
            courseIds: formData.courseId ? [formData.courseId] : [],
            shiftId: null,
            admissionTypeId: null,
            admissionCategoryId: null,
            escalationCallId: null,
          },
        ],
        leadJourney: {
          channelId: formData.channelId || null,
          sourceIds: formData.sourceId ? [formData.sourceId] : [],
          leadStatusMasterId: resolvedStatusId,
          subStatusId: resolvedSubStatusId,
          leadOwnerId,
          sendEmail: Boolean(formData.sendWelcomeEmail),
          sendSms: Boolean(formData.sendWelcomeSms),
          enquiredForId: null,
          notes: 'Created via Quick Add',
          uniqueSourceId: null,
          nextActionAt: null,
        },
        leadDocuments: [],
        submittedDocumentTypeIds: [],
      };

      await createLead(payload);
      void trackAnalyticsEvent('Lead Created', { entry_point: 'quick_add' });
      showToast('Quick lead added successfully');
      if (Platform.OS === 'ios') {
        pendingLeaveActionRef.current = null;
        setAllowLeave(true);
      } else {
        navigation.goBack();
      }
    } catch (error: any) {
      showToast(formatLeadApiError(error, 'Failed to create lead.'));
    } finally {
      setSaving(false);
      setSaveActionType(null);
    }
  };

  if (loadingDropdowns) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['bottom']}>
        <ActivityIndicator size="large" color="#596AF0" />
        <Text style={styles.loadingText}>Loading form...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : undefined}
      >
        <View
          style={[
            styles.header,
            { paddingTop: Platform.OS === 'ios' ? 12 : insets.top + 8 },
          ]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleRequestClose}
            hitSlop={
              Platform.OS === 'ios'
                ? { top: 8, bottom: 8, left: 8, right: 8 }
                : undefined
            }
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <MaterialIcons name="arrow-back" size={22} color="#242A3A" />
          </TouchableOpacity>
          <View style={Platform.OS === 'ios' ? styles.headerTitleWrap : { flex: 1 }}>
            <Text
              style={styles.title}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Quick Add Lead
            </Text>
            <Text
              style={styles.subtitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Mandatory fields marked with <Text style={styles.required}>*</Text>.
            </Text>
          </View>
        </View>

        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
          contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
          onScroll={handleIosScroll}
          scrollEventThrottle={Platform.OS === 'ios' ? 16 : undefined}
        >
          {Boolean(duplicateWarning) && (
            <View style={styles.duplicateBanner}>
              <MaterialIcons name="warning-amber" size={18} color="#B45309" />
              <Text style={styles.duplicateText}>{duplicateWarning}</Text>
            </View>
          )}
          {checkingDuplicate && !duplicateWarning && (
            <View style={styles.checkingRow}>
              <ActivityIndicator size="small" color="#596AF0" />
              <Text style={styles.checkingText}>Checking for duplicate leads...</Text>
            </View>
          )}

          {/* SECTION 1: STUDENT / PROSPECT DETAILS */}
          <View
            style={styles.card}
            onLayout={(e) => {
              cardOffsetsRef.current.student = e.nativeEvent.layout.y;
            }}
          >
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              STUDENT / PROSPECT DETAILS
            </Text>

            <Text
              style={styles.label}
              onLayout={(e) => {
                fieldOffsetsRef.current.studentName = e.nativeEvent.layout.y;
              }}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Student Name <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              ref={Platform.OS === 'ios' ? studentNameInputRef : undefined}
              value={formData.studentName}
              onChangeText={(v) => handleInputChange('studentName', v)}
              onFocus={
                Platform.OS === 'ios'
                  ? () => ensureInputVisible?.(studentNameInputRef.current, 24)
                  : undefined
              }
              placeholder="Student Name"
              placeholderTextColor={Platform.OS === 'ios' ? '#9298A7' : undefined}
              textContentType={Platform.OS === 'ios' ? 'name' : undefined}
              autoCapitalize="words"
              autoCorrect={false}
              spellCheck={Platform.OS === 'ios' ? false : undefined}
              clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              maxLength={50}
              style={[styles.input, Boolean(errors.studentName) && styles.inputError]}
              returnKeyType="next"
              blurOnSubmit={Platform.OS === 'ios' ? false : undefined}
              onSubmitEditing={
                Platform.OS === 'ios' ? () => emailInputRef.current?.focus() : undefined
              }
            />
            {Boolean(errors.studentName) && (
              <Text
                style={styles.errorText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {errors.studentName}
              </Text>
            )}

            <Text
              style={styles.label}
              onLayout={(e) => {
                fieldOffsetsRef.current.email = e.nativeEvent.layout.y;
              }}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Email
            </Text>
            <TextInput
              ref={emailInputRef}
              value={formData.email}
              onChangeText={(v) => handleInputChange('email', v)}
              onFocus={
                Platform.OS === 'ios'
                  ? () => ensureInputVisible?.(emailInputRef.current, 24)
                  : undefined
              }
              placeholder="Email"
              placeholderTextColor={Platform.OS === 'ios' ? '#9298A7' : undefined}
              keyboardType="email-address"
              textContentType={Platform.OS === 'ios' ? 'emailAddress' : undefined}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={Platform.OS === 'ios' ? false : undefined}
              clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              maxLength={50}
              style={[styles.input, Boolean(errors.email) && styles.inputError]}
              returnKeyType="next"
              blurOnSubmit={Platform.OS === 'ios' ? false : undefined}
              onSubmitEditing={
                Platform.OS === 'ios' ? () => mobileInputRef.current?.focus() : undefined
              }
            />
            {Boolean(errors.email) && (
              <Text
                style={styles.errorText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {errors.email}
              </Text>
            )}

            <Text
              style={styles.label}
              onLayout={(e) => {
                fieldOffsetsRef.current.studentMobile = e.nativeEvent.layout.y;
              }}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Student Mobile <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              ref={mobileInputRef}
              value={formData.studentMobile}
              onChangeText={(v) => handleInputChange('studentMobile', v)}
              onFocus={
                Platform.OS === 'ios'
                  ? () => ensureInputVisible?.(mobileInputRef.current, 24)
                  : undefined
              }
              placeholder="10-digit mobile number"
              placeholderTextColor={Platform.OS === 'ios' ? '#9298A7' : undefined}
              keyboardType="phone-pad"
              textContentType={Platform.OS === 'ios' ? 'telephoneNumber' : undefined}
              autoCorrect={Platform.OS === 'ios' ? false : undefined}
              clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              maxLength={10}
              style={[styles.input, Boolean(errors.studentMobile) && styles.inputError]}
              returnKeyType="done"
              onSubmitEditing={
                Platform.OS === 'ios' ? () => Keyboard.dismiss() : undefined
              }
            />
            {Boolean(errors.studentMobile) && (
              <Text
                style={styles.errorText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {errors.studentMobile}
              </Text>
            )}
          </View>

          {/* SECTION 2: ATTRIBUTION & ACADEMIC PREFERENCES */}
          <View
            style={styles.card}
            onLayout={(e) => {
              cardOffsetsRef.current.attribution = e.nativeEvent.layout.y;
            }}
          >
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              ATTRIBUTION & ACADEMIC PREFERENCES
            </Text>

            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.label}>Channel</Text>
                <TouchableOpacity
                  style={styles.pickerInput}
                  onPress={() =>
                    openPicker(
                      'Channel',
                      dropdowns.Channel?.data,
                      formData.channelId,
                      (opt) => {
                        setFormData((prev) => ({
                          ...prev,
                          channelId: Number(opt.id),
                          channelName: opt.name,
                          sourceId: 0,
                          sourceName: '',
                        }));
                      },
                      () => {
                        setFormData((prev) => ({
                          ...prev,
                          channelId: 0,
                          channelName: '',
                          sourceId: 0,
                          sourceName: '',
                        }));
                      },
                    )
                  }
                >
                  <Text
                    style={[styles.pickerText, !formData.channelId && styles.placeholderText]}
                    numberOfLines={1}
                  >
                    {formData.channelName || 'Select Channel'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                </TouchableOpacity>
              </View>

              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.label}>Source</Text>
                <TouchableOpacity
                  style={[styles.pickerInput, !formData.channelId && styles.disabledInput]}
                  onPress={() => {
                    if (!formData.channelId) {
                      showToast('Select Channel first.');
                      return;
                    }
                    openPicker(
                      'Source',
                      sources,
                      formData.sourceId,
                      (opt) => {
                        setFormData((prev) => ({
                          ...prev,
                          sourceId: Number(opt.id),
                          sourceName: opt.name,
                        }));
                      },
                      () => {
                        setFormData((prev) => ({
                          ...prev,
                          sourceId: 0,
                          sourceName: '',
                        }));
                      },
                    );
                  }}
                  disabled={loadingSources}
                >
                  {loadingSources ? (
                    <ActivityIndicator size="small" color="#8A91A2" />
                  ) : (
                    <>
                      <Text
                        style={[styles.pickerText, !formData.sourceId && styles.placeholderText]}
                        numberOfLines={1}
                      >
                        {!formData.channelId
                          ? 'Select Channel First'
                          : formData.sourceName ||
                            (sources.length === 0 ? 'No sources found' : 'Select Source')}
                      </Text>
                      <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            <View
              style={styles.row}
              onLayout={(e) => {
                fieldOffsetsRef.current.programId = e.nativeEvent.layout.y;
              }}
            >
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.label}>
                  Program <Text style={styles.required}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[styles.pickerInput, Boolean(errors.programId) && styles.inputError]}
                  onPress={() =>
                    openPicker('Program', dropdowns.Program?.data, formData.programId, (opt) => {
                      clearFieldError('programId');
                      setFormData((prev) => ({
                        ...prev,
                        programId: Number(opt.id),
                        programName: opt.name,
                        courseId: 0,
                        courseName: '',
                      }));
                    })
                  }
                >
                  <Text
                    style={[styles.pickerText, !formData.programId && styles.placeholderText]}
                    numberOfLines={1}
                  >
                    {formData.programName || 'Select Program'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                </TouchableOpacity>
                {Boolean(errors.programId) && (
                  <Text style={styles.errorText}>{errors.programId}</Text>
                )}
              </View>

              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.label}>Course</Text>
                <TouchableOpacity
                  style={[styles.pickerInput, !formData.programId && styles.disabledInput]}
                  onPress={() => {
                    if (!formData.programId) {
                      showToast('Select Program first.');
                      return;
                    }
                    openPicker(
                      'Course',
                      courses,
                      formData.courseId,
                      (opt) => {
                        setFormData((prev) => ({
                          ...prev,
                          courseId: Number(opt.id),
                          courseName: opt.name,
                        }));
                      },
                      () => {
                        setFormData((prev) => ({
                          ...prev,
                          courseId: 0,
                          courseName: '',
                        }));
                      },
                    );
                  }}
                  disabled={loadingCourses}
                >
                  {loadingCourses ? (
                    <ActivityIndicator size="small" color="#8A91A2" />
                  ) : (
                    <>
                      <Text
                        style={[styles.pickerText, !formData.courseId && styles.placeholderText]}
                        numberOfLines={1}
                      >
                        {!formData.programId
                          ? 'Select Program First'
                          : formData.courseName ||
                            (courses.length === 0 ? 'No courses found' : 'Select Course')}
                      </Text>
                      <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* SECTION 3: LEAD STAGE & STATUS */}
          <View style={styles.card}>
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              LEAD STAGE & STATUS
            </Text>

            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.label}>Lead Status</Text>
                <TouchableOpacity
                  style={styles.pickerInput}
                  onPress={() =>
                    openPicker(
                      'Lead Status',
                      statusOptions,
                      formData.statusId,
                      (opt) => {
                        setFormData((prev) => ({
                          ...prev,
                          statusId: Number(opt.id),
                          statusName: opt.name,
                          subStatusId: 0,
                          subStatusName: '',
                        }));
                      },
                      () => {
                        setFormData((prev) => ({
                          ...prev,
                          statusId: 0,
                          statusName: '',
                          subStatusId: 0,
                          subStatusName: '',
                        }));
                      },
                    )
                  }
                >
                  <Text
                    style={[styles.pickerText, !formData.statusId && styles.placeholderText]}
                    numberOfLines={1}
                  >
                    {formData.statusName || 'Select Status'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                </TouchableOpacity>
              </View>

              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.label}>Sub-Status</Text>
                <TouchableOpacity
                  style={[styles.pickerInput, !formData.statusId && styles.disabledInput]}
                  onPress={() => {
                    if (!formData.statusId) {
                      showToast('Select Status first.');
                      return;
                    }
                    openPicker(
                      'Sub-Status',
                      subStatuses,
                      formData.subStatusId,
                      (opt) => {
                        setFormData((prev) => ({
                          ...prev,
                          subStatusId: Number(opt.id),
                          subStatusName: opt.name,
                        }));
                      },
                      () => {
                        setFormData((prev) => ({
                          ...prev,
                          subStatusId: 0,
                          subStatusName: '',
                        }));
                      },
                    );
                  }}
                  disabled={loadingSubStatuses}
                >
                  {loadingSubStatuses ? (
                    <ActivityIndicator size="small" color="#8A91A2" />
                  ) : (
                    <>
                      <Text
                        style={[styles.pickerText, !formData.subStatusId && styles.placeholderText]}
                        numberOfLines={1}
                      >
                        {!formData.statusId
                          ? 'Select Status First'
                          : formData.subStatusName ||
                            (subStatuses.length === 0 ? 'No Sub-Statuses' : 'Select Sub-Status')}
                      </Text>
                      <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* SECTION 4: AUTOMATED WELCOME COMMUNICATIONS */}
          <View style={styles.card}>
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              AUTOMATED WELCOME COMMUNICATIONS
            </Text>

            <TouchableOpacity
              style={styles.checkboxRow}
              activeOpacity={0.7}
              onPress={() => handleInputChange('sendWelcomeEmail', !formData.sendWelcomeEmail)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: formData.sendWelcomeEmail }}
            >
              <MaterialIcons
                name={formData.sendWelcomeEmail ? 'check-box' : 'check-box-outline-blank'}
                size={22}
                color={formData.sendWelcomeEmail ? '#596AF0' : '#8A91A2'}
              />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text
                  style={styles.checkboxTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Send Welcome Email
                </Text>
                <Text
                  style={styles.checkboxSub}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Triggers welcome email template via API
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.checkboxRow, { marginTop: 10 }]}
              activeOpacity={0.7}
              onPress={() => handleInputChange('sendWelcomeSms', !formData.sendWelcomeSms)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: formData.sendWelcomeSms }}
            >
              <MaterialIcons
                name={formData.sendWelcomeSms ? 'check-box' : 'check-box-outline-blank'}
                size={22}
                color={formData.sendWelcomeSms ? '#596AF0' : '#8A91A2'}
              />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text
                  style={styles.checkboxTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Send Welcome SMS
                </Text>
                <Text
                  style={styles.checkboxSub}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Triggers welcome SMS template via API
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* FOOTER ACTIONS: SAVE & ADD MORE + SAVE & CLOSE */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.secondaryBtn, saving && { opacity: 0.65 }]}
              onPress={() => handleSubmit('addMore')}
              disabled={saving}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Save and Add More"
            >
              {saving && saveActionType === 'addMore' ? (
                <ActivityIndicator color="#596AF0" size="small" />
              ) : (
                <>
                  <MaterialIcons name="add" size={18} color="#596AF0" />
                  <Text
                    style={styles.secondaryBtnText}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    Save & Add More
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.submit, saving && { opacity: 0.65 }]}
              onPress={() => handleSubmit('close')}
              disabled={saving}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Save and Close"
            >
              {saving && saveActionType === 'close' ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <MaterialIcons name="check-circle-outline" size={18} color="#FFFFFF" />
                  <Text
                    style={styles.submitText}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    Save & Close
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* DROPDOWN PICKER MODAL */}
        <Modal
          visible={pickerConfig.visible}
          transparent
          animationType="fade"
          presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
          onRequestClose={() => setPickerConfig((prev) => ({ ...prev, visible: false }))}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setPickerConfig((prev) => ({ ...prev, visible: false }))}
            />
            <View style={styles.modalSheet}>
              <View style={styles.modalHeader}>
                <Text
                  style={styles.modalTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  {pickerConfig.title}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {pickerConfig.onClear && pickerConfig.selectedId > 0 && (
                    <TouchableOpacity
                      style={styles.clearBtn}
                      hitSlop={
                        Platform.OS === 'ios'
                          ? { top: 8, bottom: 8, left: 8, right: 8 }
                          : undefined
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Clear selection"
                      onPress={() => {
                        pickerConfig.onClear?.();
                        setPickerConfig((prev) => ({ ...prev, visible: false }));
                      }}
                    >
                      <Text
                        style={styles.clearBtnText}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                      >
                        Clear
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    hitSlop={
                      Platform.OS === 'ios'
                        ? { top: 10, bottom: 10, left: 10, right: 10 }
                        : undefined
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Close picker"
                    onPress={() => setPickerConfig((prev) => ({ ...prev, visible: false }))}
                  >
                    <MaterialIcons name="close" size={20} color="#646B7B" />
                  </TouchableOpacity>
                </View>
              </View>
              <FlatList
                data={pickerConfig.data}
                keyExtractor={(item) => String(item.id)}
                style={{ maxHeight: 320 }}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
                renderItem={({ item }) => {
                  const isSelected = Number(item.id) === pickerConfig.selectedId;
                  return (
                    <TouchableOpacity
                      style={[styles.modalRow, isSelected && styles.modalRowActive]}
                      onPress={() => {
                        pickerConfig.onSelect(item);
                        setPickerConfig((prev) => ({ ...prev, visible: false }));
                      }}
                    >
                      <Text
                        style={[styles.modalRowText, isSelected && styles.modalRowTextActive]}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                      >
                        {item.name}
                      </Text>
                      {isSelected && <MaterialIcons name="check" size={18} color="#596AF0" />}
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          </View>
        </Modal>

        {/* DISCARD UNSAVED CHANGES CONFIRMATION */}
        <Modal
          visible={showDiscardConfirm}
          transparent
          animationType="fade"
          presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
          onRequestClose={() => {
            pendingLeaveActionRef.current = null;
            setShowDiscardConfirm(false);
          }}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.confirmSheet}>
              <View style={styles.confirmIconCircle}>
                <MaterialIcons name="warning-amber" size={26} color="#D97706" />
              </View>
              <Text
                style={styles.confirmTitle}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Unsaved Changes
              </Text>
              <Text
                style={styles.confirmDesc}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                You have unsaved changes. Are you sure you want to close and discard this lead?
              </Text>
              <View style={styles.confirmActions}>
                <TouchableOpacity
                  style={styles.confirmContinueBtn}
                  accessibilityRole="button"
                  onPress={() => {
                    pendingLeaveActionRef.current = null;
                    setShowDiscardConfirm(false);
                  }}
                >
                  <Text
                    style={styles.confirmContinueText}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    Continue Editing
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirmDiscardBtn}
                  accessibilityRole="button"
                  onPress={() => {
                    resetForm();
                    if (Platform.OS === 'ios') {
                      setAllowLeave(true);
                    } else {
                      navigation.goBack();
                    }
                  }}
                >
                  <Text
                    style={styles.confirmDiscardText}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    Discard
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5FA' },
  keyboardContainer: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F5FA' },
  loadingText: { marginTop: 10, color: '#858B9B', fontSize: 13 },
  header: { backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#E9EAF0' },
  headerTitleWrap: { flex: 1, minWidth: 0 },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F4F5FA', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  title: { fontSize: 18, fontWeight: '700', color: '#252A3A' },
  subtitle: { marginTop: 3, fontSize: 11, color: '#858B9B' },
  content: { padding: 16, paddingBottom: 32 },
  duplicateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  duplicateText: { flex: 1, fontSize: 12, color: '#92400E', fontWeight: '600' },
  checkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, paddingHorizontal: 4 },
  checkingText: { fontSize: 11.5, color: '#646B7B' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8EAF1', marginBottom: 14 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#596174', letterSpacing: 0.5, marginBottom: 12 },
  row: { flexDirection: 'row', marginBottom: 4 },
  label: { fontSize: 12, fontWeight: '600', color: '#414858', marginBottom: 7, marginTop: 10 },
  required: { color: '#E05252' },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#E1E5ED', borderRadius: 9, paddingHorizontal: 12, fontSize: 14, color: '#252A3A', backgroundColor: '#FFFFFF' },
  inputError: { borderColor: '#E05252', backgroundColor: '#FFF7F7' },
  errorText: { marginTop: 4, fontSize: 11, color: '#E05252', fontWeight: '600' },
  pickerInput: { minHeight: 46, borderWidth: 1, borderColor: '#E1E5ED', borderRadius: 9, paddingHorizontal: 12, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  disabledInput: { backgroundColor: '#F5F6FA', opacity: 0.7 },
  pickerText: { fontSize: 13.5, color: '#252A3A', flex: 1, marginRight: 8 },
  placeholderText: { color: '#9298A7' },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  checkboxTitle: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  checkboxSub: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  secondaryBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#C7D2FE',
    backgroundColor: '#EEF2FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { color: '#4338CA', fontSize: 13.5, fontWeight: '700' },
  submit: {
    flex: 1,
    minHeight: 48,
    borderRadius: 11,
    backgroundColor: '#596AF0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  submitText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(20, 22, 30, 0.45)', justifyContent: 'center', paddingHorizontal: 24 },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    maxHeight: '75%',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.14,
          shadowRadius: 16,
        }
      : {}),
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  modalTitle: { fontSize: 15, fontWeight: '700', color: '#252A3A' },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: Platform.OS === 'ios' ? 44 : undefined,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 9,
  },
  modalRowActive: { backgroundColor: '#EEF0FF' },
  modalRowText: { fontSize: 14, color: '#414858', fontWeight: '500' },
  modalRowTextActive: { color: '#596AF0', fontWeight: '700' },
  confirmSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    ...(Platform.OS === 'ios'
      ? {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.14,
          shadowRadius: 16,
        }
      : {}),
  },
  confirmIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  confirmTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  confirmDesc: { fontSize: 12.5, color: '#6B7280', textAlign: 'center', marginTop: 6, marginBottom: 18 },
  confirmActions: { flexDirection: 'row', gap: 10, width: '100%' },
  confirmContinueBtn: {
    flex: 1,
    minHeight: Platform.OS === 'ios' ? 44 : 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmContinueText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  confirmDiscardBtn: {
    flex: 1,
    minHeight: Platform.OS === 'ios' ? 44 : 42,
    borderRadius: 10,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDiscardText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  clearBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#FEE2E2' },
  clearBtnText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useBottomBarInset } from '../../../navigation/useBottomBarInset';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { showToast } from '../../../components/Toast';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import {
  EmailPreviewSkeleton,
  EmailTemplateListSkeleton,
} from '../../../components/skeleton';
import {
  getSmsTemplates,
  previewSmsTemplate,
  sendSms,
  scheduleSms,
} from '../../../api/smsApi';
import IstSchedulePicker from '../../../components/IstSchedulePicker';
import {
  formatIstDateKey,
  formatIstTime,
  getCurrentIstSelection,
  isUtcScheduleInFuture,
  istSelectionToUtcIso,
} from '../../../utils/istSchedulingTime';
import type {
  SmsPreviewData,
  SmsTemplate,
} from '../types/sms.types';
import type { AppStackParamList } from '../../../navigation/AppStackNavigator';

type Props = NativeStackScreenProps<AppStackParamList, 'SmsSend'>;

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;
const iosBackHitSlop = isIos ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined;

export default function SmsSendScreen({ navigation, route }: Props) {
  const bottomInset = useBottomBarInset();
  const { leadId, leadMobile, leadName } = route.params;

  const [templates, setTemplates] = useState<SmsTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<SmsTemplate | null>(null);
  const [preview, setPreview] = useState<SmsPreviewData | null>(null);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [schedulePickerVisible, setSchedulePickerVisible] = useState(false);
  const [scheduleSelection, setScheduleSelection] = useState(() => getCurrentIstSelection());
  const [error, setError] = useState<string | null>(null);
  const [iosSuccessMessage, setIosSuccessMessage] = useState<string | null>(null);
  const actionInFlightRef = useRef(false);
  const goBackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (goBackTimerRef.current) {
        clearTimeout(goBackTimerRef.current);
      }
    };
  }, []);

  const loadTemplates = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoadingTemplates(true);
      }
      setError(null);

      const response = await getSmsTemplates();
      if (!isMountedRef.current) return;
      const activeTemplates = (response.data ?? []).filter(
        template => template.isActive === true && template.isPublished === true,
      );
      setTemplates(activeTemplates);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      console.error('[SmsSendScreen] Failed to load SMS templates:', err);
      setError(
        err?.response?.data?.message ||
        err?.message ||
        'Unable to load SMS templates.',
      );
    } finally {
      if (isMountedRef.current) {
        setLoadingTemplates(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const handleSelectTemplate = async (template: SmsTemplate) => {
    if (loadingPreview || sending || scheduleBusy) return;
    try {
      setSelectedTemplate(template);
      setPreview(null);
      setLoadingPreview(true);
      setError(null);
      if (isIos) setIosSuccessMessage(null);

      const response = await previewSmsTemplate({
        leadId,
        templateId: template.id,
        communicationType: 2,
      });

      if (!isMountedRef.current) return;

      if (!response.success || !response.data) {
        throw new Error(response.message || 'Unable to generate SMS preview.');
      }

      setPreview(response.data);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      console.error('[SmsSendScreen] SMS preview failed:', err);
      setPreview(null);
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to generate SMS preview.';
      setError(message);
      showToast(message);
    } finally {
      if (isMountedRef.current) {
        setLoadingPreview(false);
      }
    }
  };

  const handleSend = async () => {
    if (actionInFlightRef.current || sending || scheduleBusy) {
      return;
    }

    if (!selectedTemplate || !preview) {
      showToast('Please select an SMS template and load its preview.');
      return;
    }

    const mobileNumber = (preview.recipient || leadMobile || '').trim();
    if (!mobileNumber) {
      const message = 'Lead mobile number is not available.';
      if (isIos) setError(message);
      showToast(message);
      return;
    }

    try {
      actionInFlightRef.current = true;
      setSending(true);
      setError(null);
      if (isIos) setIosSuccessMessage(null);

      const response = await sendSms({
        leadId,
        mobileNumber,
        templateId: selectedTemplate.id,
        message: preview.message || '',
      });

      if (response.success === false) {
        throw new Error(response.message || 'Failed to queue SMS.');
      }

      void trackGoogleAnalyticsEvent('sms_sent');
      if (!isMountedRef.current) return;
      const successMessage = response.message || 'SMS queued successfully.';
      if (isIos) setIosSuccessMessage(successMessage);
      showToast(successMessage);
      goBackTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          navigation.goBack();
        }
      }, 1800);
    } catch (err: any) {
      actionInFlightRef.current = false;
      if (!isMountedRef.current) return;
      console.error('[SmsSendScreen] SMS send failed:', err);
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to send SMS.';
      setError(message);
      showToast(message);
    } finally {
      if (isMountedRef.current) {
        setSending(false);
      }
    }
  };

  const handleSchedule = async (selection: { dateKey: string; time: string }) => {
    if (actionInFlightRef.current || sending || scheduleBusy) {
      return;
    }

    if (!selectedTemplate || !preview) {
      const message = 'Please select an SMS template and load its preview.';
      if (isIos) Alert.alert('Select a Template', message);
      showToast(message);
      return;
    }

    const mobileNumber = (preview.recipient || leadMobile || '').trim();
    if (!mobileNumber) {
      const message = 'Lead mobile number is not available.';
      if (isIos) {
        setError(message);
        Alert.alert('Cannot Schedule SMS', message);
      }
      showToast(message);
      return;
    }

    try {
      const scheduledAt = istSelectionToUtcIso(selection.dateKey, selection.time);
      if (!isUtcScheduleInFuture(scheduledAt)) {
        const message = 'Choose a future date and time (IST).';
        if (isIos) {
          setError(message);
          Alert.alert('Invalid Time', message);
        }
        showToast(message);
        return;
      }

      actionInFlightRef.current = true;
      setScheduleBusy(true);
      setError(null);
      if (isIos) setIosSuccessMessage(null);
      const response = await scheduleSms({
        leadId,
        recipientMobile: mobileNumber,
        templateId: selectedTemplate.id,
        templateName: preview.templateName || selectedTemplate.templateName,
        messageText: preview.message || '',
        scheduledAt,
      });

      if (response.success === false) {
        throw new Error(response.message || 'Failed to schedule SMS.');
      }

      void trackGoogleAnalyticsEvent('sms_scheduled');
      if (!isMountedRef.current) return;
      setScheduleSelection(selection);
      setSchedulePickerVisible(false);
      const successMessage = `${response.message || 'SMS scheduled successfully.'} ${formatIstDateKey(selection.dateKey)} at ${formatIstTime(selection.time)} IST.`;
      if (isIos) setIosSuccessMessage(successMessage);
      showToast(successMessage);
      goBackTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          navigation.goBack();
        }
      }, 2200);
    } catch (err: any) {
      actionInFlightRef.current = false;
      if (!isMountedRef.current) return;
      console.error('[SmsSendScreen] SMS schedule failed:', err);
      const message = err?.response?.data?.message || err?.message || 'Failed to schedule SMS.';
      setError(message);
      if (isIos) Alert.alert('Schedule Failed', message);
      showToast(message);
    } finally {
      if (isMountedRef.current) {
        setScheduleBusy(false);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
          hitSlop={iosBackHitSlop}
          accessibilityRole={isIos ? 'button' : undefined}
          accessibilityLabel={isIos ? 'Go back' : undefined}
        >
          <MaterialIcons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>
        <View style={[styles.headerText, isIos && styles.minWidthZero]}>
          <Text
            style={styles.headerTitle}
            numberOfLines={isIos ? 1 : undefined}
            maxFontSizeMultiplier={iosMaxFont}
          >
            SMS
          </Text>
          <Text
            style={styles.headerSubtitle}
            numberOfLines={isIos ? 1 : undefined}
            maxFontSizeMultiplier={iosSmallMaxFont}
          >
            Communication Center
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(bottomInset, 16) + 30 }]}
        contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
        keyboardDismissMode={isIos ? 'on-drag' : undefined}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          isIos ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadTemplates(true)}
              tintColor="#596AF0"
            />
          ) : undefined
        }
      >
        {!!leadName && (
          <View style={[styles.leadCard, isIos && styles.iosCardShadow]}>
            <Text style={styles.label} maxFontSizeMultiplier={iosSmallMaxFont}>
              LEAD
            </Text>
            <Text style={styles.leadName} maxFontSizeMultiplier={iosMaxFont}>
              {leadName}
            </Text>
            <Text
              style={[styles.leadMobile, isIos && styles.tabularNums]}
              maxFontSizeMultiplier={iosMaxFont}
            >
              {leadMobile || 'Mobile number will be resolved from the lead'}
            </Text>
          </View>
        )}

        {!!error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} maxFontSizeMultiplier={iosMaxFont}>
              {error}
            </Text>
          </View>
        )}

        <Text style={styles.sectionTitle} maxFontSizeMultiplier={iosMaxFont}>
          Select SMS Template
        </Text>

        {loadingTemplates ? (
          <EmailTemplateListSkeleton count={4} />
        ) : templates.length === 0 ? (
          <View style={[styles.emptyBox, isIos && styles.iosCardShadow]}>
            <Text style={styles.emptyTitle} maxFontSizeMultiplier={iosMaxFont}>
              No SMS templates available
            </Text>
            <Text style={styles.emptyText} maxFontSizeMultiplier={iosSmallMaxFont}>
              There are currently no active and published SMS templates available.
            </Text>
            <TouchableOpacity
              style={[styles.retryButton, isIos && styles.retryButtonIos]}
              onPress={() => loadTemplates(false)}
              accessibilityRole={isIos ? 'button' : undefined}
            >
              <Text style={styles.retryText} maxFontSizeMultiplier={iosMaxFont}>
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.templateList}>
            {templates.map(template => {
              const selected = selectedTemplate?.id === template.id;
              return (
                <TouchableOpacity
                  key={String(template.id)}
                  style={[
                    styles.templateCard,
                    isIos && styles.iosCardShadow,
                    selected && styles.selectedTemplateCard,
                  ]}
                  activeOpacity={0.8}
                  disabled={loadingPreview || sending || scheduleBusy}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={
                    isIos
                      ? {
                          selected,
                          disabled: loadingPreview || sending || scheduleBusy,
                        }
                      : undefined
                  }
                  onPress={() => handleSelectTemplate(template)}
                >
                  <View style={styles.templateHeader}>
                    <Text
                      style={[
                        styles.templateName,
                        isIos && styles.minWidthZero,
                        selected && styles.selectedTemplateName,
                      ]}
                      maxFontSizeMultiplier={iosMaxFont}
                    >
                      {template.templateName}
                    </Text>
                    <View style={[styles.approvedBadge, isIos && styles.approvedBadgeIos]}>
                      <Text style={styles.approvedText} maxFontSizeMultiplier={iosSmallMaxFont}>
                        {template.approvalStatus || 'PUBLISHED'}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={styles.templateBody}
                    numberOfLines={3}
                    maxFontSizeMultiplier={iosMaxFont}
                  >
                    {template.templateBody}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {selectedTemplate && (
          <View style={styles.previewSection}>
            <Text style={styles.sectionTitle} maxFontSizeMultiplier={iosMaxFont}>
              SMS Preview
            </Text>
            {loadingPreview ? (
              <EmailPreviewSkeleton />
            ) : preview ? (
              <>
                <View style={[styles.infoCard, isIos && styles.iosCardShadow]}>
                  <Text style={styles.label} maxFontSizeMultiplier={iosSmallMaxFont}>
                    RECIPIENT
                  </Text>
                  <Text
                    style={[styles.recipient, isIos && styles.tabularNums]}
                    maxFontSizeMultiplier={iosMaxFont}
                  >
                    {preview.recipient || leadMobile || '-'}
                  </Text>
                </View>

                <View style={[styles.messageCard, isIos && styles.iosCardShadow]}>
                  <Text style={styles.label} maxFontSizeMultiplier={iosSmallMaxFont}>
                    MESSAGE
                  </Text>
                  <Text style={styles.message} maxFontSizeMultiplier={iosMaxFont}>
                    {preview.message || '-'}
                  </Text>
                </View>

                {isIos && !!error && (
                  <View style={styles.inlineErrorBox}>
                    <Text style={styles.errorText} maxFontSizeMultiplier={iosMaxFont}>
                      {error}
                    </Text>
                  </View>
                )}

                {isIos && !!iosSuccessMessage && (
                  <View style={styles.inlineSuccessBox}>
                    <Text style={styles.successText} maxFontSizeMultiplier={iosMaxFont}>
                      {iosSuccessMessage}
                    </Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.sendButton, (sending || scheduleBusy) && styles.disabledButton]}
                  onPress={handleSend}
                  disabled={sending || scheduleBusy}
                  activeOpacity={0.8}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={isIos ? { disabled: sending || scheduleBusy } : undefined}
                >
                  {sending ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.sendButtonText} maxFontSizeMultiplier={iosMaxFont}>
                      Send SMS
                    </Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.scheduleButton, (sending || scheduleBusy) && styles.disabledButton]}
                  onPress={() => {
                    setScheduleSelection(getCurrentIstSelection());
                    setSchedulePickerVisible(true);
                  }}
                  disabled={sending || scheduleBusy}
                  activeOpacity={0.8}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={isIos ? { disabled: sending || scheduleBusy } : undefined}
                >
                  <Text style={styles.scheduleButtonText} maxFontSizeMultiplier={iosMaxFont}>
                    Schedule SMS
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        )}
      </ScrollView>
      <IstSchedulePicker
        visible={schedulePickerVisible}
        initialDateKey={scheduleSelection.dateKey}
        initialTime={scheduleSelection.time}
        busy={scheduleBusy}
        onCancel={() => setSchedulePickerVisible(false)}
        onConfirm={handleSchedule}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: '#F3F4F7', alignItems: 'center',
    justifyContent: 'center', marginRight: 9,
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  headerSubtitle: { marginTop: 1, fontSize: 10, color: '#6B7280' },
  content: { padding: 12, paddingBottom: 30 },
  leadCard: {
    backgroundColor: '#FFFFFF', borderRadius: 10, padding: 12,
    marginBottom: 14, borderWidth: 1, borderColor: '#E5E7EB',
  },
  leadName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  leadMobile: { marginTop: 3, fontSize: 12, color: '#6B7280' },
  label: { fontSize: 10, fontWeight: '700', color: '#6B7280', marginBottom: 5 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 8 },
  templateList: { gap: 8 },
  templateCard: {
    backgroundColor: '#FFFFFF', borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  selectedTemplateCard: { borderColor: '#596AF0', borderWidth: 1.5, backgroundColor: '#F8F9FF' },
  templateHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  templateName: { flex: 1, fontSize: 13, fontWeight: '700', color: '#111827' },
  selectedTemplateName: { color: '#4655D8' },
  approvedBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, backgroundColor: '#DCFCE7' },
  approvedText: { fontSize: 8, fontWeight: '800', color: '#15803D' },
  templateBody: { marginTop: 7, fontSize: 11.5, lineHeight: 17, color: '#6B7280' },
  previewSection: { marginTop: 18 },
  infoCard: {
    backgroundColor: '#FFFFFF', borderRadius: 10, padding: 12,
    marginBottom: 8, borderWidth: 1, borderColor: '#E5E7EB',
  },
  recipient: { fontSize: 14, fontWeight: '600', color: '#111827' },
  messageCard: {
    backgroundColor: '#FFFFFF', borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  message: { fontSize: 13, lineHeight: 19, color: '#111827' },
  sendButton: {
    marginTop: 12, backgroundColor: '#596AF0', borderRadius: 10,
    minHeight: 46, alignItems: 'center', justifyContent: 'center',
  },
  disabledButton: { opacity: 0.7 },
  sendButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  scheduleButton: {
    marginTop: 9, backgroundColor: '#FFFFFF', borderRadius: 10,
    borderWidth: 1.5, borderColor: '#596AF0', minHeight: 46,
    alignItems: 'center', justifyContent: 'center',
  },
  scheduleButtonText: { color: '#596AF0', fontSize: 14, fontWeight: '700' },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 16, alignItems: 'center' },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  emptyText: { marginTop: 5, textAlign: 'center', fontSize: 11.5, lineHeight: 17, color: '#6B7280' },
  retryButton: { marginTop: 12, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, backgroundColor: '#EEF0FF' },
  retryText: { fontSize: 12, fontWeight: '700', color: '#4655D8' },
  errorBox: { backgroundColor: '#FEF2F2', borderRadius: 9, padding: 10, marginBottom: 12, borderWidth: 1, borderColor: '#FECACA' },
  inlineErrorBox: { backgroundColor: '#FEF2F2', borderRadius: 9, padding: 10, marginTop: 12, borderWidth: 1, borderColor: '#FECACA' },
  inlineSuccessBox: {
    backgroundColor: '#ECFDF3',
    borderRadius: 9,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  successText: {
    color: '#065F46',
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: '600',
  },
  errorText: { color: '#B91C1C', fontSize: 11.5, lineHeight: 17 },
  minWidthZero: { minWidth: 0 },
  tabularNums: { fontVariant: ['tabular-nums'] },
  approvedBadgeIos: { flexShrink: 0 },
  retryButtonIos: { minHeight: 44, justifyContent: 'center' },
  iosCardShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
});

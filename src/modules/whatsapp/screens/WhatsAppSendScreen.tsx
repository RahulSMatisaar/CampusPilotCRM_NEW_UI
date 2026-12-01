import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { showToast } from '../../../components/Toast';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import { useBottomBarInset } from '../../../navigation/useBottomBarInset';
import {
  EmailTemplateListSkeleton,
  EmailPreviewSkeleton,
} from '../../../components/skeleton';
import type {
  NativeStackScreenProps,
} from '@react-navigation/native-stack';

import {
  getWhatsAppTemplates,
  previewWhatsAppTemplate,
  sendWhatsAppMessage,
  openWhatsAppMessage,
  scheduleWhatsAppMessage,
} from '../../../api/whatsappApi';
import IstSchedulePicker from '../../../components/IstSchedulePicker';
import {
  formatIstDateKey,
  formatIstTime,
  getCurrentIstSelection,
  isUtcScheduleInFuture,
  istSelectionToUtcIso,
} from '../../../utils/istSchedulingTime';

import {
  WhatsAppPreviewData,
  WhatsAppTemplate,
} from '../types/whatsapp.types';

import {
  useWhatsAppDispatchMode,
  getWhatsAppModeToast,
  WhatsAppDispatchMode,
} from '../utils/whatsappDispatchPreference';
import { normalizePhoneForWhatsApp } from '../utils/phone';

import type {
  AppStackParamList,
} from '../../../navigation/AppStackNavigator';

type Props = NativeStackScreenProps<
  AppStackParamList,
  'WhatsAppSend'
>;

export default function WhatsAppSendScreen({
  navigation,
  route,
}: Props) {
  const { leadId } = route.params;

  const bottomInset = useBottomBarInset();

  const [dispatchMode, setDispatchMode] = useWhatsAppDispatchMode();

  const [templates, setTemplates] = useState<
    WhatsAppTemplate[]
  >([]);

  const [selectedTemplate, setSelectedTemplate] =
    useState<WhatsAppTemplate | null>(null);

  const [preview, setPreview] =
    useState<WhatsAppPreviewData | null>(null);

  const [editedMessage, setEditedMessage] =
    useState('');

  const [loadingTemplates, setLoadingTemplates] =
    useState(true);

  const [loadingPreview, setLoadingPreview] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [schedulePickerVisible, setSchedulePickerVisible] = useState(false);
  const [scheduleSelection, setScheduleSelection] = useState(() => getCurrentIstSelection());

  const [error, setError] =
    useState<string | null>(null);

  // This screen is always a single lead, so the toggle is always relevant.
  const isSingleLead = true;
  const canEditMessage = dispatchMode === 'personal';

  // Sync edited message when preview arrives or mode changes.
  useEffect(() => {
    if (dispatchMode === 'personal' && preview) {
      setEditedMessage(preview.message || '');
    }
  }, [dispatchMode, preview]);

  const loadTemplates = useCallback(async () => {
    try {
      setLoadingTemplates(true);
      setError(null);

      const response =
        await getWhatsAppTemplates();

      const approvedTemplates =
        (response.data ?? []).filter(
          template =>
            template.isActive === true &&
            template.isPublished === true,
        );

      setTemplates(approvedTemplates);
    } catch (err: any) {
      console.error(
        '[WhatsAppSendScreen] Failed to load templates:',
        err,
      );

      setError(
        err?.response?.data?.message ||
          'Unable to load WhatsApp templates.',
      );
    } finally {
      setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const handleSelectTemplate = async (
    template: WhatsAppTemplate,
  ) => {
    try {
      setSelectedTemplate(template);
      setPreview(null);
      setEditedMessage('');
      setLoadingPreview(true);
      setError(null);

      const response =
        await previewWhatsAppTemplate({
          leadId,
          templateId: String(template.id),
          communicationType: 3,
        });

      if (!response.success) {
        throw new Error(
          response.message ||
            'Unable to generate preview.',
        );
      }

      setPreview(response.data);
      setEditedMessage(response.data.message || '');
    } catch (err: any) {
      console.error(
        '[WhatsAppSendScreen] Preview failed:',
        err,
      );

      setPreview(null);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to generate WhatsApp preview.',
      );
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleToggleDispatchMode = (
    mode: WhatsAppDispatchMode,
  ) => {
    setDispatchMode(mode);
    showToast(getWhatsAppModeToast(mode));
  };

  const handleSend = async () => {
    if (!selectedTemplate || !preview) {
      return;
    }

    try {
      setSending(true);
      setError(null);

      // ─── CHOICE 1: WHATSAPP WEB / PERSONAL ───
      if (dispatchMode === 'personal') {
        const cleanPhone = normalizePhoneForWhatsApp(
          preview.recipient,
        );

        if (!cleanPhone) {
          throw new Error(
            'Lead has no valid phone number for WhatsApp.',
          );
        }

        const finalMessage = editedMessage || preview.message || '';

        // 1. Log the action in the backend & get the wa.me URL.
        const res = await openWhatsAppMessage({
          leadId,
          templateId: String(selectedTemplate.id),
          recipient: cleanPhone,
          message: finalMessage,
        });

        // 2. Build the target URL (prefer backend's, fall back locally).
        const targetUrl =
          res?.data?.whatsAppUrl ||
          res?.whatsAppUrl ||
          `https://wa.me/${cleanPhone}?text=${encodeURIComponent(finalMessage)}`;

        // 3. On Android 11+/Redmi (MIUI), canOpenURL('https://...')
        //    returns false unless <queries> are declared in the manifest.
        //    openURL itself works fine and handles fallback (browser),
        //    so we skip canOpenURL and catch only the rare true failure.
        try {
          await Linking.openURL(targetUrl);
        } catch (openErr) {
          console.error(
            '[WhatsAppSendScreen] Linking.openURL failed:',
            openErr,
            'URL:',
            targetUrl,
          );
          throw new Error(
            'Could not open WhatsApp. Please make sure WhatsApp or a browser is installed.',
          );
        }

        void trackGoogleAnalyticsEvent('whatsapp_sent', { mode: 'app' });
        showToast(
          'WhatsApp opened. Send the message to complete the dispatch.',
        );
        setTimeout(() => navigation.goBack(), 1500);
        return;
      }

      // ─── CHOICE 2: OFFICIAL WHATSAPP API (direct) ───
      const response =
        await sendWhatsAppMessage({
          leadId,
          templateId: String(selectedTemplate.id),
        });

      if (!response.success) {
        throw new Error(
          response.message ||
            'Failed to send WhatsApp message.',
        );
      }

      void trackGoogleAnalyticsEvent('whatsapp_sent', { mode: 'official_api' });
      showToast(
        response.message ||
          'WhatsApp message dispatched successfully.',
      );
      setTimeout(() => navigation.goBack(), 2500);
    } catch (err: any) {
      console.error(
        '[WhatsAppSendScreen] Send failed:',
        err,
      );

      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to send WhatsApp message.';

      setError(message);
      showToast(message);
    } finally {
      setSending(false);
    }
  };

  const handleSchedule = async (selection: { dateKey: string; time: string }) => {
    if (dispatchMode !== 'direct') {
      showToast('Scheduling is available only through the Official API.');
      return;
    }
    if (!selectedTemplate || !preview) {
      showToast('Please select a WhatsApp template and load its preview.');
      return;
    }

    try {
      const scheduledAt = istSelectionToUtcIso(selection.dateKey, selection.time);
      if (!isUtcScheduleInFuture(scheduledAt)) {
        showToast('Choose a future date and time (IST).');
        return;
      }

      setScheduleBusy(true);
      setError(null);
      const response = await scheduleWhatsAppMessage({
        leadId,
        templateId: String(selectedTemplate.id),
        templateName: preview.templateName || selectedTemplate.templateName,
        dynamicVariables: null,
        scheduledAt,
      });

      if (response.success === false) {
        throw new Error(response.message || 'Failed to schedule WhatsApp message.');
      }

      void trackGoogleAnalyticsEvent('whatsapp_scheduled');
      setScheduleSelection(selection);
      setSchedulePickerVisible(false);
      showToast(`${response.message || 'WhatsApp message scheduled successfully.'} ${formatIstDateKey(selection.dateKey)} at ${formatIstTime(selection.time)} IST.`);
      setTimeout(() => navigation.goBack(), 2200);
    } catch (err: any) {
      console.error('[WhatsAppSendScreen] Schedule failed:', err);
      const message = err?.response?.data?.message || err?.message || 'Failed to schedule WhatsApp message.';
      setError(message);
      showToast(message);
    } finally {
      setScheduleBusy(false);
    }
  };

  return (
    <View style={styles.container}>

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="arrow-back"
            size={20}
            color="#111827"
          />
        </TouchableOpacity>

        <View>
          <Text style={styles.headerTitle}>
            WhatsApp
          </Text>

          <Text style={styles.headerSubtitle}>
            Communication Center
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 28 + bottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
      >

        {/* ERROR */}
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {error}
            </Text>
          </View>
        )}

        {/* DISPATCH TOGGLE — single lead */}
        {isSingleLead && (
          <View style={styles.dispatchCard}>
            <View style={styles.dispatchLeft}>
              <Text style={styles.dispatchLabel}>
                DISPATCH METHOD
              </Text>
              <Text style={styles.dispatchHint}>
                {dispatchMode === 'direct'
                  ? 'Official Gateway: sends automatically via verified business number.'
                  : 'WhatsApp Web: records log in CRM and opens WhatsApp in a new tab.'}
              </Text>
            </View>

            <View style={styles.dispatchToggle}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Use Official API"
                onPress={() => handleToggleDispatchMode('direct')}
                style={[
                  styles.dispatchOption,
                  dispatchMode === 'direct' && styles.dispatchOptionActive,
                ]}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.dispatchText,
                    dispatchMode === 'direct' && styles.dispatchTextActive,
                  ]}
                >
                  Official API
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Use WhatsApp Web"
                onPress={() => handleToggleDispatchMode('personal')}
                style={[
                  styles.dispatchOption,
                  dispatchMode === 'personal' && styles.dispatchOptionActive,
                ]}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.dispatchText,
                    dispatchMode === 'personal' && styles.dispatchTextActive,
                  ]}
                >
                  WhatsApp Web
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* TEMPLATE SECTION */}
        <Text style={styles.sectionTitle}>
          Select Template
        </Text>

        {loadingTemplates ? (
          <EmailTemplateListSkeleton count={3} />
        ) : templates.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>
              No templates available
            </Text>

            <Text style={styles.emptyText}>
              There are currently no active and published
              WhatsApp templates available.
            </Text>
          </View>
        ) : (
          <View style={styles.templateList}>
            {templates.map(template => {
              const selected =
                selectedTemplate?.id === template.id;

              return (
                <TouchableOpacity
                  key={String(template.id)}
                  style={[
                    styles.templateCard,
                    selected &&
                      styles.selectedTemplateCard,
                  ]}
                  activeOpacity={0.8}
                  onPress={() =>
                    handleSelectTemplate(template)
                  }
                  disabled={
                    loadingPreview || sending || scheduleBusy
                  }
                >
                  <View style={styles.templateHeader}>
                    <Text
                      style={[
                        styles.templateName,
                        selected &&
                          styles.selectedTemplateName,
                      ]}
                    >
                      {template.templateName}
                    </Text>

                    <View style={styles.publishedBadge}>
                      <Text
                        style={styles.publishedText}
                      >
                        PUBLISHED
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={styles.templateBody}
                    numberOfLines={3}
                  >
                    {template.templateBody}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* PREVIEW */}
        {selectedTemplate && (
          <View style={styles.previewSection}>

            <Text style={styles.sectionTitle}>
              Preview
            </Text>

            {loadingPreview ? (
              <EmailPreviewSkeleton />
            ) : preview ? (
              <>
                <View style={styles.recipientCard}>
                  <Text style={styles.label}>
                    Recipient
                  </Text>

                  <Text style={styles.recipient}>
                    {preview.recipient || '-'}
                  </Text>
                </View>

                <View style={styles.messageCard}>
                  <Text style={styles.label}>
                    Message
                  </Text>

                  {canEditMessage ? (
                    <TextInput
                      multiline
                      value={editedMessage}
                      onChangeText={setEditedMessage}
                      style={styles.messageInput}
                      placeholder="Edit before opening WhatsApp..."
                      placeholderTextColor="#9CA3AF"
                    />
                  ) : (
                    <Text style={styles.message}>
                      {preview.message || '-'}
                    </Text>
                  )}
                </View>

                <TouchableOpacity
                  style={[
                    styles.sendButton,
                    (sending || scheduleBusy) &&
                      styles.disabledButton,
                  ]}
                  onPress={handleSend}
                  disabled={sending || scheduleBusy}
                  activeOpacity={0.8}
                >
                  {sending ? (
                    <ActivityIndicator
                      color="#FFFFFF"
                    />
                  ) : (
                    <Text style={styles.sendButtonText}>
                      {dispatchMode === 'personal'
                        ? 'Open WhatsApp'
                        : 'Send WhatsApp'}
                    </Text>
                  )}
                </TouchableOpacity>
                {dispatchMode === 'direct' && (
                  <TouchableOpacity
                    style={[styles.scheduleButton, (sending || scheduleBusy) && styles.disabledButton]}
                    onPress={() => {
                      setScheduleSelection(getCurrentIstSelection());
                      setSchedulePickerVisible(true);
                    }}
                    disabled={sending || scheduleBusy}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.scheduleButtonText}>Schedule WhatsApp</Text>
                  </TouchableOpacity>
                )}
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
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },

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
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F3F4F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },

  headerSubtitle: {
    marginTop: 1,
    fontSize: 10,
    color: '#6B7280',
  },

  content: {
    padding: 12,
    paddingBottom: 28,
  },

  /* ─── DISPATCH TOGGLE ─── */
  dispatchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  dispatchLeft: {
    flex: 1,
  },

  dispatchLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#6B7280',
    letterSpacing: 0.5,
  },

  dispatchHint: {
    marginTop: 2,
    fontSize: 10,
    color: '#6B7280',
    lineHeight: 14,
  },

  dispatchToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF0F3',
    borderRadius: 10,
    padding: 3,
  },

  dispatchOption: {
    minHeight: 30,
    paddingHorizontal: 9,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },

  dispatchOptionActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },

  dispatchText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6B7280',
  },

  dispatchTextActive: {
    color: '#128C7E',
    fontWeight: '700',
  },

  /* ─── TEMPLATES ─── */
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },

  templateList: {
    gap: 7,
  },

  templateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  selectedTemplateCard: {
    borderColor: '#25D366',
    borderWidth: 1.5,
    backgroundColor: '#F7FFFA',
  },

  templateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  templateName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },

  selectedTemplateName: {
    color: '#128C7E',
  },

  publishedBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
  },

  publishedText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#15803D',
  },

  templateBody: {
    marginTop: 7,
    fontSize: 11.5,
    lineHeight: 17,
    color: '#6B7280',
  },

  /* ─── PREVIEW ─── */
  previewSection: {
    marginTop: 18,
  },

  recipientCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  messageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  label: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 4,
  },

  recipient: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },

  message: {
    fontSize: 13,
    lineHeight: 19,
    color: '#111827',
  },

  messageInput: {
    minHeight: 60,
    fontSize: 13,
    lineHeight: 19,
    color: '#111827',
    textAlignVertical: 'top',
    padding: 0,
  },

  sendButton: {
    marginTop: 12,
    backgroundColor: '#25D366',
    borderRadius: 10,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },

  disabledButton: {
    opacity: 0.7,
  },

  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  scheduleButton: {
    marginTop: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#344DB5',
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scheduleButtonText: {
    color: '#344DB5',
    fontSize: 14,
    fontWeight: '700',
  },

  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
  },

  previewLoading: {
    alignItems: 'center',
    paddingVertical: 24,
  },

  loadingText: {
    marginTop: 7,
    fontSize: 11,
    color: '#6B7280',
  },

  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },

  emptyText: {
    marginTop: 5,
    textAlign: 'center',
    fontSize: 11.5,
    lineHeight: 17,
    color: '#6B7280',
  },

  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 9,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },

  errorText: {
    color: '#B91C1C',
    fontSize: 11.5,
    lineHeight: 17,
  },
});

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  isIosPickingInProgressError,
  normalizeIosDocumentAsset,
} from '../../../utils/iosDocumentPicker';
import { useNavigation, useRoute } from '@react-navigation/native';
import RenderHtml from 'react-native-render-html';
import { useBottomBarInset } from '../../../navigation/useBottomBarInset';
import { showToast } from '../../../components/Toast';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import { EmailPreviewSkeleton } from '../../../components/skeleton';
import IstSchedulePicker from '../../../components/IstSchedulePicker';
import {
  formatIstDateKey,
  formatIstTime,
  getCurrentIstSelection,
  isUtcScheduleInFuture,
  istSelectionToUtcIso,
} from '../../../utils/istSchedulingTime';

import {
  previewEmailTemplate,
  sendEmail,
  scheduleEmail,
} from '../../../api/emailApi';

type RouteParams = {
  leadId: string;
  leadEmail: string;
  leadName?: string;
  templateId: string;
  templateName?: string;
};

type Attachment = {
  uri: string;
  name: string;
  mimeType?: string;
  size?: number;
};

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;
const iosBackHitSlop = isIos ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined;
const iosAddAttachmentHitSlop = isIos ? { top: 7, bottom: 7, left: 6, right: 6 } : undefined;
const iosRemoveAttachmentHitSlop = isIos ? { top: 14, bottom: 14, left: 10, right: 10 } : undefined;

const EmailPreviewScreen = () => {
  const bottomInset = useBottomBarInset();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { width } = useWindowDimensions();

  const {
    leadId,
    leadEmail,
    leadName,
    templateId,
    templateName,
  } = route.params as RouteParams;

  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [schedulePickerVisible, setSchedulePickerVisible] = useState(false);
  const [scheduleSelection, setScheduleSelection] = useState(() => getCurrentIstSelection());
  const [error, setError] = useState<string | null>(null);
  const [iosSuccessMessage, setIosSuccessMessage] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const isPickingAttachmentRef = useRef(false);
  const actionInFlightRef = useRef(false);
  const popTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (popTimerRef.current) {
        clearTimeout(popTimerRef.current);
      }
    };
  }, []);

  const recipient = useMemo(
    () => leadEmail?.trim() || '',
    [leadEmail],
  );

  const htmlContentWidth = isIos ? Math.max(width - 90, 200) : width - 64;

  const htmlSource = useMemo(
    () => (preview?.message ? { html: preview.message } : null),
    [preview?.message],
  );

  const htmlTagsStyles = useMemo(
    () => ({
      body: styles.messageHtml,
      p: styles.messageParagraph,
      br: { marginBottom: 8 },
      a: { color: '#596AF0' },
      ...(isIos
        ? {
            img: { maxWidth: '100%' as const },
            table: { maxWidth: '100%' as const },
          }
        : {}),
    }),
    [],
  );

  const iosDefaultTextProps = useMemo(
    () => ({ maxFontSizeMultiplier: 1.25 }),
    [],
  );

  const iosRenderersProps = useMemo(
    () => ({ img: { enableExperimentalPercentWidth: true } }),
    [],
  );

  const loadPreview = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await previewEmailTemplate({
        leadId,
        templateId,
        communicationType: 1,
      });

      if (!response.success) {
        throw new Error(
          response.message || 'Unable to generate email preview.',
        );
      }

      setPreview(response.data);
    } catch (err: any) {
      console.error(
        '[EmailPreviewScreen] Preview failed:',
        err,
      );

      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Unable to generate email preview.';

      setError(message);

      showToast(message);
    } finally {
      setLoading(false);
    }
  };

  const handlePickAttachment = async () => {
    if (Platform.OS === 'ios' && isPickingAttachmentRef.current) {
      return;
    }
    if (Platform.OS === 'ios') {
      isPickingAttachmentRef.current = true;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const selectedFiles: Attachment[] = result.assets.map((file: any) => {
        if (Platform.OS === 'ios') {
          return normalizeIosDocumentAsset(file, 'attachment');
        }
        return {
          uri: file.uri,
          name: file.name,
          mimeType: file.mimeType,
          size: file.size,
        };
      });

      setAttachments(previous => [
        ...previous,
        ...selectedFiles,
      ]);
    } catch (err: any) {
      if (isIosPickingInProgressError(err)) {
        return;
      }
      console.error(
        '[EmailPreviewScreen] Attachment picker failed:',
        err,
      );

      showToast(err?.message || 'Unable to select attachment.');
    } finally {
      if (Platform.OS === 'ios') {
        isPickingAttachmentRef.current = false;
      }
    }
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments(previous =>
      previous.filter((_, fileIndex) => fileIndex !== index),
    );
  };

  const handleSend = async () => {
    if (actionInFlightRef.current || sending || scheduleBusy) {
      return;
    }

    if (!recipient) {
      if (isIos) {
        const message = 'Recipient email not available for this lead.';
        setError(message);
        Alert.alert('Cannot Send Email', message);
      } else {
        showToast('Lead email address is not available.');
      }
      return;
    }

    if (!preview) {
      const message = 'Please load the email preview before sending.';
      if (isIos) {
        setError(message);
        Alert.alert('Cannot Send Email', message);
      }
      showToast(message);
      return;
    }

    try {
      actionInFlightRef.current = true;
      setSending(true);
      setError(null);
      if (isIos) setIosSuccessMessage(null);

      const response = await sendEmail({
        leadId,
        to: [recipient],
        cc: [],
        bcc: [],
        subject: preview.subject || '',
        templateId,
        htmlBody: preview.message || '',
        attachments,
        fromName: '',
        fromEmail: '',
        replyToEmail: '',
        excludedTemplateAttachmentIds: [],
      });

      void trackGoogleAnalyticsEvent('email_sent');
      if (!isMountedRef.current) return;
      const successMessage = response.message || 'Email queued successfully.';
      if (isIos) setIosSuccessMessage(successMessage);
      showToast(successMessage);
      popTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          navigation.pop(2);
        }
      }, 2500);
    } catch (err: any) {
      actionInFlightRef.current = false;
      if (!isMountedRef.current) return;
      console.error(
        '[EmailPreviewScreen] Send failed:',
        err,
      );

      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to send email.';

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

    if (!recipient) {
      if (isIos) {
        const message = 'Recipient email not available for this lead.';
        setError(message);
        Alert.alert('Cannot Schedule Email', message);
      } else {
        showToast('Lead email address is not available.');
      }
      return;
    }
    if (!preview) {
      const message = 'Please load the email preview before scheduling.';
      if (isIos) {
        setError(message);
        Alert.alert('Cannot Schedule Email', message);
      }
      showToast(message);
      return;
    }
    if (attachments.length > 0) {
      const message = 'Scheduled email does not support additional attachments yet. Remove them to schedule.';
      if (isIos) {
        setError(message);
        Alert.alert('Cannot Schedule Email', message);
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
      const response = await scheduleEmail({
        LeadId: leadId,
        RecipientEmail: recipient,
        TemplateId: templateId,
        Subject: preview.subject || '',
        HtmlBody: preview.message || '',
        ScheduledAt: scheduledAt,
      });

      if (response.success === false) {
        throw new Error(response.message || 'Failed to schedule email.');
      }

      void trackGoogleAnalyticsEvent('email_scheduled');
      if (!isMountedRef.current) return;
      setScheduleSelection(selection);
      setSchedulePickerVisible(false);
      const successMessage = `${response.message || 'Email scheduled successfully.'} ${formatIstDateKey(selection.dateKey)} at ${formatIstTime(selection.time)} IST.`;
      if (isIos) setIosSuccessMessage(successMessage);
      showToast(successMessage);
      popTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          navigation.pop(2);
        }
      }, 2500);
    } catch (err: any) {
      actionInFlightRef.current = false;
      if (!isMountedRef.current) return;
      console.error('[EmailPreviewScreen] Schedule failed:', err);
      const message = err?.response?.data?.message || err?.message || 'Failed to schedule email.';
      setError(message);
      if (isIos) Alert.alert('Schedule Failed', message);
      showToast(message);
    } finally {
      if (isMountedRef.current) {
        setScheduleBusy(false);
      }
    }
  };

  React.useEffect(() => {
    loadPreview();
  }, []);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(bottomInset, 16) + 32 }]}
        contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
        keyboardDismissMode={isIos ? 'on-drag' : undefined}
        keyboardShouldPersistTaps={isIos ? 'handled' : undefined}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={[styles.backButton, isIos && styles.iosCardShadow]}
            onPress={() => navigation.goBack()}
            hitSlop={iosBackHitSlop}
            accessibilityRole={isIos ? 'button' : undefined}
            accessibilityLabel={isIos ? 'Go back' : undefined}
          >
            <Text
              style={styles.backButtonText}
              allowFontScaling={isIos ? false : undefined}
            >
              ‹
            </Text>
          </TouchableOpacity>

          <View style={[styles.headerTextContainer, isIos && styles.minWidthZero]}>
            <Text
              style={styles.title}
              maxFontSizeMultiplier={iosMaxFont}
            >
              Email Preview
            </Text>

            {!!templateName && (
              <Text
                style={styles.templateName}
                maxFontSizeMultiplier={iosMaxFont}
              >
                {templateName}
              </Text>
            )}
          </View>
        </View>

        <View style={[styles.recipientCard, isIos && styles.iosCardShadow]}>
          <Text
            style={styles.label}
            maxFontSizeMultiplier={iosSmallMaxFont}
          >
            To
          </Text>
          <Text
            style={styles.recipient}
            maxFontSizeMultiplier={iosMaxFont}
          >
            {recipient || 'No email address'}
          </Text>

          {!!leadName && (
            <Text
              style={styles.leadName}
              maxFontSizeMultiplier={iosMaxFont}
            >
              {leadName}
            </Text>
          )}
        </View>

        {loading ? (
          <EmailPreviewSkeleton />
        ) : error && !preview ? (
          <View style={[styles.errorContainer, isIos && styles.iosCardShadow]}>
            <Text
              style={styles.errorTitle}
              maxFontSizeMultiplier={iosMaxFont}
            >
              Unable to load preview
            </Text>

            <Text
              style={styles.errorText}
              maxFontSizeMultiplier={iosMaxFont}
            >
              {error}
            </Text>

            <TouchableOpacity
              style={[styles.retryButton, isIos && styles.retryButtonIos]}
              onPress={loadPreview}
              accessibilityRole={isIos ? 'button' : undefined}
            >
              <Text
                style={styles.retryButtonText}
                maxFontSizeMultiplier={iosMaxFont}
              >
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={[styles.subjectCard, isIos && styles.iosCardShadow]}>
              <Text
                style={styles.label}
                maxFontSizeMultiplier={iosSmallMaxFont}
              >
                Subject
              </Text>

              <Text
                style={styles.subject}
                maxFontSizeMultiplier={iosMaxFont}
              >
                {preview?.subject || 'No subject'}
              </Text>
            </View>

            <View style={[styles.bodyCard, isIos && styles.iosCardShadow]}>
              <Text
                style={styles.label}
                maxFontSizeMultiplier={iosSmallMaxFont}
              >
                Message
              </Text>

              <View style={[styles.messageContainer, isIos && styles.messageContainerIos]}>
                {htmlSource ? (
                  <RenderHtml
                    contentWidth={htmlContentWidth}
                    source={htmlSource}
                    baseStyle={styles.messageHtml}
                    tagsStyles={htmlTagsStyles}
                    defaultTextProps={isIos ? iosDefaultTextProps : undefined}
                    renderersProps={isIos ? iosRenderersProps : undefined}
                  />
                ) : (
                  <Text
                    style={styles.message}
                    maxFontSizeMultiplier={iosMaxFont}
                  >
                    No message available.
                  </Text>
                )}
              </View>
            </View>

            <View style={[styles.attachmentCard, isIos && styles.iosCardShadow]}>
              <View style={styles.attachmentHeader}>
                <Text
                  style={styles.label}
                  maxFontSizeMultiplier={iosSmallMaxFont}
                >
                  Attachments
                </Text>

                <TouchableOpacity
                  style={styles.addAttachmentButton}
                  onPress={handlePickAttachment}
                  hitSlop={iosAddAttachmentHitSlop}
                  accessibilityRole={isIos ? 'button' : undefined}
                >
                  <Text
                    style={styles.addAttachmentText}
                    maxFontSizeMultiplier={iosMaxFont}
                  >
                    + Add
                  </Text>
                </TouchableOpacity>
              </View>

              {attachments.length === 0 ? (
                <Text
                  style={styles.noAttachmentText}
                  maxFontSizeMultiplier={iosMaxFont}
                >
                  No additional attachments
                </Text>
              ) : (
                attachments.map((file, index) => (
                  <View
                    key={`${file.uri}-${index}`}
                    style={styles.attachmentRow}
                  >
                    <View style={[styles.attachmentInfo, isIos && styles.minWidthZero]}>
                      <Text
                        style={styles.attachmentName}
                        numberOfLines={1}
                        maxFontSizeMultiplier={iosMaxFont}
                      >
                        {file.name}
                      </Text>

                      {file.size ? (
                        <Text
                          style={[styles.attachmentSize, isIos && styles.tabularNums]}
                          maxFontSizeMultiplier={iosSmallMaxFont}
                        >
                          {(file.size / 1024).toFixed(1)} KB
                        </Text>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      onPress={() =>
                        handleRemoveAttachment(index)
                      }
                      hitSlop={iosRemoveAttachmentHitSlop}
                      accessibilityRole={isIos ? 'button' : undefined}
                      accessibilityLabel={isIos ? `Remove ${file.name}` : undefined}
                    >
                      <Text
                        style={styles.removeText}
                        maxFontSizeMultiplier={iosSmallMaxFont}
                      >
                        Remove
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            {!!error && (
              <View style={styles.inlineError}>
                <Text
                  style={styles.errorText}
                  maxFontSizeMultiplier={iosMaxFont}
                >
                  {error}
                </Text>
              </View>
            )}

            {isIos && !!iosSuccessMessage && (
              <View style={styles.inlineSuccessBox}>
                <Text
                  style={styles.successText}
                  maxFontSizeMultiplier={iosMaxFont}
                >
                  {iosSuccessMessage}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.sendButton,
                (sending || scheduleBusy) && styles.sendButtonDisabled,
              ]}
              onPress={handleSend}
              disabled={sending || scheduleBusy}
              accessibilityRole={isIos ? 'button' : undefined}
            >
              {sending ? (
                <View style={styles.sendLoading}>
                  <ActivityIndicator
                    size="small"
                    color="#FFFFFF"
                  />

                  <Text
                    style={styles.sendButtonText}
                    maxFontSizeMultiplier={iosMaxFont}
                  >
                    Sending...
                  </Text>
                </View>
              ) : (
                <Text
                  style={styles.sendButtonText}
                  maxFontSizeMultiplier={iosMaxFont}
                >
                  Send Email
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.scheduleButton, (sending || scheduleBusy) && styles.sendButtonDisabled]}
              onPress={() => {
                setScheduleSelection(getCurrentIstSelection());
                setSchedulePickerVisible(true);
              }}
              disabled={sending || scheduleBusy}
              accessibilityRole={isIos ? 'button' : undefined}
            >
              <Text
                style={styles.scheduleButtonText}
                maxFontSizeMultiplier={iosMaxFont}
              >
                Schedule Email
              </Text>
            </TouchableOpacity>
          </>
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
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FC',
  },

  content: {
    padding: 16,
    paddingBottom: 32,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginRight: 12,
  },

  backButtonText: {
    fontSize: 30,
    lineHeight: 32,
  },

  headerTextContainer: {
    flex: 1,
  },

  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
  },

  templateName: {
    marginTop: 4,
    fontSize: 13,
    color: '#6B7280',
  },

  recipientCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },

  subjectCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },

  bodyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },

  attachmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },

  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 6,
    textTransform: 'uppercase',
  },

  recipient: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },

  leadName: {
    marginTop: 4,
    fontSize: 13,
    color: '#6B7280',
  },

  subject: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },

  messageContainer: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 12,
  },

  message: {
    fontSize: 14,
    lineHeight: 21,
    color: '#374151',
  },

  messageHtml: {
    fontSize: 14,
    lineHeight: 21,
    color: '#374151',
  },

  messageParagraph: {
    marginTop: 0,
    marginBottom: 10,
    fontSize: 14,
    lineHeight: 21,
    color: '#374151',
  },

  attachmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  addAttachmentButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
  },

  addAttachmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#596AF0',
  },

  noAttachmentText: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 8,
  },

  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
  },

  attachmentInfo: {
    flex: 1,
    marginRight: 10,
  },

  attachmentName: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },

  attachmentSize: {
    marginTop: 3,
    fontSize: 11,
    color: '#9CA3AF',
  },

  removeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },

  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },

  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6B7280',
  },

  errorContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },

  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#DC2626',
    marginBottom: 8,
  },

  errorText: {
    fontSize: 13,
    color: '#B91C1C',
    textAlign: 'center',
  },

  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#596AF0',
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  inlineError: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },

  inlineSuccessBox: {
    backgroundColor: '#ECFDF3',
    borderRadius: 9,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },

  successText: {
    color: '#065F46',
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },

  sendButton: {
    height: 50,
    borderRadius: 10,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  sendButtonDisabled: {
    opacity: 0.6,
  },

  scheduleButton: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#596AF0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },

  scheduleButtonText: {
    color: '#596AF0',
    fontSize: 15,
    fontWeight: '700',
  },

  sendButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  sendLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  minWidthZero: {
    minWidth: 0,
  },

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },

  messageContainerIos: {
    overflow: 'hidden',
  },

  retryButtonIos: {
    minHeight: 44,
    justifyContent: 'center',
  },

  iosCardShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
});

export default EmailPreviewScreen;

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;
const iosBackHitSlop = isIos ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined;
const iosToggleHitSlop = isIos ? { top: 7, bottom: 7, left: 4, right: 4 } : undefined;

const canOpenUrlSafely = async (url: string): Promise<boolean> => {
  try {
    return await Linking.canOpenURL(url);
  } catch {
    return false;
  }
};

const openWhatsAppOnIos = async (
  cleanPhone: string,
  message: string,
  targetUrl: string,
): Promise<'app' | 'web'> => {
  const encodedPhone = encodeURIComponent(cleanPhone);
  const query = message
    ? `phone=${encodedPhone}&text=${encodeURIComponent(message)}`
    : `phone=${encodedPhone}`;
  const nativeUrl = `whatsapp://send?${query}`;
  const businessUrl = `whatsapp-smb://send?${query}`;
  const trimmedTargetUrl = targetUrl.trim();
  const isHttpsTargetUrl = /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmedTargetUrl);
  const webFallbackUrl = isHttpsTargetUrl
    ? trimmedTargetUrl
    : message
      ? `https://wa.me/${encodedPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/${encodedPhone}`;

  const candidates =
    trimmedTargetUrl.startsWith('whatsapp://') || trimmedTargetUrl.startsWith('whatsapp-smb://')
      ? [trimmedTargetUrl, nativeUrl, businessUrl]
      : [nativeUrl, businessUrl];

  for (const appUrl of candidates) {
    if (await canOpenUrlSafely(appUrl)) {
      try {
        await Linking.openURL(appUrl);
        return 'app';
      } catch (err) {
        console.warn('[WhatsAppSendScreen] iOS native WhatsApp openURL failed:', err);
      }
    }
  }

  if (await canOpenUrlSafely(webFallbackUrl)) {
    try {
      await Linking.openURL(webFallbackUrl);
      return 'web';
    } catch (openErr) {
      console.error('[WhatsAppSendScreen] iOS wa.me fallback failed:', openErr, 'URL:', webFallbackUrl);
    }
  }

  Alert.alert(
    'Unable to Open WhatsApp',
    'WhatsApp is not installed on this device and the web link could not be opened.',
  );
  throw new Error(
    'Could not open WhatsApp. Please install WhatsApp or make sure Safari can open wa.me links.',
  );
};

export default function WhatsAppSendScreen({
  navigation,
  route,
}: Props) {
  const { leadId } = route.params;

  const insets = useSafeAreaInsets();
  const bottomInset = useBottomBarInset();
  const scrollViewRef = useRef<ScrollView | null>(null);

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

  const [refreshing, setRefreshing] =
    useState(false);

  const [loadingPreview, setLoadingPreview] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [schedulePickerVisible, setSchedulePickerVisible] = useState(false);
  const [scheduleSelection, setScheduleSelection] = useState(() => getCurrentIstSelection());

  const [error, setError] =
    useState<string | null>(null);
  const [iosSuccessMessage, setIosSuccessMessage] =
    useState<string | null>(null);

  const actionInFlightRef = useRef(false);
  const goBackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const previewRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (goBackTimerRef.current) {
        clearTimeout(goBackTimerRef.current);
      }
    };
  }, []);

  // This screen is always a single lead, so the toggle is always relevant.
  const isSingleLead = true;
  const canEditMessage = dispatchMode === 'personal';

  // Sync edited message when preview arrives or mode changes.
  useEffect(() => {
    if (dispatchMode === 'personal' && preview) {
      setEditedMessage(preview.message || '');
    }
  }, [dispatchMode, preview]);

  const loadTemplates = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoadingTemplates(true);
      }
      setError(null);

      const response =
        await getWhatsAppTemplates();

      if (!isMountedRef.current) return;

      const approvedTemplates =
        (response.data ?? []).filter(
          template =>
            template.isActive === true &&
            template.isPublished === true,
        );

      setTemplates(approvedTemplates);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      console.error(
        '[WhatsAppSendScreen] Failed to load templates:',
        err,
      );

      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load WhatsApp templates.',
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

  const handleSelectTemplate = async (
    template: WhatsAppTemplate,
  ) => {
    if (loadingPreview || sending || scheduleBusy) return;
    const requestId = ++previewRequestIdRef.current;

    try {
      setSelectedTemplate(template);
      setPreview(null);
      setEditedMessage('');
      setLoadingPreview(true);
      setError(null);
      if (isIos) setIosSuccessMessage(null);

      const response =
        await previewWhatsAppTemplate({
          leadId,
          templateId: String(template.id),
          communicationType: 3,
        });

      if (!isMountedRef.current || requestId !== previewRequestIdRef.current) {
        return;
      }

      if (!response.success) {
        throw new Error(
          response.message ||
            'Unable to generate preview.',
        );
      }

      setPreview(response.data);
      setEditedMessage(response.data.message || '');
    } catch (err: any) {
      if (!isMountedRef.current || requestId !== previewRequestIdRef.current) {
        return;
      }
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
      if (isMountedRef.current && requestId === previewRequestIdRef.current) {
        setLoadingPreview(false);
      }
    }
  };

  const handleToggleDispatchMode = (
    mode: WhatsAppDispatchMode,
  ) => {
    setDispatchMode(mode);
    if (isIos) setIosSuccessMessage(null);
    showToast(getWhatsAppModeToast(mode));
  };

  const handleSend = async () => {
    if (actionInFlightRef.current || sending || scheduleBusy) {
      return;
    }

    if (!selectedTemplate || !preview) {
      return;
    }

    try {
      actionInFlightRef.current = true;
      setSending(true);
      setError(null);
      if (isIos) setIosSuccessMessage(null);

      // ─── CHOICE 1: WHATSAPP WEB / PERSONAL ───
      if (dispatchMode === 'personal') {
        const cleanPhone = normalizePhoneForWhatsApp(
          preview.recipient,
        );

        if (!cleanPhone || (isIos && cleanPhone.length < 7)) {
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

        // 3. On iOS, try whatsapp:// / whatsapp-smb:// when installed, then wa.me web fallback.
        //    On Android 11+/Redmi (MIUI), canOpenURL('https://...') returns false unless
        //    <queries> are declared in the manifest, while openURL works directly.
        if (isIos) {
          const openedVia = await openWhatsAppOnIos(cleanPhone, finalMessage, targetUrl);
          if (!isMountedRef.current) return;
          const iosNotice =
            openedVia === 'web'
              ? 'WhatsApp app not found. Opened WhatsApp Web link in Safari.'
              : 'WhatsApp opened. Send the message to complete the dispatch.';
          setIosSuccessMessage(iosNotice);
        } else {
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
        }

        void trackGoogleAnalyticsEvent('whatsapp_sent', { mode: 'app' });
        showToast(
          'WhatsApp opened. Send the message to complete the dispatch.',
        );
        goBackTimerRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            navigation.goBack();
          }
        }, 1500);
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
      if (!isMountedRef.current) return;
      const successMsg =
        response.message ||
        'WhatsApp message dispatched successfully.';
      if (isIos) setIosSuccessMessage(successMsg);
      showToast(successMsg);
      goBackTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          navigation.goBack();
        }
      }, 2500);
    } catch (err: any) {
      actionInFlightRef.current = false;
      if (!isMountedRef.current) return;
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
      if (isMountedRef.current) {
        setSending(false);
      }
    }
  };

  const handleSchedule = async (selection: { dateKey: string; time: string }) => {
    if (actionInFlightRef.current || sending || scheduleBusy) {
      return;
    }

    if (dispatchMode !== 'direct') {
      const msg = 'Scheduling is available only through the Official API.';
      if (isIos) Alert.alert('Scheduling Unavailable', msg);
      showToast(msg);
      return;
    }
    if (!selectedTemplate || !preview) {
      const msg = 'Please select a WhatsApp template and load its preview.';
      if (isIos) Alert.alert('Select a Template', msg);
      showToast(msg);
      return;
    }

    try {
      const scheduledAt = istSelectionToUtcIso(selection.dateKey, selection.time);
      if (!isUtcScheduleInFuture(scheduledAt)) {
        const msg = 'Choose a future date and time (IST).';
        if (isIos) Alert.alert('Invalid Time', msg);
        showToast(msg);
        return;
      }

      actionInFlightRef.current = true;
      setScheduleBusy(true);
      setError(null);
      if (isIos) setIosSuccessMessage(null);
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
      if (!isMountedRef.current) return;
      setScheduleSelection(selection);
      setSchedulePickerVisible(false);
      const successMsg = `${response.message || 'WhatsApp message scheduled successfully.'} ${formatIstDateKey(selection.dateKey)} at ${formatIstTime(selection.time)} IST.`;
      if (isIos) setIosSuccessMessage(successMsg);
      showToast(successMsg);
      goBackTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          navigation.goBack();
        }
      }, 2200);
    } catch (err: any) {
      actionInFlightRef.current = false;
      if (!isMountedRef.current) return;
      console.error('[WhatsAppSendScreen] Schedule failed:', err);
      const message = err?.response?.data?.message || err?.message || 'Failed to schedule WhatsApp message.';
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

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
          hitSlop={iosBackHitSlop}
          accessibilityRole={isIos ? 'button' : undefined}
          accessibilityLabel={isIos ? 'Go back' : undefined}
        >
          <MaterialIcons
            name="arrow-back"
            size={20}
            color="#111827"
          />
        </TouchableOpacity>

        <View style={isIos ? styles.headerTextWrap : undefined}>
          <Text
            style={styles.headerTitle}
            numberOfLines={isIos ? 1 : undefined}
            maxFontSizeMultiplier={iosMaxFont}
          >
            WhatsApp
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

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={isIos ? 'padding' : undefined}
        enabled={isIos}
        keyboardVerticalOffset={isIos ? insets.top : undefined}
      >
      <ScrollView
        ref={isIos ? scrollViewRef : undefined}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: isIos ? Math.max(bottomInset, 16) + 28 : 28 + bottomInset },
        ]}
        contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
        keyboardDismissMode={isIos ? 'on-drag' : undefined}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={isIos ? false : undefined}
        refreshControl={
          isIos ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadTemplates(true)}
              tintColor="#128C7E"
            />
          ) : undefined
        }
      >

        {/* ERROR */}
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText} maxFontSizeMultiplier={iosMaxFont}>
              {error}
            </Text>
          </View>
        )}

        {/* DISPATCH TOGGLE — single lead */}
        {isSingleLead && (
          <View style={[styles.dispatchCard, isIos && styles.iosCardShadow]}>
            <View style={[styles.dispatchLeft, isIos && styles.minWidthZero]}>
              <Text style={styles.dispatchLabel} maxFontSizeMultiplier={iosSmallMaxFont}>
                DISPATCH METHOD
              </Text>
              <Text style={styles.dispatchHint} maxFontSizeMultiplier={iosSmallMaxFont}>
                {dispatchMode === 'direct'
                  ? 'Official Gateway: sends automatically via verified business number.'
                  : 'WhatsApp Web: records log in CRM and opens WhatsApp in a new tab.'}
              </Text>
            </View>

            <View style={[styles.dispatchToggle, isIos && styles.flexShrinkZero]}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Use Official API"
                accessibilityState={isIos ? { selected: dispatchMode === 'direct' } : undefined}
                hitSlop={iosToggleHitSlop}
                onPress={() => handleToggleDispatchMode('direct')}
                style={[
                  styles.dispatchOption,
                  dispatchMode === 'direct' && styles.dispatchOptionActive,
                  isIos && dispatchMode === 'direct' && styles.iosToggleShadow,
                ]}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.dispatchText,
                    dispatchMode === 'direct' && styles.dispatchTextActive,
                  ]}
                  maxFontSizeMultiplier={iosSmallMaxFont}
                >
                  Official API
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Use WhatsApp Web"
                accessibilityState={isIos ? { selected: dispatchMode === 'personal' } : undefined}
                hitSlop={iosToggleHitSlop}
                onPress={() => handleToggleDispatchMode('personal')}
                style={[
                  styles.dispatchOption,
                  dispatchMode === 'personal' && styles.dispatchOptionActive,
                  isIos && dispatchMode === 'personal' && styles.iosToggleShadow,
                ]}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.dispatchText,
                    dispatchMode === 'personal' && styles.dispatchTextActive,
                  ]}
                  maxFontSizeMultiplier={iosSmallMaxFont}
                >
                  WhatsApp Web
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* TEMPLATE SECTION */}
        <Text style={styles.sectionTitle} maxFontSizeMultiplier={iosMaxFont}>
          Select Template
        </Text>

        {loadingTemplates ? (
          <EmailTemplateListSkeleton count={3} />
        ) : templates.length === 0 ? (
          <View style={[styles.emptyBox, isIos && styles.iosCardShadow]}>
            <Text style={styles.emptyTitle} maxFontSizeMultiplier={iosMaxFont}>
              No templates available
            </Text>

            <Text style={styles.emptyText} maxFontSizeMultiplier={iosSmallMaxFont}>
              There are currently no active and published
              WhatsApp templates available.
            </Text>

            {isIos && (
              <TouchableOpacity
                style={[styles.retryButton, styles.retryButtonIos]}
                onPress={() => loadTemplates(false)}
                accessibilityRole="button"
              >
                <Text style={styles.retryText} maxFontSizeMultiplier={iosMaxFont}>
                  Retry
                </Text>
              </TouchableOpacity>
            )}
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
                    isIos && styles.iosCardShadow,
                    selected &&
                      styles.selectedTemplateCard,
                  ]}
                  activeOpacity={0.8}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={
                    isIos
                      ? {
                          selected,
                          disabled: loadingPreview || sending || scheduleBusy,
                        }
                      : undefined
                  }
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
                        isIos && styles.minWidthZero,
                        selected &&
                          styles.selectedTemplateName,
                      ]}
                      maxFontSizeMultiplier={iosMaxFont}
                    >
                      {template.templateName}
                    </Text>

                    <View style={[styles.publishedBadge, isIos && styles.flexShrinkZero]}>
                      <Text
                        style={styles.publishedText}
                        maxFontSizeMultiplier={iosSmallMaxFont}
                      >
                        PUBLISHED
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

        {/* PREVIEW */}
        {selectedTemplate && (
          <View style={styles.previewSection}>

            <Text style={styles.sectionTitle} maxFontSizeMultiplier={iosMaxFont}>
              Preview
            </Text>

            {loadingPreview ? (
              <EmailPreviewSkeleton />
            ) : preview ? (
              <>
                <View style={[styles.recipientCard, isIos && styles.iosCardShadow]}>
                  <Text style={styles.label} maxFontSizeMultiplier={iosSmallMaxFont}>
                    Recipient
                  </Text>

                  <Text
                    style={[styles.recipient, isIos && styles.tabularNums]}
                    maxFontSizeMultiplier={iosMaxFont}
                  >
                    {preview.recipient || '-'}
                  </Text>
                </View>

                <View style={[styles.messageCard, isIos && styles.iosCardShadow]}>
                  <Text style={styles.label} maxFontSizeMultiplier={iosSmallMaxFont}>
                    Message
                  </Text>

                  {canEditMessage ? (
                    <TextInput
                      multiline
                      value={editedMessage}
                      onChangeText={setEditedMessage}
                      onFocus={
                        isIos
                          ? () => {
                              setTimeout(() => {
                                scrollViewRef.current?.scrollToEnd({ animated: true });
                              }, 140);
                            }
                          : undefined
                      }
                      style={[styles.messageInput, isIos && styles.messageInputIos]}
                      placeholder="Edit before opening WhatsApp..."
                      placeholderTextColor="#9CA3AF"
                      maxFontSizeMultiplier={iosMaxFont}
                    />
                  ) : (
                    <Text style={styles.message} maxFontSizeMultiplier={iosMaxFont}>
                      {preview.message || '-'}
                    </Text>
                  )}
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
                  style={[
                    styles.sendButton,
                    (sending || scheduleBusy) &&
                      styles.disabledButton,
                  ]}
                  onPress={handleSend}
                  disabled={sending || scheduleBusy}
                  activeOpacity={0.8}
                  accessibilityRole={isIos ? 'button' : undefined}
                  accessibilityState={isIos ? { disabled: sending || scheduleBusy } : undefined}
                >
                  {sending ? (
                    <ActivityIndicator
                      color="#FFFFFF"
                    />
                  ) : (
                    <Text style={styles.sendButtonText} maxFontSizeMultiplier={iosMaxFont}>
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
                    accessibilityRole={isIos ? 'button' : undefined}
                    accessibilityState={isIos ? { disabled: sending || scheduleBusy } : undefined}
                  >
                    <Text style={styles.scheduleButtonText} maxFontSizeMultiplier={iosMaxFont}>Schedule WhatsApp</Text>
                  </TouchableOpacity>
                )}
              </>
            ) : null}
          </View>
        )}

      </ScrollView>
      </KeyboardAvoidingView>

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

  keyboardContainer: {
    flex: 1,
  },

  headerTextWrap: {
    flex: 1,
    minWidth: 0,
  },

  minWidthZero: {
    minWidth: 0,
  },

  flexShrinkZero: {
    flexShrink: 0,
  },

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },

  messageInputIos: {
    paddingTop: 0,
    paddingBottom: 0,
  },

  inlineErrorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 9,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },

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

  retryButton: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
  },

  retryButtonIos: {
    minHeight: 44,
    justifyContent: 'center',
  },

  retryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#128C7E',
  },

  iosToggleShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },

  iosCardShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
});

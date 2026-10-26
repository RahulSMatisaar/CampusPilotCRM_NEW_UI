import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';

import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Linking,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import {
  getWhatsAppModeToast,
  useWhatsAppDispatchMode,
  WhatsAppDispatchMode,
} from '../utils/whatsappDispatchPreference';
import { showToast } from '../../../components/Toast';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
} from '../../../api/whatsappApi';

import {
  WhatsAppPreviewData,
  WhatsAppTemplate,
} from '../types/whatsapp.types';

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

  const insets = useSafeAreaInsets();

  const [templates, setTemplates] = useState<
    WhatsAppTemplate[]
  >([]);

  const [selectedTemplate, setSelectedTemplate] =
    useState<WhatsAppTemplate | null>(null);

  const [preview, setPreview] =
    useState<WhatsAppPreviewData | null>(null);

  // Keep the preference synchronized with the toggle on the WhatsApp list screen.
  const [dispatchMode, setDispatchMode] = useWhatsAppDispatchMode();

  const handleToggleDispatchMode = (mode: WhatsAppDispatchMode) => {
    if (mode === dispatchMode) return;
    setDispatchMode(mode);
    if (mode === 'direct') {
      setEditedMessage(preview?.message || '');
    }
    showToast(getWhatsAppModeToast(mode));
  };

  const [editedMessage, setEditedMessage] =
    useState('');

  const [loadingTemplates, setLoadingTemplates] =
    useState(true);

  const [loadingPreview, setLoadingPreview] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  /**
   * Load active and published WhatsApp templates.
   */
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
    showToast(getWhatsAppModeToast(dispatchMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadTemplates]);

  /**
   * Select a template and request backend preview.
   */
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
          templateId: template.id,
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

  /**
   * Send through the Official API or log/open WhatsApp Web for one lead.
   */
  const handleSend = async () => {
    if (!selectedTemplate || !preview) {
      return;
    }

    try {
      setSending(true);
      setError(null);

      if (dispatchMode === 'personal') {
        // The preview recipient is the phone number resolved by the backend.
        let cleanPhone = String(preview.recipient || '').replace(/\D/g, '');
        if (cleanPhone.length === 10) {
          cleanPhone = `91${cleanPhone}`;
        }

        if (!cleanPhone) {
          throw new Error('No valid WhatsApp recipient number was returned.');
        }

        const finalMessage = editedMessage;
        const response = await openWhatsAppMessage({
          leadId,
          templateId: selectedTemplate.id,
          recipient: cleanPhone,
          message: finalMessage,
        });

        const targetUrl =
          response?.data?.whatsAppUrl ||
          response?.whatsAppUrl ||
          `https://wa.me/${cleanPhone}?text=${encodeURIComponent(finalMessage)}`;

        await Linking.openURL(targetUrl);
        showToast('WhatsApp opened. Review and send your message there.');
        return;
      }

      const response = await sendWhatsAppMessage({
        leadId,
        templateId: selectedTemplate.id,
      });

      if (!response.success) {
        throw new Error(
          response.message || 'Failed to send WhatsApp message.',
        );
      }

      showToast(
        'Message sent successfully.',
      );
      setTimeout(() => navigation.goBack(), 2500);
    } catch (err: any) {
      console.error('[WhatsAppSendScreen] Send/open failed:', err);

      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to send/open WhatsApp message.';

      setError(message);
      showToast(message);
    } finally {
      setSending(false);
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

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>WhatsApp</Text>
          <Text style={styles.headerSubtitle}>Communication Center</Text>
        </View>

        <View style={styles.modeToggle}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Use direct sending"
            onPress={() => handleToggleDispatchMode('direct')}
            style={[styles.modeOption, dispatchMode === 'direct' && styles.modeOptionActive]}
            activeOpacity={0.8}
            disabled={sending || loadingPreview}
          >
            <Text style={[styles.modeText, dispatchMode === 'direct' && styles.modeTextActive]}>Direct</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Use personal sending"
            onPress={() => handleToggleDispatchMode('personal')}
            style={[styles.modeOption, dispatchMode === 'personal' && styles.modeOptionActive]}
            activeOpacity={0.8}
            disabled={sending || loadingPreview}
          >
            <Text style={[styles.modeText, dispatchMode === 'personal' && styles.modeTextActive]}>Personal</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 28 + insets.bottom },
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
                  key={template.id}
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
                    loadingPreview || sending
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

                  {dispatchMode === 'personal' ? (
                    <TextInput
                      style={[styles.message, styles.editableMessage]}
                      value={editedMessage}
                      onChangeText={setEditedMessage}
                      multiline
                      textAlignVertical="top"
                      placeholder="Edit your WhatsApp message"
                      editable={!sending}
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
                    sending &&
                      styles.disabledButton,
                  ]}
                  onPress={handleSend}
                  disabled={sending}
                  activeOpacity={0.8}
                >
                  {sending ? (
                    <ActivityIndicator
                      color="#FFFFFF"
                    />
                  ) : (
                    <Text style={styles.sendButtonText}>
                      {dispatchMode === 'direct' ? 'Send Message' : 'Continue in WhatsApp'}
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        )}

      </ScrollView>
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

  headerTitleContainer: {
    flex: 1,
    minWidth: 0,
  },

  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF0F3',
    borderRadius: 10,
    padding: 3,
    marginLeft: 8,
  },

  modeOption: {
    minHeight: 30,
    paddingHorizontal: 9,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modeOptionActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },

  modeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6B7280',
  },

  modeTextActive: {
    color: '#128C7E',
    fontWeight: '700',
  },

  content: {
    padding: 12,
    paddingBottom: 28,
  },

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

  editableMessage: {
    minHeight: 110,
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
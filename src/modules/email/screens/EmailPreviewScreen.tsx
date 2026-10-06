import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useNavigation, useRoute } from '@react-navigation/native';
import RenderHtml from 'react-native-render-html';

import {
  previewEmailTemplate,
  sendEmail,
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

const EmailPreviewScreen = () => {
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
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  const recipient = useMemo(
    () => leadEmail?.trim() || '',
    [leadEmail],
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

      Alert.alert('Preview Failed', message);
    } finally {
      setLoading(false);
    }
  };

  const handlePickAttachment = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: true,
      });

      if (result.canceled) {
        return;
      }

      const selectedFiles: Attachment[] = result.assets.map((file: any) => ({
        uri: file.uri,
        name: file.name,
        mimeType: file.mimeType,
        size: file.size,
      }));

      setAttachments(previous => [
        ...previous,
        ...selectedFiles,
      ]);
    } catch (err: any) {
      console.error(
        '[EmailPreviewScreen] Attachment picker failed:',
        err,
      );

      Alert.alert(
        'Attachment Failed',
        err?.message || 'Unable to select attachment.',
      );
    }
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments(previous =>
      previous.filter((_, fileIndex) => fileIndex !== index),
    );
  };

  const handleSend = async () => {
    if (!recipient) {
      Alert.alert(
        'Recipient Missing',
        'Lead email address is not available.',
      );
      return;
    }

    if (!preview) {
      Alert.alert(
        'Preview Required',
        'Please load the email preview before sending.',
      );
      return;
    }

    try {
      setSending(true);
      setError(null);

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

      Alert.alert(
        'Email Queued',
        response.message || 'Email queued successfully.',
        [
          {
            text: 'OK',
            onPress: () => navigation.pop(2),
          },
        ],
      );
    } catch (err: any) {
      console.error(
        '[EmailPreviewScreen] Send failed:',
        err,
      );

      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to send email.';

      setError(message);

      Alert.alert('Email Failed', message);
    } finally {
      setSending(false);
    }
  };

  React.useEffect(() => {
    loadPreview();
  }, []);

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.headerTextContainer}>
            <Text style={styles.title}>Email Preview</Text>

            {!!templateName && (
              <Text style={styles.templateName}>
                {templateName}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.recipientCard}>
          <Text style={styles.label}>To</Text>
          <Text style={styles.recipient}>
            {recipient || 'No email address'}
          </Text>

          {!!leadName && (
            <Text style={styles.leadName}>
              {leadName}
            </Text>
          )}
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>
              Generating preview...
            </Text>
          </View>
        ) : error && !preview ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>
              Unable to load preview
            </Text>

            <Text style={styles.errorText}>
              {error}
            </Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={loadPreview}
            >
              <Text style={styles.retryButtonText}>
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.subjectCard}>
              <Text style={styles.label}>Subject</Text>

              <Text style={styles.subject}>
                {preview?.subject || 'No subject'}
              </Text>
            </View>

            <View style={styles.bodyCard}>
              <Text style={styles.label}>Message</Text>

              <View style={styles.messageContainer}>
                {preview?.message ? (
                  <RenderHtml
                    contentWidth={width - 64}
                    source={{ html: preview.message }}
                    baseStyle={styles.messageHtml}
                    tagsStyles={{
                      body: styles.messageHtml,
                      p: styles.messageParagraph,
                      br: { marginBottom: 8 },
                      a: { color: '#596AF0' },
                    }}
                  />
                ) : (
                  <Text style={styles.message}>
                    No message available.
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.attachmentCard}>
              <View style={styles.attachmentHeader}>
                <Text style={styles.label}>
                  Attachments
                </Text>

                <TouchableOpacity
                  style={styles.addAttachmentButton}
                  onPress={handlePickAttachment}
                >
                  <Text style={styles.addAttachmentText}>
                    + Add
                  </Text>
                </TouchableOpacity>
              </View>

              {attachments.length === 0 ? (
                <Text style={styles.noAttachmentText}>
                  No additional attachments
                </Text>
              ) : (
                attachments.map((file, index) => (
                  <View
                    key={`${file.uri}-${index}`}
                    style={styles.attachmentRow}
                  >
                    <View style={styles.attachmentInfo}>
                      <Text
                        style={styles.attachmentName}
                        numberOfLines={1}
                      >
                        {file.name}
                      </Text>

                      {file.size ? (
                        <Text style={styles.attachmentSize}>
                          {(file.size / 1024).toFixed(1)} KB
                        </Text>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      onPress={() =>
                        handleRemoveAttachment(index)
                      }
                    >
                      <Text style={styles.removeText}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            {!!error && (
              <View style={styles.inlineError}>
                <Text style={styles.errorText}>
                  {error}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.sendButton,
                sending && styles.sendButtonDisabled,
              ]}
              onPress={handleSend}
              disabled={sending}
            >
              {sending ? (
                <View style={styles.sendLoading}>
                  <ActivityIndicator
                    size="small"
                    color="#FFFFFF"
                  />

                  <Text style={styles.sendButtonText}>
                    Sending...
                  </Text>
                </View>
              ) : (
                <Text style={styles.sendButtonText}>
                  Send Email
                </Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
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
});

export default EmailPreviewScreen;